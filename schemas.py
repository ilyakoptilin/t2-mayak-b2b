from pydantic import BaseModel, Field, field_validator


class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2_000)
    include_archive: bool = False
    top_k: int = Field(default=5, ge=1, le=10)

    @field_validator("query")
    @classmethod
    def validate_query(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Пустой запрос")
        return value


class SourceDocument(BaseModel):
    doc_id: str
    title: str
    url: str = ""
    status: str = "missing"
    available: bool = False
    relevance_score: float = Field(ge=0, le=1)
    pages: list[str] = Field(default_factory=list)
    document_type: str = ""
    category: str = ""


class ServiceCard(BaseModel):
    title: str
    price: str
    target_audience: str
    connect_steps: str
    objections_handling: str


class SearchResponse(BaseModel):
    query: str
    answer: str
    include_archive: bool = False
    service_card: ServiceCard | None = None
    sources: list[SourceDocument] = Field(default_factory=list)
    is_mock: bool = False
    latency_ms: int = 0
    cached: bool = False


class HealthResponse(BaseModel):
    status: str
    chroma_ready: bool
    chroma_documents_count: int
    ollama_ready: bool
    model_name: str


class KnowledgeDocument(BaseModel):
    doc_id: str
    title: str
    url: str = ""
    status: str
    available: bool = False
    document_type: str = ""
    category: str = ""
    pages: list[str] = Field(default_factory=list)
    chunks_count: int = 0


class DocumentsResponse(BaseModel):
    items: list[KnowledgeDocument] = Field(default_factory=list)
    total: int
    active: int
    archived: int


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class EmployeeInfo(BaseModel):
    username: str
    display_name: str


class AuthSession(BaseModel):
    authenticated: bool
    user: EmployeeInfo | None = None
