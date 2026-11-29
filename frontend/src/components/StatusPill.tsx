import { CheckCircle2, CircleAlert, LoaderCircle } from 'lucide-react'
import type { HealthResponse } from '../types'

interface Props {
  health: HealthResponse | null
  loading: boolean
  error: string | null
}

export default function StatusPill({ health, loading, error }: Props) {
  if (loading) return <div className="status-pill status-pill--loading"><LoaderCircle size={14} className="spin" /> Проверяем систему</div>
  if (error || !health) return <div className="status-pill status-pill--error"><CircleAlert size={14} /> Backend недоступен</div>
  const ready = health.status === 'ok'
  return (
    <div className={`status-pill ${ready ? 'status-pill--ready' : 'status-pill--warning'}`} title={`ChromaDB: ${health.chroma_ready ? 'доступна' : 'недоступна'} · Ollama: ${health.ollama_ready ? 'доступна' : 'недоступна'}`}>
      {ready ? <CheckCircle2 size={14} /> : <CircleAlert size={14} />}
      {ready ? 'Система активна' : 'Работает с ограничениями'}
    </div>
  )
}
