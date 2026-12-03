from fastapi.testclient import TestClient
from unittest.mock import patch
from auth import Employee, require_employee
from main import app

client = TestClient(app)
app.dependency_overrides[require_employee] = lambda: Employee(
    username="test-employee", display_name="Тестовый сотрудник"
)



def test_api_ask_success_full_answer():
    """Тест: Идеальный сценарий, база нашла ответ"""
    with patch('main.generate_rag_response') as mock_generate:
        mock_generate.return_value = {
            "answer": "Для подключения APN создайте заявку в BPM7.",
            "service_card": {
                "title": "Выделенный APN",
                "price": "Не указано в найденных документах",
                "target_audience": "Корпоративные клиенты",
                "connect_steps": "Создать заявку в BPM7",
                "objections_handling": "Не указано в найденных документах",
            },
            "sources": [{
                "doc_id": "chunk-1",
                "title": "Docs_sxema.xlsx",
                "url": "/api/v1/documents/open?source=Docs_sxema.xlsx",
                "status": "available",
                "available": True,
                "relevance_score": 0.9,
                "pages": ["1"],
                "document_type": "xlsx",
                "category": "B2B",
            }]
        }
        
        response = client.post("/api/ask", json={"query": "Как подключить APN?"})
        
        assert response.status_code == 200
        data = response.json()
        assert data["answer"] == "Для подключения APN создайте заявку в BPM7."
        assert data["include_archive"] is False
        assert len(data["sources"]) == 1
        assert data["sources"][0]["title"] == "Docs_sxema.xlsx"
        assert data["service_card"]["title"] == "Выделенный APN"
        mock_generate.assert_called_once_with(
            "Как подключить APN?", top_k=5, include_archive=False
        )

def test_api_ask_no_data_in_db():
    """Тест: Идеальный запрос, но в базе нет документов (проверка промпта)"""
    with patch('main.generate_rag_response') as mock_generate:
        mock_generate.return_value = {
            "answer": "В текущих регламентах базы знаний нет точной информации по этому запросу.",
            "sources": []
        }
        
        response = client.post("/api/ask", json={"query": "Как запустить адронный коллайдер?"})
        
        assert response.status_code == 200
        data = response.json()
        assert "нет точной информации" in data["answer"]
        assert len(data["sources"]) == 0





def test_api_ask_empty_string():
    """Тест: Защита от пустых строк (проверка нашей логики в main.py)"""
    response = client.post("/api/ask", json={"query": "   "})
    assert response.status_code == 422
    assert "Пустой запрос" in response.json()["detail"][0]["msg"]

def test_api_ask_missing_field():
    """Тест: Защита от кривого JSON без ключа 'query' (проверка Pydantic)"""
    response = client.post("/api/ask", json={"wrong_key": "Как подключить APN?"})
    assert response.status_code == 422
    # Pydantic должен вернуть ошибку missing
    assert response.json()["detail"][0]["type"] == "missing"

def test_api_ask_wrong_data_type():
    """Тест: Защита от отправки чисел или списков вместо строки"""
    response = client.post("/api/ask", json={"query": ["это", "массив"]})
    assert response.status_code == 422
    assert response.json()["detail"][0]["type"] == "string_type"





def test_api_ask_ollama_offline():
    """Тест: Отработка падения локальной LLM или ChromaDB"""
    with patch('main.generate_rag_response') as mock_generate:
        mock_generate.side_effect = RuntimeError("Connection refused")
        
        response = client.post("/api/ask", json={"query": "Что-то сломалось?"})
        
        assert response.status_code == 500
        assert "Connection refused" in response.json()["detail"]


def test_documents_catalog():
    with patch("main.list_knowledge_documents") as mock_documents:
        mock_documents.return_value = {
            "items": [
                {
                    "doc_id": "doc-1",
                    "title": "Регламент.docx",
                    "url": "/api/v1/documents/open?source=Регламент.docx",
                    "status": "active",
                    "available": True,
                    "document_type": "docx",
                    "category": "B2B",
                    "pages": ["1", "2"],
                    "chunks_count": 8,
                }
            ],
            "total": 1,
            "active": 1,
            "archived": 0,
        }

        response = client.get("/api/v1/documents?include_archive=true")

        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 1
        assert data["items"][0]["available"] is True
        assert data["items"][0]["chunks_count"] == 8
        mock_documents.assert_called_once_with(True)


def test_search_requires_employee_session():
    override = app.dependency_overrides.pop(require_employee)
    try:
        anonymous_client = TestClient(app)
        response = anonymous_client.post("/api/v1/search", json={"query": "Проверка"})
        assert response.status_code == 401
        assert response.json()["detail"] == "Требуется вход сотрудника"
    finally:
        app.dependency_overrides[require_employee] = override


def test_employee_login_creates_http_only_session(monkeypatch):
    monkeypatch.setenv("MAYAK_AUTH_USERNAME", "employee")
    monkeypatch.setenv("MAYAK_AUTH_PASSWORD", "local-test-password")
    monkeypatch.delenv("MAYAK_AUTH_PASSWORD_HASH", raising=False)
    monkeypatch.setenv("MAYAK_AUTH_DISPLAY_NAME", "Иван Петров")
    monkeypatch.setenv("MAYAK_SESSION_SECRET", "test-session-secret")
    login_client = TestClient(app)

    response = login_client.post(
        "/api/v1/auth/login",
        json={"username": "employee", "password": "local-test-password"},
    )

    assert response.status_code == 200
    assert response.json()["user"]["display_name"] == "Иван Петров"
    assert "HttpOnly" in response.headers["set-cookie"]
    session = login_client.get("/api/v1/auth/session").json()
    assert session["authenticated"] is True
    assert session["user"]["username"] == "employee"
