import { Archive, BookOpen, Check, Clock3, ExternalLink, HelpCircle, LogOut, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { AuthUser } from '../types'

type Page = 'search' | 'documents' | 'history'

interface SidebarProps {
  page: Page
  onNavigate: (page: Page) => void
  open: boolean
  onClose: () => void
  collapsed: boolean
  onToggleCollapsed: () => void
  user: AuthUser
  onLogout: () => void
}

export default function Sidebar({ page, onNavigate, open, onClose, collapsed, onToggleCollapsed, user, onLogout }: SidebarProps) {
  const [helpOpen, setHelpOpen] = useState(false)
  const items: { id: Page; label: string; icon: typeof Search }[] = [
    { id: 'search', label: 'Умный поиск', icon: Search },
    { id: 'documents', label: 'База знаний', icon: BookOpen },
    { id: 'history', label: 'История запросов', icon: Clock3 },
  ]

  useEffect(() => {
    if (!helpOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHelpOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [helpOpen])

  return (
    <>
      {open && <button className="sidebar-backdrop" aria-label="Закрыть меню" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''} ${collapsed ? 'sidebar--collapsed' : ''}`}>
        <div className="brand">
          <div className="brand-mark">t2</div>
          <div>
            <div className="brand-name">маяк</div>
            <div className="brand-caption">B2B ASSISTANT</div>
          </div>
          <button className="icon-button sidebar-collapse-button" onClick={onToggleCollapsed} aria-label="Свернуть боковую панель" title="Свернуть панель"><X size={18} /></button>
          <button className="icon-button sidebar-mobile-close" onClick={onClose} aria-label="Закрыть меню"><X size={18} /></button>
        </div>

        <div className="workspace-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav className="nav-list">
          {items.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-item ${page === id ? 'nav-item--active' : ''}`}
              onClick={() => { onNavigate(id); onClose() }}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {id === 'search' && <span className="nav-live-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button className="sidebar-help" onClick={() => setHelpOpen(true)}>
            <div className="help-icon"><HelpCircle size={18} /></div>
            <div><strong>Нужна помощь?</strong><span>Инструкция по работе с Маяком</span></div>
          </button>
          <div className="sidebar-footer">
            <div className="footer-avatar">{user.display_name.slice(0, 1).toLocaleUpperCase('ru-RU')}</div>
            <div className="footer-user"><strong>{user.display_name}</strong><span>{user.username} · Т2</span></div>
            <button className="icon-button sidebar-logout" onClick={onLogout} aria-label="Выйти" title="Выйти"><LogOut size={16}/></button>
          </div>
        </div>
      </aside>
      {helpOpen && <div className="help-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false) }}>
        <section className="help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
          <div className="help-modal-header">
            <div className="help-modal-mark"><HelpCircle size={21}/></div>
            <div><div className="eyebrow">КРАТКАЯ ИНСТРУКЦИЯ</div><h2 id="help-title">Как работать с Маяком</h2></div>
            <button className="icon-button" onClick={() => setHelpOpen(false)} aria-label="Закрыть инструкцию"><X size={18}/></button>
          </div>
          <div className="help-steps">
            <article><span><Search size={18}/></span><div><strong>1. Задайте конкретный вопрос</strong><p>Укажите услугу, процесс или номер раздела. Например: «Какие правила действуют по пункту 8.3?»</p></div></article>
            <article><span><Check size={18}/></span><div><strong>2. Проверьте источники</strong><p>Номера [1], [2] ведут к документам, на которых основан ответ. Критичные условия сверяйте с оригиналом.</p></div></article>
            <article><span><Archive size={18}/></span><div><strong>3. При необходимости включите архив</strong><p>По умолчанию архивные документы исключены. Включайте их только для поиска старых условий.</p></div></article>
            <article><span><BookOpen size={18}/></span><div><strong>4. Используйте базу знаний</strong><p>Во вкладке можно найти документ по названию, открыть локальный файл или задать вопрос по нему.</p></div></article>
          </div>
          <div className="help-modal-tip"><ExternalLink size={15}/><span>Если ответ выглядит неполным или выходит за тему, откройте источник и уточните вопрос с номером нужного пункта.</span></div>
          <button className="help-modal-done" onClick={() => setHelpOpen(false)}>Понятно</button>
        </section>
      </div>}
    </>
  )
}

export type { Page }
