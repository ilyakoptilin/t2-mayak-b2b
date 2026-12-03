#!/usr/bin/env bash

set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="$PROJECT_DIR/venv/bin/python"
FRONTEND_DIR="$PROJECT_DIR/frontend"
ENV_FILE="$PROJECT_DIR/.env"

if [[ ! -x "$PYTHON_BIN" ]]; then
  echo "Не найдено Python-окружение: $PYTHON_BIN"
  echo "Создайте venv и установите зависимости из requirements.txt."
  exit 1
fi

if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
  echo "Не установлены зависимости frontend."
  echo "Выполните: cd frontend && npm install"
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "Команда npm не найдена. Установите Node.js."
  exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
  GENERATED_LOGIN="employee"
  GENERATED_PASSWORD="$("$PYTHON_BIN" -c 'import secrets; print(secrets.token_urlsafe(9))')"
  GENERATED_HASH="$("$PYTHON_BIN" -c 'import bcrypt, sys; print(bcrypt.hashpw(sys.argv[1].encode(), bcrypt.gensalt()).decode())' "$GENERATED_PASSWORD")"
  GENERATED_SECRET="$("$PYTHON_BIN" -c 'import secrets; print(secrets.token_urlsafe(48))')"
  umask 077
  {
    printf "MAYAK_AUTH_USERNAME='%s'\n" "$GENERATED_LOGIN"
    printf "MAYAK_AUTH_PASSWORD_HASH='%s'\n" "$GENERATED_HASH"
    printf "MAYAK_AUTH_DISPLAY_NAME='Сотрудник Т2'\n"
    printf "MAYAK_SESSION_SECRET='%s'\n" "$GENERATED_SECRET"
    printf "MAYAK_SESSION_TTL_SECONDS='28800'\n"
    printf "MAYAK_COOKIE_SECURE='false'\n"
    printf "MAYAK_WARMUP='true'\n"
    printf "MAYAK_OLLAMA_KEEP_ALIVE='60m'\n"
    printf "MAYAK_RESPONSE_CACHE_TTL='600'\n"
    printf "MAYAK_RESPONSE_CACHE_SIZE='128'\n"
  } > "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  echo
  echo "Создан локальный вход сотрудника:"
  echo "  Логин:  $GENERATED_LOGIN"
  echo "  Пароль: $GENERATED_PASSWORD"
  echo "Сохраните пароль: повторно он не показывается. Для сброса удалите .env и снова запустите ./start.sh."
fi

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo
  echo "Останавливаю Маяк..."
  [[ -n "$BACKEND_PID" ]] && kill "$BACKEND_PID" 2>/dev/null || true
  [[ -n "$FRONTEND_PID" ]] && kill "$FRONTEND_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}

trap cleanup EXIT INT TERM

cd "$PROJECT_DIR"
"$PYTHON_BIN" -m uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!

cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!

echo
echo "Маяк запускается:"
echo "  Интерфейс: http://localhost:5173"
echo "  Backend:   http://localhost:8000"
echo "  Swagger:   http://localhost:8000/docs"
echo
echo "Для остановки нажмите Ctrl+C."

while kill -0 "$BACKEND_PID" 2>/dev/null && kill -0 "$FRONTEND_PID" 2>/dev/null; do
  sleep 1
done

echo "Один из процессов завершился. Смотрите ошибку выше."
exit 1
