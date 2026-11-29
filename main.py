from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List

from rag_engine import generate_rag_response

app = FastAPI(title="Маяк B2B API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AskRequest(BaseModel):
    query: str

class AskResponse(BaseModel):
    answer: str
    sources: List[str] = []

@app.get("/api/health")
@app.get("/api/v1/health")
async def health_check():
    return {"status": "online"}

@app.post("/api/v1/search", response_model=AskResponse)
@app.post("/api/v1/ask", response_model=AskResponse)
@app.post("/api/ask", response_model=AskResponse)
async def ask_question(request: AskRequest):
    try:
        result = generate_rag_response(request.query)
        
        # Правильно распаковываем словарь от твоей нейросети!
        if isinstance(result, dict):
            answer_text = result.get("answer", str(result))
            sources_list = result.get("sources", [])
            return AskResponse(answer=str(answer_text), sources=sources_list)
            
        elif isinstance(result, tuple):
            return AskResponse(answer=str(result[0]), sources=result[1] if len(result) > 1 else [])
        else:
            return AskResponse(answer=str(result), sources=[])
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
