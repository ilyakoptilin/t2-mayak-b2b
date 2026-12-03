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
  available: boolean
  relevance_score: number
  pages: string[]
  document_type: string
  category: string
}

export interface SearchResponse {
  query: string
  answer: string
  include_archive: boolean
  service_card: ServiceCardData | null
  sources: SourceDocument[]
  is_mock: boolean
  latency_ms: number
  cached: boolean
}

export interface HealthResponse {
  status: string
  chroma_ready: boolean
  chroma_documents_count: number
  ollama_ready: boolean
  model_name: string
}

export interface DocumentsResponse {
  items: Array<{
    doc_id: string
    title: string
    url: string
    status: 'active' | 'archive'
    available: boolean
    document_type: string
    category: string
    pages: string[]
    chunks_count: number
  }>
  total: number
  active: number
  archived: number
}

export interface AuthUser {
  username: string
  display_name: string
}

export interface AuthSession {
  authenticated: boolean
  user: AuthUser | null
}
