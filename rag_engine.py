import json
import hashlib
import os
import re
import time
from collections import OrderedDict
from copy import deepcopy
from functools import lru_cache
from pathlib import Path
from threading import Lock
from typing import Any

import chromadb
import requests
import torch
from chromadb.utils import embedding_functions

from document_store import document_url


PROJECT_DIR = Path(__file__).resolve().parent
CHROMA_PATH = str(PROJECT_DIR / "chroma_db")
COLLECTION_NAME = "b2b_mayak_docs"
OLLAMA_API_URL = "http://localhost:11434/api/chat"
OLLAMA_TAGS_URL = "http://localhost:11434/api/tags"
DEFAULT_MODEL = "hf.co/Qwen/Qwen3-8B-GGUF:Q4_K_M"
EMBEDDING_MODEL = "intfloat/multilingual-e5-small"
OLLAMA_KEEP_ALIVE = os.getenv("MAYAK_OLLAMA_KEEP_ALIVE", "60m")
RESPONSE_CACHE_TTL_SECONDS = int(os.getenv("MAYAK_RESPONSE_CACHE_TTL", "600"))
RESPONSE_CACHE_MAX_SIZE = int(os.getenv("MAYAK_RESPONSE_CACHE_SIZE", "128"))

http_session = requests.Session()
_response_cache: OrderedDict[tuple[str, str, int, bool], tuple[float, dict[str, Any]]] = OrderedDict()
_response_cache_lock = Lock()
_UPPERCASE_HEADING = re.compile(
    r"(?<![А-ЯЁA-Z0-9])[А-ЯЁA-Z0-9№][А-ЯЁA-Z0-9№()./–—-]*"
    r"(?:[ \t]+[А-ЯЁA-Z0-9№][А-ЯЁA-Z0-9№()./–—-]*){2,}"
)


def _embedding_device() -> str:
    return "mps" if torch.backends.mps.is_available() else "cpu"


@lru_cache(maxsize=1)
def get_collection():
    client = chromadb.PersistentClient(path=CHROMA_PATH)
    embedding_function = embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name=EMBEDDING_MODEL,
        device=_embedding_device(),
        local_files_only=True,
    )
    return client.get_collection(
        name=COLLECTION_NAME,
        embedding_function=embedding_function,
    )


def get_chroma_count() -> int:
    client = chromadb.PersistentClient(path=CHROMA_PATH)
    return client.get_collection(name=COLLECTION_NAME).count()


def list_knowledge_documents(include_archive: bool = True) -> dict[str, Any]:
    """Return one catalog item per source document stored in ChromaDB."""
    client = chromadb.PersistentClient(path=CHROMA_PATH)
    collection = client.get_collection(name=COLLECTION_NAME)
    result = collection.get(include=["metadatas"])

    documents: dict[str, dict[str, Any]] = {}
    for metadata in result.get("metadatas") or []:
        metadata = metadata or {}
        source = str(metadata.get("source") or "").strip()
        if not source:
            continue

        archived = _is_archive(source, metadata)
        if archived and not include_archive:
            continue

        if source not in documents:
            url = document_url(source)
            documents[source] = {
                "doc_id": hashlib.sha1(source.encode("utf-8")).hexdigest()[:12],
                "title": source,
                "url": url,
                "status": "archive" if archived else "active",
                "available": bool(url),
                "document_type": str(metadata.get("type") or Path(source).suffix.lstrip(".")),
                "category": str(metadata.get("categories") or ""),
                "pages": [],
                "chunks_count": 0,
            }

        item = documents[source]
        item["chunks_count"] += 1
        page = str(metadata.get("page") or "").strip()
        if page and page not in item["pages"]:
            item["pages"].append(page)

    def page_key(value: str) -> tuple[int, int | str]:
        return (0, int(value)) if value.isdigit() else (1, value.casefold())

    items = list(documents.values())
    for item in items:
        item["pages"].sort(key=page_key)
    items.sort(key=lambda item: item["title"].casefold())

    archived_count = sum(item["status"] == "archive" for item in items)
    return {
        "items": items,
        "total": len(items),
        "active": len(items) - archived_count,
        "archived": archived_count,
    }


def ollama_is_ready() -> bool:
    try:
        response = http_session.get(OLLAMA_TAGS_URL, timeout=1.5)
        return response.ok
    except requests.RequestException:
        return False


def warmup_services() -> None:
    """Load embedding and generation models in the background after app startup."""
    try:
        get_collection()
    except Exception:
        pass

    try:
        requests.post(
            OLLAMA_API_URL,
            json={
                "model": DEFAULT_MODEL,
                "messages": [{"role": "user", "content": "Ответь одним словом: готов"}],
                "stream": False,
                "keep_alive": OLLAMA_KEEP_ALIVE,
                "options": {"num_ctx": 512, "num_predict": 1, "temperature": 0},
            },
            timeout=(5, 300),
        )
    except requests.RequestException:
        pass


def _is_archive(source: str, metadata: dict[str, Any]) -> bool:
    searchable = " ".join(
        [source, str(metadata.get("categories", "")), str(metadata.get("status", ""))]
    ).casefold()
    return "архив" in searchable or "archive" in searchable


def _relevance_score(distance: Any) -> float:
    try:
        numeric_distance = max(0.0, float(distance))
    except (TypeError, ValueError):
        return 0.0
    return round(1.0 / (1.0 + numeric_distance), 4)


def _next_chunk_id(chunk_id: str) -> str | None:
    match = re.fullmatch(r"(.*?)(\d+)", chunk_id)
    if not match:
        return None
    prefix, number = match.groups()
    return f"{prefix}{int(number) + 1}"


def _load_next_chunk(collection: Any, chunk: dict[str, Any]) -> dict[str, Any] | None:
    next_id = _next_chunk_id(chunk["id"])
    if next_id is None:
        return None

    result = collection.get(
        ids=[next_id],
        include=["documents", "metadatas"],
    )
    documents = result.get("documents") or []
    metadatas = result.get("metadatas") or []
    if not documents or not metadatas:
        return None

    metadata = metadatas[0] or {}
    source = str(metadata.get("source") or "Неизвестный источник")
    if source != chunk["source"]:
        return None

    return {
        "id": next_id,
        "text": documents[0],
        "metadata": metadata,
        "source": source,
        "distance": chunk["distance"],
    }


def _is_explicit_section_request(query: str) -> bool:
    if re.search(r"(?<!\d)\d+(?:\.\d+)+(?!\d)", query):
        return True
    letters = [character for character in query if character.isalpha()]
    return len(letters) >= 30 and sum(character.isupper() for character in letters) / len(letters) >= 0.75


def _trim_at_next_heading(text: str, preserve_initial_heading: bool) -> tuple[str, bool]:
    matches = list(_UPPERCASE_HEADING.finditer(text))
    if not matches:
        return text, False

    boundary = matches[0]
    if preserve_initial_heading and boundary.start() <= len("passage: ") + 2:
        if len(matches) == 1:
            return text, False
        boundary = matches[1]

    trimmed = text[: boundary.start()].rstrip()
    return trimmed, True


def _format_answer_markdown(answer: str) -> str:
    answer = answer.strip()
    if not answer or "\n" in answer:
        return answer
    if re.search(r"(?m)^\s*(?:[-*+] |\d+\.\s)", answer):
        return answer

    citation_end = re.compile(r"\[\d+\](?:[.!?])?(?=\s+[А-ЯЁA-Z]|\s*$)")
    matches = list(citation_end.finditer(answer))
    if len(matches) < 2:
        return answer

    parts: list[str] = []
    start = 0
    for match in matches:
        part = answer[start : match.end()].strip()
        if part:
            parts.append(part)
        start = match.end()
    tail = answer[start:].strip()
    if tail:
        parts.append(tail)

    if len(parts) < 2:
        return answer
    return "\n\n".join(f"{index}. {part}" for index, part in enumerate(parts, 1))


def _parse_model_output(raw_content: str) -> tuple[str, dict[str, str] | None]:
    clean_content = re.sub(
        r"<think>[\s\S]*?</think>", "", raw_content, flags=re.IGNORECASE
    ).strip()
    json_content = re.sub(
        r"^```(?:json)?\s*|\s*```$", "", clean_content, flags=re.IGNORECASE
    ).strip()

    try:
        parsed = json.loads(json_content)
    except json.JSONDecodeError:
        start = json_content.find("{")
        end = json_content.rfind("}")
        if start == -1 or end <= start:
            return _format_answer_markdown(clean_content), None
        try:
            parsed = json.loads(json_content[start : end + 1])
        except json.JSONDecodeError:
            return _format_answer_markdown(clean_content), None

    if not isinstance(parsed, dict):
        return _format_answer_markdown(clean_content), None

    answer = str(parsed.get("answer") or "").strip()
    if not answer:
        answer = "В текущих регламентах базы знаний нет точной информации по этому запросу"

    raw_card = parsed.get("service_card")
    if not isinstance(raw_card, dict) or not str(raw_card.get("title") or "").strip():
        return _format_answer_markdown(answer), None

    missing_value = "Не указано в найденных документах"
    card_fields = (
        "title",
        "price",
        "target_audience",
        "connect_steps",
        "objections_handling",
    )
    service_card = {
        field: str(raw_card.get(field) or missing_value).strip()
        for field in card_fields
    }
    return _format_answer_markdown(answer), service_card


def generate_rag_response(
    query: str,
    model_name: str = DEFAULT_MODEL,
    top_k: int = 5,
    include_archive: bool = False,
):
    cache_key = (
        " ".join(query.casefold().split()),
        model_name,
        top_k,
        include_archive,
    )
    now = time.monotonic()
    with _response_cache_lock:
        cached = _response_cache.get(cache_key)
        if cached and cached[0] > now:
            _response_cache.move_to_end(cache_key)
            cached_result = deepcopy(cached[1])
            cached_result["cached"] = True
            return cached_result
        if cached:
            _response_cache.pop(cache_key, None)

    collection = get_collection()
    search_query = f"query: {query}"
    retrieval_count = min(max(top_k * 3, top_k), 30)
    results = collection.query(
        query_texts=[search_query],
        n_results=retrieval_count,
        include=["documents", "metadatas", "distances"],
    )

    documents = (results.get("documents") or [[]])[0]
    metadatas = (results.get("metadatas") or [[]])[0]
    distances = (results.get("distances") or [[]])[0]
    ids = (results.get("ids") or [[]])[0]

    semantic_chunks: list[dict[str, Any]] = []
    for index, text in enumerate(documents):
        metadata = metadatas[index] or {}
        source = str(metadata.get("source") or "Неизвестный источник")
        if not include_archive and _is_archive(source, metadata):
            continue
        semantic_chunks.append(
            {
                "id": str(ids[index]) if index < len(ids) else f"chunk-{index}",
                "text": text,
                "metadata": metadata,
                "source": source,
                "distance": distances[index] if index < len(distances) else None,
            }
        )
        if len(semantic_chunks) >= top_k:
            break

    selected_chunks: list[dict[str, Any]] = []
    if semantic_chunks and _is_explicit_section_request(query):
        # Для запроса конкретного пункта читаем документ последовательно и
        # останавливаемся на следующем заголовке, не примешивая соседние разделы.
        current_chunk: dict[str, Any] | None = semantic_chunks[0]
        while current_chunk and len(selected_chunks) < top_k:
            chunk = dict(current_chunk)
            chunk["text"], reached_next_heading = _trim_at_next_heading(
                str(chunk["text"]), preserve_initial_heading=not selected_chunks
            )
            if chunk["text"].removeprefix("passage:").strip():
                selected_chunks.append(chunk)
            if reached_next_heading:
                break
            current_chunk = _load_next_chunk(collection, current_chunk)
    else:
        # В документах длинные разделы часто разбиты на последовательные чанки.
        # Добавляем продолжение наиболее релевантных фрагментов, сохраняя общий top_k.
        selected_ids: set[str] = set()
        for rank, chunk in enumerate(semantic_chunks):
            if chunk["id"] not in selected_ids:
                selected_chunks.append(chunk)
                selected_ids.add(chunk["id"])
            if len(selected_chunks) >= top_k:
                break

            if rank < 2:
                next_chunk = _load_next_chunk(collection, chunk)
                if next_chunk and next_chunk["id"] not in selected_ids:
                    selected_chunks.append(next_chunk)
                    selected_ids.add(next_chunk["id"])
            if len(selected_chunks) >= top_k:
                break

    source_numbers: dict[str, int] = {}
    source_items: dict[str, dict[str, Any]] = {}
    context_blocks: list[str] = []

    for chunk in selected_chunks:
        source = chunk["source"]
        metadata = chunk["metadata"]
        page_value = metadata.get("page")
        page = str(page_value) if page_value not in (None, "") else ""
        score = _relevance_score(chunk["distance"])

        if source not in source_numbers:
            source_numbers[source] = len(source_numbers) + 1
            url = document_url(source)
            archived = _is_archive(source, metadata)
            source_items[source] = {
                "doc_id": chunk["id"],
                "title": source,
                "url": url,
                "status": "archive" if archived else "active",
                "available": bool(url),
                "relevance_score": score,
                "pages": [],
                "document_type": str(metadata.get("type") or ""),
                "category": str(metadata.get("categories") or ""),
            }
        else:
            source_items[source]["relevance_score"] = max(
                source_items[source]["relevance_score"], score
            )

        if page and page not in source_items[source]["pages"]:
            source_items[source]["pages"].append(page)

        source_number = source_numbers[source]
        page_label = f", страница {page}" if page else ""
        lifecycle_label = "архивный" if _is_archive(source, metadata) else "действующий"
        context_blocks.append(
            f"[Источник {source_number}] Документ: {source}{page_label}\n"
            f"Статус документа: {lifecycle_label}\n"
            f"Текст:\n{chunk['text']}"
        )

    full_context = "\n\n".join(context_blocks)
    system_prompt = (
        "Ты — корпоративный B2B-ассистент «Маяк». Помогай менеджерам быстро и точно "
        "находить информацию по бизнес-процессам.\n\n"
        "ПРАВИЛА ОТВЕТА:\n"
        "1. Отвечай только на основе предоставленного контекста. Не выдумывай цены, "
        "тарифы, регламенты, параметры или шаги.\n"
        "2. После каждого факта ставь номер подтверждающего источника в квадратных "
        "скобках: [1], [2] и так далее. Используй только номера из контекста.\n"
        "3. Дай полный ответ по всем релевантным фрагментам контекста. Не сокращай "
        "несколько сценариев до одного. Если вопрос содержит название раздела или пункта, "
        "перечисли все найденные подпункты, условия, исключения, различия между случаями "
        "и ссылки на связанные формулы.\n"
        "Если пользователь запросил конкретный раздел или пункт документа, отвечай "
        "только в границах этого раздела. Не добавляй правила из соседних разделов, "
        "даже если они относятся к той же общей теме.\n"
        "4. Если контекст не относится к вопросу, ответь: «В текущих регламентах базы "
        "знаний нет точной информации по этому запросу».\n"
        "5. Пиши в деловом стиле, используй списки и выделяй жирным названия систем, "
        "услуг и критические условия. Поле answer должно содержать Markdown. Начинай "
        "с короткого заголовка уровня ###. Если найдено несколько сценариев, условий "
        "или шагов, обязательно оформи каждый отдельным пунктом нумерованного списка. "
        "Начинай пункт с краткого названия, выделенного **жирным**. Не объединяй весь "
        "ответ в один абзац.\n"
        "6. Если используешь факт из источника со статусом «архивный», явно предупреди "
        "об этом в соответствующем пункте ответа и не выдавай архивное условие за "
        "действующее.\n"
        "7. Если вопрос относится к конкретной услуге, продукту или тарифу, сформируй "
        "карточку услуги. Заполняй её только фактами из контекста. Если отдельного поля "
        "нет в документах, напиши «Не указано в найденных документах». Для общих "
        "процедурных вопросов верни service_card: null.\n\n"
        "Верни только валидный JSON без Markdown-обёртки в формате:\n"
        '{"answer":"### Краткий заголовок\\n\\n1. **Первый случай.** Описание [1]'
        '\\n\\n2. **Второй случай.** Описание [2]",'
        '"service_card":{"title":"Название","price":"Стоимость",'
        '"target_audience":"Целевая аудитория","connect_steps":"Подключение",'
        '"objections_handling":"Работа с возражениями"}}\n'
        "Если карточка не нужна, значение service_card должно быть null.\n\n"
        f"КОНТЕКСТ:\n{full_context}\n/no_think"
    )

    payload = {
        "model": model_name,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": query},
        ],
        "stream": False,
        "format": "json",
        "keep_alive": OLLAMA_KEEP_ALIVE,
        "options": {"num_ctx": 4096, "num_predict": 1200, "temperature": 0.1},
    }

    try:
        response = http_session.post(
            OLLAMA_API_URL,
            json=payload,
            timeout=(5, 300),
        )
        response.raise_for_status()
        raw_answer = response.json()["message"]["content"]
    except (requests.RequestException, KeyError, TypeError, ValueError) as error:
        raise RuntimeError(f"Ошибка генерации Ollama: {error}") from error

    clean_answer, service_card = _parse_model_output(raw_answer)
    result = {
        "answer": clean_answer,
        "service_card": service_card,
        "sources": list(source_items.values()),
        "cached": False,
    }
    with _response_cache_lock:
        _response_cache[cache_key] = (now + RESPONSE_CACHE_TTL_SECONDS, deepcopy(result))
        _response_cache.move_to_end(cache_key)
        while len(_response_cache) > RESPONSE_CACHE_MAX_SIZE:
            _response_cache.popitem(last=False)
    return result
