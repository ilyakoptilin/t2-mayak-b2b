# Маяк B2B — Frontend

React + Vite + TypeScript интерфейс для существующего FastAPI backend проекта `t2-mayak-b2b`.

## Возможности

- Проверка `GET /api/v1/health` каждые 30 секунд.
- Поиск через `POST /api/v1/search`.
- Переключатель `include_archive`.
- Отображение ответа, источников, статуса документа и релевантности.
- Отображение карточки услуги из `service_card`.
- Отдельная маркировка демонстрационного ответа (`is_mock`).
- Локальная история запросов в памяти вкладки.
- Адаптивная навигация.

## Запуск

Требуется Node.js 18+.

```bash
npm install
npm run dev
```

Frontend откроется на http://localhost:5173.

## Backend

В соседней папке проекта запустите backend:

```bash
uvicorn main:app --reload --port 8000
```

Backend использует готовую директорию `chroma_db/` в корне проекта. Не пересоздавайте рабочую базу при обычном запуске.

`vite.config.ts` проксирует `/api/*` на `http://localhost:8000`, поэтому CORS для локальной разработки не требуется.

Проверка backend: http://localhost:8000/api/v1/health

## Если backend расположен на другом адресе

Скопируйте `.env.example` в `.env` и задайте:

```env
VITE_API_BASE_URL=http://localhost:8000
```

После изменения `.env` перезапустите Vite.

## Важно о текущем backend

Интерфейс использует реальные поля из `schemas.py`:

- SearchRequest: `query`, `include_archive`, `top_k`
- SearchResponse: `query`, `answer`, `service_card`, `sources`, `is_mock`, `latency_ms`
- SourceDoc: `doc_id`, `title`, `url`, `status`, `relevance_score`
- HealthResponse: `status`, `chroma_ready`, `chroma_documents_count`, `ollama_ready`, `model_name`

Раздел «База знаний» пока является информационной заглушкой: текущий backend не предоставляет API для списка документов. История существует только в памяти вкладки и очищается после перезагрузки, поскольку backend пока не сохраняет историю диалогов.
