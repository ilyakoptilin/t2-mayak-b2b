import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, Archive, BookOpen, Database, ExternalLink, FileText, Menu, PanelLeftOpen, RefreshCw, Search as SearchIcon } from 'lucide-react'
import Sidebar, { type Page } from './components/Sidebar'
import StatusPill from './components/StatusPill'
import SearchPanel from './components/SearchPanel'
import AnswerView from './components/AnswerView'
import LoginPage from './components/LoginPage'
import Welcome from './components/Welcome'
import { getAuthSession, getDocuments, getHealth, logoutEmployee, searchRegulations } from './api'
import type { AuthUser, DocumentsResponse, HealthResponse, SearchResponse } from './types'

interface HistoryItem {
  query: string
  result: SearchResponse
  createdAt: string
}

export default function App() {
  const [authReady, setAuthReady] = useState(false)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [page, setPage] = useState<Page>('search')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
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
  const [documentsQuery, setDocumentsQuery] = useState('')
  const [documentsFilter, setDocumentsFilter] = useState<'all' | 'active' | 'archive'>('all')

  useEffect(() => {
    let active = true
    void getAuthSession()
      .then((session) => { if (active) setAuthUser(session.authenticated ? session.user : null) })
      .catch(() => { if (active) setAuthUser(null) })
      .finally(() => { if (active) setAuthReady(true) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const resetSession = () => setAuthUser(null)
    window.addEventListener('mayak:unauthorized', resetSession)
    return () => window.removeEventListener('mayak:unauthorized', resetSession)
  }, [])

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
    if (!authUser) return
    void refreshHealth()
    const interval = window.setInterval(() => void refreshHealth(), 30000)
    return () => window.clearInterval(interval)
  }, [authUser, refreshHealth])

  const loadDocuments = useCallback(async () => {
    setDocumentsLoading(true)
    setDocumentsError(null)
    try { setDocuments(await getDocuments(true)) }
    catch (err) { setDocumentsError(err instanceof Error ? err.message : 'Не удалось загрузить документы') }
    finally { setDocumentsLoading(false) }
  }, [])

  useEffect(() => { if (authUser && page === 'documents') void loadDocuments() }, [authUser, page, loadDocuments])

  const visibleDocuments = useMemo(() => {
    const query = documentsQuery.trim().toLocaleLowerCase('ru-RU')
    return (documents?.items ?? []).filter((document) => {
      const matchesStatus = documentsFilter === 'all' || document.status === documentsFilter
      const searchable = `${document.title} ${document.document_type} ${document.category}`.toLocaleLowerCase('ru-RU')
      return matchesStatus && (!query || searchable.includes(query))
    })
  }, [documents, documentsFilter, documentsQuery])

  async function handleSearch(query: string, includeArchive: boolean) {
    setLoading(true)
    setError(null)
    setLastQuery(query)
    setPage('search')
    try {
      const data = await searchRegulations({ query, include_archive: includeArchive, top_k: 5 })
      setResult(data)
      setHistory((current) => [{ query, result: data, createdAt: new Date().toLocaleString('ru-RU') }, ...current].slice(0, 30))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить поиск')
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  async function handleLogout() {
    try { await logoutEmployee() }
    finally {
      setAuthUser(null)
      setResult(null)
      setHistory([])
      setDocuments(null)
    }
  }

  if (!authReady) {
    return <div className="auth-loading"><div className="login-brand"><span>t2</span><div><strong>маяк</strong><small>B2B ASSISTANT</small></div></div><span className="button-spinner"/><p>Проверяем доступ…</p></div>
  }

  if (!authUser) return <LoginPage onAuthenticated={setAuthUser} />

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        onNavigate={setPage}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={() => setSidebarCollapsed((current) => !current)}
        user={authUser}
        onLogout={() => void handleLogout()}
      />
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Открыть меню"><Menu size={20} /></button>
            {sidebarCollapsed && <button className="icon-button desktop-sidebar-open" onClick={() => setSidebarCollapsed(false)} aria-label="Развернуть боковую панель" title="Развернуть панель"><PanelLeftOpen size={19} /></button>}
            <div className="breadcrumb"><span>Маяк</span><i>/</i><strong>{page === 'search' ? 'Умный поиск' : page === 'documents' ? 'База знаний' : 'История запросов'}</strong></div>
          </div>
          <div className="topbar-right">
            <StatusPill health={health} loading={healthLoading} error={healthError} />
            <button className="icon-button refresh-button" onClick={() => void refreshHealth()} title="Обновить статус"><RefreshCw size={16} /></button>
            <div className="topbar-divider" />
            <div className="profile-dot" title={authUser.display_name}>{authUser.display_name.slice(0, 1).toLocaleUpperCase('ru-RU')}</div>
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
                {!loading && result && <div className="assistant-message"><div className="assistant-avatar"><Activity size={17} /></div><div className="assistant-message-body"><div className="assistant-label"><strong>Маяк</strong><span>{result.cached ? 'Ответ получен из защищённого кеша' : 'Ответ подготовлен на основе документов'}</span></div><AnswerView result={result} /></div></div>}
              </div>
              <div className="composer-wrap"><SearchPanel onSearch={handleSearch} loading={loading} /></div>
            </>
          )}

          {page === 'documents' && (
            <div className="knowledge-page">
              <div className="knowledge-header">
                <div><div className="eyebrow">БАЗА ЗНАНИЙ</div><h1>Документы Маяка</h1><p>Регламенты, тарифы и материалы, по которым ассистент готовит ответы.</p></div>
                <button className="secondary-action" onClick={() => void loadDocuments()} disabled={documentsLoading}><RefreshCw className={documentsLoading ? 'spin' : ''} size={15}/> Обновить</button>
              </div>
              {documents && <div className="knowledge-stats">
                <div><Database size={18}/><span><strong>{documents.total}</strong> документов</span></div>
                <div><FileText size={18}/><span><strong>{documents.active}</strong> действующих</span></div>
                <div><Archive size={18}/><span><strong>{documents.archived}</strong> архивных</span></div>
              </div>}
              <div className="knowledge-toolbar">
                <label className="knowledge-search"><SearchIcon size={16}/><input value={documentsQuery} onChange={(event) => setDocumentsQuery(event.target.value)} placeholder="Найти документ по названию" /></label>
                <select value={documentsFilter} onChange={(event) => setDocumentsFilter(event.target.value as 'all' | 'active' | 'archive')} aria-label="Фильтр документов">
                  <option value="all">Все документы</option><option value="active">Действующие</option><option value="archive">Архивные</option>
                </select>
              </div>
              {documentsLoading && <div className="history-empty"><span className="button-spinner"/> Загружаю документы…</div>}
              {documentsError && <div className="error-banner"><Activity size={18}/><div><strong>Не удалось загрузить базу</strong><span>{documentsError}</span></div><button onClick={() => void loadDocuments()}>Повторить</button></div>}
              {!documentsLoading && documents && (visibleDocuments.length ? <div className="knowledge-list">{visibleDocuments.map((doc) => (
                <article className="knowledge-card" key={doc.doc_id}>
                  <div className="knowledge-file-icon"><FileText size={19}/><span>{doc.document_type || 'file'}</span></div>
                  <div className="knowledge-card-copy">
                    <div className="knowledge-card-heading"><strong>{doc.title}</strong><span className={`document-status document-status--${doc.status}`}>{doc.status === 'archive' ? 'Архив' : 'Действующий'}</span></div>
                    <div className="knowledge-meta"><span>{doc.chunks_count} фрагментов</span>{doc.pages.length > 0 && <span>{doc.pages.length} стр.</span>}<span>{doc.available ? 'Локальный файл доступен' : 'Только в индексе'}</span></div>
                  </div>
                  <div className="knowledge-actions">
                    <button className="text-action" onClick={() => void handleSearch(`Кратко опиши документ «${doc.title}»`, doc.status === 'archive')}><SearchIcon size={14}/> Спросить</button>
                    {doc.url && <a className="text-action" href={doc.url} target="_blank" rel="noreferrer"><ExternalLink size={14}/> Открыть</a>}
                  </div>
                </article>
              ))}</div> : <div className="history-empty"><BookOpen size={24}/><strong>Документы не найдены</strong><span>{documentsQuery || documentsFilter !== 'all' ? 'Попробуйте изменить запрос или фильтр.' : 'Проверьте подключение к ChromaDB.'}</span></div>)}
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
