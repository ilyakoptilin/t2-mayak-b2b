#!/usr/bin/env bash

set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="$PROJECT_DIR/venv/bin/python"
FRONTEND_DIR="$PROJECT_DIR/frontend"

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
