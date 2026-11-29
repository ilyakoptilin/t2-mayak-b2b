import { useCallback, useEffect, useState } from 'react'
import { Activity, BookOpen, Menu, RefreshCw, Search as SearchIcon } from 'lucide-react'
import Sidebar, { type Page } from './components/Sidebar'
import StatusPill from './components/StatusPill'
import SearchPanel from './components/SearchPanel'
import AnswerView from './components/AnswerView'
import Welcome from './components/Welcome'
import { getDocuments, getHealth, searchRegulations } from './api'
import type { DocumentsResponse, HealthResponse, SearchResponse } from './types'

interface HistoryItem {
  query: string
  result: SearchResponse
  createdAt: string
}

export default function App() {
  const [page, setPage] = useState<Page>('search')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [healthLoading, setHealthLoading] = useState(true)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SearchResponse | null>(null)
  const [lastQuery, setLastQuery] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [documents, setDocuments] = useState<DocumentsResponse | null>(null)
  const [documentsLoading, setDocumentsLoading] = useState(false)
  const [documentsError, setDocumentsError] = useState<string | null>(null)

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true)
    setHealthError(null)
    try {
      const data = await getHealth()
      setHealth(data)
    } catch (err) {
      setHealth(null)
      setHealthError(err instanceof Error ? err.message : 'Не удалось проверить backend')
    } finally {
      setHealthLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshHealth()
    const interval = window.setInterval(() => void refreshHealth(), 30000)
    return () => window.clearInterval(interval)
  }, [refreshHealth])

  const loadDocuments = useCallback(async () => {
    setDocumentsLoading(true)
    setDocumentsError(null)
    try { setDocuments(await getDocuments(true)) }
    catch (err) { setDocumentsError(err instanceof Error ? err.message : 'Не удалось загрузить документы') }
    finally { setDocumentsLoading(false) }
  }, [])

  useEffect(() => { if (page === 'documents') void loadDocuments() }, [page, loadDocuments])

  async function handleSearch(query: string, includeArchive: boolean) {
    setLoading(true)
    setError(null)
    setLastQuery(query)
    setPage('search')
    try {
      const data = await searchRegulations({ query, include_archive: includeArchive, top_k: 2 })
      setResult(data)
      setHistory((current) => [{ query, result: data, createdAt: new Date().toLocaleString('ru-RU') }, ...current].slice(0, 30))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить поиск')
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app-shell">
      <Sidebar page={page} onNavigate={setPage} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Открыть меню"><Menu size={20} /></button>
            <div className="breadcrumb"><span>Маяк</span><i>/</i><strong>{page === 'search' ? 'Умный поиск' : page === 'documents' ? 'База знаний' : 'История запросов'}</strong></div>
          </div>
          <div className="topbar-right">
            <StatusPill health={health} loading={healthLoading} error={healthError} />
            <button className="icon-button refresh-button" onClick={() => void refreshHealth()} title="Обновить статус"><RefreshCw size={16} /></button>
            <div className="topbar-divider" />
            <div className="profile-dot">B</div>
          </div>
        </header>

        <div className="page-content chat-page">
          {page === 'search' && (
            <>
              <div className="chat-heading">
                <div className="chat-heading-mark"><span>m</span></div>
                <div><div className="eyebrow">КОРПОРАТИВНАЯ БАЗА ЗНАНИЙ</div><h1>Чем могу помочь?</h1><p>Задайте вопрос по продуктам, услугам и регламентам Т2.</p></div>
              </div>
              <div className="chat-stream">
                {!result && !loading && !error && <Welcome />}
                {lastQuery && (result || loading || error) && <div className="user-message"><div className="user-avatar">ВЫ</div><div className="message-bubble user-bubble">{lastQuery}</div></div>}
                {loading && <div className="assistant-message"><div className="assistant-avatar"><Activity size={17} /></div><div className="message-bubble assistant-bubble loading-inline"><span className="button-spinner" /><span>Ищу информацию в базе знаний…</span></div></div>}
                {error && <div className="error-banner"><Activity size={18} /><div><strong>Не удалось выполнить поиск</strong><span>{error}</span></div><button onClick={() => setError(null)}>Закрыть</button></div>}
                {!loading && result && <div className="assistant-message"><div className="assistant-avatar"><Activity size={17} /></div><div className="assistant-message-body"><div className="assistant-label"><strong>Маяк</strong><span>Ответ подготовлен на основе документов</span></div><AnswerView result={result} /></div></div>}
              </div>
              <div className="composer-wrap"><SearchPanel onSearch={handleSearch} loading={loading} /></div>
            </>
          )}

          {page === 'documents' && (
            <div className="history-page">
              <div className="eyebrow">БАЗА ЗНАНИЙ</div><h1>Документы Маяка</h1>
              <p>Регламенты, тарифы и материалы, доступные для поиска.</p>
              <div style={{display:'flex', justifyContent:'flex-end', margin:'18px 0'}}>
                <button className="primary-action" onClick={() => void loadDocuments()} disabled={documentsLoading}><RefreshCw size={15}/> Обновить список</button>
              </div>
              {documentsLoading && <div className="history-empty"><span className="button-spinner"/> Загружаю документы…</div>}
              {documentsError && <div className="error-banner"><Activity size={18}/><div><strong>Не удалось загрузить базу</strong><span>{documentsError}</span></div><button onClick={() => void loadDocuments()}>Повторить</button></div>}
              {!documentsLoading && documents && (documents.items.length ? <div className="history-list">{documents.items.map((doc) => (
                <article className="history-item" key={doc.doc_id} style={{cursor:'default'}}>
                  <div className="history-item-icon"><BookOpen size={17}/></div>
                  <div className="history-item-copy"><strong>{doc.title}</strong><span>{doc.author || 'Автор не указан'}{doc.date ? ` · ${doc.date}` : ''} · {doc.status === 'maintenance' ? 'Архив' : 'Действующий'}</span></div>
                  <button className="text-icon-button" onClick={() => { setPage('search'); setLastQuery(doc.title); }} title="Использовать название в поиске"><SearchIcon size={16}/></button>
                </article>
              ))}</div> : <div className="history-empty"><BookOpen size={24}/><strong>Документы не найдены</strong><span>Проверьте, что база заполнена командой python seed_data.py.</span></div>)}
            </div>
          )}

          {page === 'history' && (
            <div className="history-page">
              <div className="eyebrow">ВАШИ ПОСЛЕДНИЕ ДЕЙСТВИЯ</div><h1>История запросов</h1><p>История хранится в памяти текущей вкладки и сбрасывается после перезагрузки.</p>
              {history.length === 0 ? <div className="history-empty"><SearchIcon size={24} /><strong>Запросов пока нет</strong><span>Выполненные поиски появятся здесь.</span><button className="primary-action" onClick={() => setPage('search')}>Начать поиск</button></div> : (
                <div className="history-list">{history.map((item, index) => (
                  <button className="history-item" key={`${item.createdAt}-${index}`} onClick={() => { setResult(item.result); setLastQuery(item.query); setPage('search') }}>
                    <div className="history-item-icon"><SearchIcon size={17} /></div><div className="history-item-copy"><strong>{item.query}</strong><span>{item.createdAt} · {item.result.sources.length} источника</span></div><span className="history-arrow">↗</span>
                  </button>
                ))}</div>
              )}
            </div>
          )}
        </div>
        <footer className="app-footer"><span>МАЯК B2B</span><span>Интеллектуальный помощник для бизнеса</span><span>© Т2</span></footer>
      </main>
    </div>
  )
}
