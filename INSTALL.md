# Установка B2B-ассистента «Маяк»

Инструкция описывает локальный запуск backend, frontend, ChromaDB и моделей.

## 1. Требования

- macOS или Linux; Windows рекомендуется использовать через WSL2;
- Python 3.10 или новее;
- Node.js 18 или новее и npm;
- Ollama;
- не менее 10 ГБ свободного места для окружения и моделей;
- готовая директория `chroma_db/` с коллекцией `b2b_mayak_docs`.

## 2. Получение проекта

```bash
git clone https://github.com/ilyakoptilin/t2-mayak-b2b.git
cd t2-mayak-b2b
```

## 3. Backend

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Маяк работает офлайн и не обращается к Hugging Face при каждом запуске. Поэтому
модель эмбеддингов нужно один раз загрузить в локальный кеш на машине с доступом
в интернет:

```bash
./venv/bin/python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('intfloat/multilingual-e5-small')"
```

В закрытом контуре перенесите кеш модели на сервер заранее. Без локальных весов
поиск не запустится.

## 4. Ollama и Qwen

Установите Ollama, затем загрузите используемую проектом модель:

```bash
ollama pull hf.co/Qwen/Qwen3-8B-GGUF:Q4_K_M
```

Перед запуском Маяка Ollama должен быть доступен на
`http://localhost:11434`. Если приложение Ollama не запускает сервер
автоматически, выполните в отдельном терминале:

```bash
ollama serve
```

## 5. Frontend

```bash
cd frontend
npm install
cd ..
```

## 6. Векторная база и оригиналы документов

Поместите готовую директорию `chroma_db/` в корень репозитория. Если передан
архив текущей базы:

```bash
tar -xzf chroma_db.tar.gz
```

Для открытия первоисточников положите исходные документы в стандартную папку:

```text
~/Downloads/Для студенктов с KMS
```

Другой путь можно указать в `.env`:

```dotenv
MAYAK_DOCUMENTS_PATH=/absolute/path/to/documents
```

Поддерживаются обычные файлы и документы внутри ZIP.

## 7. Запуск

```bash
./start.sh
```

При первом запуске создаётся `.env`, а в терминале один раз показываются
случайные логин и пароль. Сохраните пароль.

- интерфейс: http://localhost:5173;
- backend: http://localhost:8000;
- Swagger: http://localhost:8000/docs.

Остановка выполняется сочетанием `Ctrl+C` в терминале запуска.

## 8. Ручная настройка входа

Если `.env` создаётся вручную, возьмите структуру из `.env.example`, замените
пароль и секрет сессии. Для генерации bcrypt-хеша:

```bash
./venv/bin/python -c "import bcrypt, getpass; print(bcrypt.hashpw(getpass.getpass('Пароль: ').encode(), bcrypt.gensalt()).decode())"
```

Запишите результат в `MAYAK_AUTH_PASSWORD_HASH` и удалите строку с открытым
`MAYAK_AUTH_PASSWORD`. В production используйте HTTPS и
`MAYAK_COOKIE_SECURE=true`.

## 9. Проверка установки

```bash
./venv/bin/pytest -q
cd frontend && npm run build
```

После входа индикатор в правом верхнем углу должен показать, что ChromaDB и
Ollama доступны.

## 10. Частые проблемы

- **Backend недоступен:** проверьте, что `./start.sh` продолжает работать.
- **Ollama недоступна:** запустите `ollama serve` и проверьте наличие модели.
- **Не найдена модель эмбеддингов:** выполните шаг 3 с доступом в интернет или
  перенесите кеш модели в закрытый контур.
- **Источники не открываются:** проверьте `MAYAK_DOCUMENTS_PATH`.
- **Пароль потерян:** остановите проект, удалите локальный `.env` и снова
  запустите `./start.sh`. Будет создана новая учётная запись.
