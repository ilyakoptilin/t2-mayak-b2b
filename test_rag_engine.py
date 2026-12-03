from rag_engine import (
    _format_answer_markdown,
    _is_explicit_section_request,
    _next_chunk_id,
    _parse_model_output,
    _trim_at_next_heading,
)


def test_next_chunk_id():
    assert _next_chunk_id("chunk_50") == "chunk_51"
    assert _next_chunk_id("custom-009") == "custom-10"
    assert _next_chunk_id("without-number") is None


def test_format_answer_markdown_splits_cited_scenarios():
    answer = (
        "Первый сценарий и его условия [1]. "
        "Второй сценарий и его условия [1]. "
        "Третий сценарий и его условия [2]."
    )

    formatted = _format_answer_markdown(answer)

    assert formatted.startswith("1. Первый сценарий")
    assert "\n\n2. Второй сценарий" in formatted
    assert "\n\n3. Третий сценарий" in formatted


def test_explicit_section_request_detection():
    assert _is_explicit_section_request("8.3. Правила отмены КФО") is True
    assert _is_explicit_section_request("Как изменить кредитный лимит?") is False


def test_trim_continuation_at_next_section_heading():
    text = (
        "passage: Текущий кредитный лимит сохраняется. "
        "ПРАВИЛА ОТМЕНЫ КФО В СЛУЧАЕ ЛИКВИДАЦИИ "
        "Этот текст относится к следующему разделу."
    )

    trimmed, reached_boundary = _trim_at_next_heading(
        text, preserve_initial_heading=False
    )

    assert reached_boundary is True
    assert trimmed == "passage: Текущий кредитный лимит сохраняется."
    assert "ЛИКВИДАЦИИ" not in trimmed


def test_parse_model_output_with_service_card():
    answer, card = _parse_model_output(
        """{
          "answer": "Услуга стоит 100 рублей [1].",
          "service_card": {
            "title": "Тестовая услуга",
            "price": "100 рублей",
            "target_audience": "Бизнес-клиенты",
            "connect_steps": "Подать заявку",
            "objections_handling": "Не указано в найденных документах"
          }
        }"""
    )

    assert answer == "Услуга стоит 100 рублей [1]."
    assert card is not None
    assert card["title"] == "Тестовая услуга"
    assert card["price"] == "100 рублей"


def test_parse_model_output_without_service_card():
    answer, card = _parse_model_output(
        '{"answer":"Порядок действий указан в документе [1].","service_card":null}'
    )

    assert answer == "Порядок действий указан в документе [1]."
    assert card is None


def test_parse_model_output_falls_back_to_plain_text():
    answer, card = _parse_model_output("Обычный ответ без JSON [1].")

    assert answer == "Обычный ответ без JSON [1]."
    assert card is None
