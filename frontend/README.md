# Маяк B2B — Frontend

React + Vite + TypeScript интерфейс для FastAPI backend проекта «Маяк».

## Возможности

- вход сотрудника и восстановление сессии через HttpOnly-cookie;
- поиск через `POST /api/v1/search`;
- переключение действующих и архивных документов;
- Markdown-ответы с кликабельными ссылками на источники;
- статусы, страницы, типы и релевантность документов;
- карточка услуги;
- каталог базы знаний с поиском и фильтрами;
- история текущей вкладки;
- сворачиваемая адаптивная навигация и встроенная справка;
- контроль состояния backend каждые 30 секунд.

## Запуск всего проекта

Из корня репозитория:

```bash
./start.sh
```

Это рекомендуемый способ: он подготавливает локальный вход и одновременно
запускает backend и frontend.

## Отдельный запуск frontend

Требуется Node.js 18 или новее.

```bash
npm install
npm run dev
```

Frontend откроется на http://localhost:5173. Для работы интерфейса backend уже
должен быть запущен и настроен.

`vite.config.ts` проксирует `/api/*` на `http://localhost:8000`. Если backend
расположен по другому адресу, скопируйте `.env.example` в `.env` и задайте:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

При прямом обращении с другого origin backend должен разрешать этот origin в
CORS и принимать запросы с credentials.

## Используемые API

- `GET /api/v1/auth/session`;
- `POST /api/v1/auth/login`;
- `POST /api/v1/auth/logout`;
- `GET /api/v1/health`;
- `POST /api/v1/search`;
- `GET /api/v1/documents`;
- `GET /api/v1/documents/open`.

Все запросы отправляются с `credentials: include`. При `401` приложение очищает
локальное состояние пользователя и возвращает экран входа.

## Основные типы

- `SearchRequest`: `query`, `include_archive`, `top_k`;
- `SearchResponse`: `query`, `answer`, `include_archive`, `service_card`,
  `sources`, `is_mock`, `latency_ms`, `cached`;
- `SourceDocument`: `doc_id`, `title`, `url`, `status`, `available`,
  `relevance_score`, `pages`, `document_type`, `category`;
- `DocumentsResponse`: `items`, `total`, `active`, `archived`;
- `HealthResponse`: `status`, `chroma_ready`, `chroma_documents_count`,
  `ollama_ready`, `model_name`;
- `AuthSession`: `authenticated`, `user`.

Определения находятся в `src/types.ts`, запросы — в `src/api.ts`.

## Состояние интерфейса

- история запросов хранится только в памяти вкладки;
- кеш готовых ответов находится на backend;
- после перезагрузки история очищается, сессия сохраняется в cookie;
- поле вопроса очищается сразу после отправки;
- ссылки на документы открываются в новой вкладке.

## Сборка

```bash
npm run build
```

Команда выполняет проверку TypeScript и production-сборку Vite в `dist/`.
