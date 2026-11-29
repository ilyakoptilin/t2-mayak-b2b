import type { DocumentsResponse, HealthResponse, SearchRequest, SearchResponse } from './types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
  } catch {
    throw new Error('Не удалось связаться с backend. Проверьте, запущен ли FastAPI на порту 8000.')
  }

  if (!response.ok) {
    let detail = `Ошибка сервера (${response.status})`
    try {
      const body = await response.json()
      if (typeof body.detail === 'string') detail = body.detail
    } catch {
      // Оставляем универсальное сообщение, если сервер вернул не JSON.
    }
    throw new Error(detail)
  }

  return response.json() as Promise<T>
}

export function getHealth() {
  return request<HealthResponse>('/api/v1/health')
}

export function searchRegulations(payload: SearchRequest) {
  return request<SearchResponse>('/api/v1/search', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function getDocuments(includeArchive = true) {
  return request<DocumentsResponse>(`/api/v1/documents?include_archive=${includeArchive}`)
}
