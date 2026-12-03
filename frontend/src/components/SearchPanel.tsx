import { ArrowUp, Archive, Sparkles } from 'lucide-react'
import { FormEvent, useState } from 'react'

interface Props {
  onSearch: (query: string, includeArchive: boolean) => void
  loading: boolean
  initialArchive?: boolean
}

const suggestions = [
  'Какие условия тарифа «Моя Команда 2026»?',
  'Что входит в услугу корпоративной АТС?',
  'Какие условия архивного тарифа?',
]

export default function SearchPanel({ onSearch, loading, initialArchive = false }: Props) {
  const [query, setQuery] = useState('')
  const [includeArchive, setIncludeArchive] = useState(initialArchive)

  function runSearch() {
    const preparedQuery = query.trim()
    if (!preparedQuery || loading) return
    setQuery('')
    onSearch(preparedQuery, includeArchive)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    runSearch()
  }

  return (
    <section className="search-panel">
      <div className="search-panel-top">
        <div className="search-label"><span className="search-label-icon"><Sparkles size={15} /></span> ПОИСК ПО БАЗЕ ЗНАНИЙ</div>
        <span className="search-hint">Задайте вопрос своими словами</span>
      </div>
      <form onSubmit={submit}>
        <textarea
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              runSearch()
            }
          }}
          placeholder="Например: какие условия подключения корпоративной АТС?"
          rows={2}
          aria-label="Ваш вопрос"
        />
        <div className="search-panel-actions">
          <label className={`archive-toggle ${includeArchive ? 'archive-toggle--active' : ''}`}>
            <input type="checkbox" checked={includeArchive} onChange={(event) => setIncludeArchive(event.target.checked)} />
            <Archive size={15} />
            <span>Учитывать архивные документы</span>
          </label>
          <button className="submit-button" type="submit" disabled={!query.trim() || loading}>
            {loading ? <span className="button-spinner" /> : <>Найти ответ <ArrowUp size={16} /></>}
          </button>
        </div>
      </form>
      <div className="suggestions">
        <span>Попробуйте спросить:</span>
        {suggestions.map((item) => (
          <button key={item} onClick={() => setQuery(item)}>{item}</button>
        ))}
      </div>
    </section>
  )
}
