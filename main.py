import os
import time
from contextlib import asynccontextmanager
from threading import Thread
from urllib.parse import quote

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse

from auth import (
    COOKIE_NAME,
    COOKIE_SECURE,
    SESSION_TTL_SECONDS,
    Employee,
    auth_is_configured,
    create_session,
    optional_employee,
    require_employee,
    verify_credentials,
)
from document_store import find_document, iter_archive_document
from rag_engine import (
    DEFAULT_MODEL,
    generate_rag_response,
    get_chroma_count,
    list_knowledge_documents,
    ollama_is_ready,
    warmup_services,
)
from schemas import (
    AuthSession,
    DocumentsResponse,
    EmployeeInfo,
    HealthResponse,
    LoginRequest,
    SearchRequest,
    SearchResponse,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if os.getenv("MAYAK_WARMUP", "true").casefold() == "true":
        Thread(target=warmup_services, name="mayak-warmup", daemon=True).start()
    yield


app = FastAPI(title="Маяк B2B API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/api/v1/auth/login", response_model=AuthSession)
def login(request: LoginRequest, response: Response):
    if not auth_is_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Вход ещё не настроен. Запустите приложение через ./start.sh.",
        )
    if not verify_credentials(request.username.strip(), request.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Неверный логин или пароль",
        )

    employee = Employee(
        username=request.username.strip(),
        display_name=os.getenv("MAYAK_AUTH_DISPLAY_NAME", "Сотрудник Т2").strip()
        or "Сотрудник Т2",
    )
    response.set_cookie(
        key=COOKIE_NAME,
        value=create_session(employee),
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    return AuthSession(
        authenticated=True,
        user=EmployeeInfo(
            username=employee.username,
            display_name=employee.display_name,
        ),
    )


@app.get("/api/v1/auth/session", response_model=AuthSession)
def auth_session(request: Request):
    employee = optional_employee(request)
    if employee is None:
        return AuthSession(authenticated=False)
    return AuthSession(
        authenticated=True,
        user=EmployeeInfo(
            username=employee.username,
            display_name=employee.display_name,
        ),
    )


@app.post("/api/v1/auth/logout", response_model=AuthSession)
def logout(response: Response):
    response.delete_cookie(
        key=COOKIE_NAME,
        path="/",
        secure=COOKIE_SECURE,
        httponly=True,
        samesite="lax",
    )
    return AuthSession(authenticated=False)


@app.get("/api/health", response_model=HealthResponse)
@app.get("/api/v1/health", response_model=HealthResponse)
def health_check(_: Employee = Depends(require_employee)):
    try:
        documents_count = get_chroma_count()
        chroma_ready = True
    except Exception:
        documents_count = 0
        chroma_ready = False

    ollama_ready = ollama_is_ready()
    return HealthResponse(
        status="ok" if chroma_ready and ollama_ready else "degraded",
        chroma_ready=chroma_ready,
        chroma_documents_count=documents_count,
        ollama_ready=ollama_ready,
        model_name=DEFAULT_MODEL,
    )


@app.get("/api/v1/documents/open")
def open_document(
    source: str = Query(min_length=1, max_length=500),
    _: Employee = Depends(require_employee),
):
    location = find_document(source)
    if location is None:
        raise HTTPException(status_code=404, detail="Локальный документ не найден")

    if location.is_archive_member:
        content_disposition = (
            "inline; filename*=UTF-8''" + quote(location.filename, safe="")
        )
        return StreamingResponse(
            iter_archive_document(location),
            media_type=location.media_type,
            headers={"Content-Disposition": content_disposition},
        )

    return FileResponse(
        path=location.path,
        media_type=location.media_type,
        filename=location.filename,
        content_disposition_type="inline",
    )


@app.get("/api/v1/documents", response_model=DocumentsResponse)
def get_documents(
    include_archive: bool = True,
    _: Employee = Depends(require_employee),
):
    try:
        return DocumentsResponse(**list_knowledge_documents(include_archive))
    except Exception as error:
        raise HTTPException(
            status_code=500, detail=f"Не удалось загрузить базу знаний: {error}"
        ) from error


@app.post("/api/v1/search", response_model=SearchResponse)
@app.post("/api/v1/ask", response_model=SearchResponse)
@app.post("/api/ask", response_model=SearchResponse)
def ask_question(
    request: SearchRequest,
    _: Employee = Depends(require_employee),
):
    started_at = time.perf_counter()
    try:
        result = generate_rag_response(
            request.query,
            top_k=request.top_k,
            include_archive=request.include_archive,
        )
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error)) from error

    return SearchResponse(
        query=request.query,
        answer=str(result.get("answer", "")),
        include_archive=request.include_archive,
        service_card=result.get("service_card"),
        sources=result.get("sources", []),
        cached=bool(result.get("cached", False)),
        latency_ms=round((time.perf_counter() - started_at) * 1000),
    )
