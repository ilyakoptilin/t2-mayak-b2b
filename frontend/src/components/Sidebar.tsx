import { BookOpen, Clock3, HelpCircle, Search, Settings2, X } from 'lucide-react'

type Page = 'search' | 'documents' | 'history'

interface SidebarProps {
  page: Page
  onNavigate: (page: Page) => void
  open: boolean
  onClose: () => void
}

export default function Sidebar({ page, onNavigate, open, onClose }: SidebarProps) {
  const items: { id: Page; label: string; icon: typeof Search }[] = [
    { id: 'search', label: 'Умный поиск', icon: Search },
    { id: 'documents', label: 'База знаний', icon: BookOpen },
    { id: 'history', label: 'История запросов', icon: Clock3 },
  ]

  return (
    <>
      {open && <button className="sidebar-backdrop" aria-label="Закрыть меню" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">t2</div>
          <div>
            <div className="brand-name">маяк</div>
            <div className="brand-caption">B2B ASSISTANT</div>
          </div>
          <button className="icon-button sidebar-close" onClick={onClose} aria-label="Закрыть меню"><X size={18} /></button>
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
          <div className="sidebar-help">
            <div className="help-icon"><HelpCircle size={18} /></div>
            <div><strong>Нужна помощь?</strong><span>Инструкция по работе с Маяком</span></div>
          </div>
          <div className="sidebar-footer">
            <div className="footer-avatar">B2B</div>
            <div className="footer-user"><strong>Рабочее пространство</strong><span>Т2 · Корпоративный бизнес</span></div>
            <Settings2 size={17} className="muted-icon" />
          </div>
        </div>
      </aside>
    </>
  )
}

export type { Page }
