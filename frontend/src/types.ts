export interface SearchRequest {
  query: string
  include_archive: boolean
  top_k: number
}

export interface ServiceCardData {
  title: string
  price: string
  target_audience: string
  connect_steps: string
  objections_handling: string
}

export interface SourceDocument {
  doc_id: string
  title: string
  url: string
  status: string
  relevance_score: number
}

export interface SearchResponse {
  query: string
  answer: string
  service_card: ServiceCardData | null
  sources: SourceDocument[]
  is_mock: boolean
  latency_ms: number
}

export interface HealthResponse {
  status: string
  chroma_ready: boolean
  chroma_documents_count: number
  ollama_ready: boolean
  model_name: string
}

export interface DocumentsResponse {
  items: Array<{ doc_id: string; title: string; url: string; status: string; author: string; date: string }>
  total: number
}
