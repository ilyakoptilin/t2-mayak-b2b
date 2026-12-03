import { AlertTriangle, ArrowUpRight, Check, Clock3, Copy, FileText, Info, Sparkles } from 'lucide-react'
import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import type { SearchResponse } from '../types'

interface Props {
  result: SearchResponse
}

function formatStatus(status: string) {
  if (status === 'active') return { label: 'Действующий', className: 'tag--green' }
  if (status === 'archive') return { label: 'Архив', className: 'tag--amber' }
  if (status === 'available') return { label: 'Доступен локально', className: 'tag--green' }
  if (status === 'missing') return { label: 'Файл не найден', className: 'tag--amber' }
  if (status === 'new_sales') return { label: 'Действующий', className: 'tag--green' }
  if (status === 'maintenance') return { label: 'Архив', className: 'tag--amber' }
  return { label: status, className: 'tag--gray' }
}

export default function AnswerView({ result }: Props) {
  const [copied, setCopied] = useState(false)
  const card = result.service_card

  async function copyAnswer() {
    try {
      await navigator.clipboard.writeText(result.answer)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const cleanAnswer = result.answer
    ? result.answer
        // 1. Убираем лишние кавычки на краях и возле жирного текста
        .replace(/^["']+|["']+$/g, '')
        .replace(/\*\*"/g, '**')
        .replace(/"\*\*/g, '**')
        // 2. Склеиваем цифру или маркер с текстом, если после них есть пустой перенос
        .replace(/(^|\n)([ \t]*(?:\d+\.|[-*+•◦]))[ \t]*\n+\s*/g, '$1$2 ')
        // 3. Убираем пустые строки (дыры) между соседними пунктами списка
        .replace(/\n{2,}(?=[ \t]*(?:[-*+•◦]|\d+\.))/g, '\n')
        // 4. Нормализуем вложенность: 3+ пробела -> 8 пробелов, 1-2 пробела -> 4 пробела
        .replace(/\n[ \t]{3,}-\s+/g, '\n        - ')
        .replace(/\n[ \t]{1,2}-\s+/g, '\n    - ')
    : ''

  const answerWithSourceLinks = cleanAnswer.replace(/\[(\d+)\](?!\()/g, (match, value) => {
    const sourceNumber = Number(value)
    return sourceNumber >= 1 && sourceNumber <= result.sources.length
      ? `[[${sourceNumber}]](#source-${sourceNumber})`
      : match
  })

  return (
    <div className="results-layout">
      <div className="results-main">
        <div className="section-heading">
          <div>
            <div className="eyebrow">РЕЗУЛЬТАТ ПОИСКА</div>
            <h2>Ответ Маяка</h2>
          </div>
          <div className="result-meta"><Clock3 size={14} /> {result.latency_ms} мс</div>
        </div>

        {result.is_mock && (
          <div className="demo-notice"><AlertTriangle size={17} /><div><strong>Демонстрационный режим</strong><span>Ответ сформирован без полноценной генерации LLM. Проверьте условия по первоисточникам.</span></div></div>
        )}

        <article className="answer-card">
          <div className="answer-card-header">
            <div className="assistant-avatar"><Sparkles size={17} /></div>
            <div className="answer-author"><strong>Маяк</strong><span>AI-помощник B2B</span></div>
            <button className="text-icon-button" onClick={copyAnswer}><Copy size={15} /> {copied ? 'Скопировано' : 'Копировать'}</button>
          </div>

          <div className="answer-content">
            <ReactMarkdown>{answerWithSourceLinks}</ReactMarkdown>
          </div>

          <div className="answer-footnote"><Info size={14} /> Ответ сформирован на основе найденных документов. Сверяйте критичные условия с источником.</div>
        </article>

        <div className="sources-section">
          <div className="section-heading section-heading--compact">
            <div><div className="eyebrow">ПОДТВЕРЖДЕНИЕ ОТВЕТА</div><h3>Источники информации <span className="count-badge">{result.sources.length}</span></h3></div>
          </div>
          <div className={`search-scope ${result.include_archive ? 'search-scope--archive' : 'search-scope--active'}`}>
            {result.include_archive
              ? <><AlertTriangle size={14}/><span>Расширенный поиск: архивные документы разрешены. Проверяйте статус каждого источника.</span></>
              : <><Check size={14}/><span>Обычный поиск: архивные документы исключены.</span></>}
          </div>
          {result.sources.length === 0 ? (
            <div className="empty-inline">Источники по этому запросу не найдены.</div>
          ) : (
            <div className="source-list">
              {result.sources.map((source, index) => {
                const status = formatStatus(source.status)
                const score = Math.round(Math.max(0, Math.min(1, source.relevance_score)) * 100)
                return (
                  <article className="source-item" id={`source-${index + 1}`} key={source.doc_id}>
                    <div className="source-icon"><FileText size={18} /></div>
                    <div className="source-info">
                      <div className="source-title-row"><strong>[{index + 1}] {source.title}</strong><span className={`status-tag ${status.className}`}>{status.label}</span></div>
                      <div className="source-subtitle">
                        {source.pages.length > 0 ? `Страницы: ${source.pages.join(', ')}` : 'Страница не указана'}
                        {source.document_type ? ` · ${source.document_type}` : ''}
                        {!source.available ? ' · локальный файл не найден' : ''}
                      </div>
                      <div className="relevance"><span>Релевантность</span><div className="relevance-track"><i style={{ width: `${score}%` }} /></div><strong>{score}%</strong></div>
                    </div>
                    {source.url
                      ? <a className="source-link" href={source.url} target="_blank" rel="noreferrer" title="Открыть документ"><ArrowUpRight size={17} /></a>
                      : <span className="source-link source-link--disabled" title="Локальный файл не найден"><ArrowUpRight size={17} /></span>}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {card && <aside className="results-aside">
        <div className="aside-title"><span className="aside-title-icon"><FileText size={16} /></span><div><strong>Карточка услуги</strong><span>Краткая информация для клиента</span></div></div>
        <div className="service-card">
          <div className="service-kicker">ПРОДУКТ / УСЛУГА</div>
          <h3>{card.title}</h3>
          <div className="service-price-label">Стоимость</div>
          <div className="service-price">{card.price}</div>
          <div className="service-divider" />
          <div className="service-detail"><span>Целевая аудитория</span><p>{card.target_audience}</p></div>
          <div className="service-detail"><span>Подключение</span><p>{card.connect_steps}</p></div>
          <div className="service-detail"><span>Работа с возражениями</span><p>{card.objections_handling}</p></div>
          <button className="copy-card-button" onClick={() => navigator.clipboard.writeText([card.title, `Стоимость: ${card.price}`, `Аудитория: ${card.target_audience}`, `Подключение: ${card.connect_steps}`, `Возражения: ${card.objections_handling}`].join('\n'))}><Copy size={15} /> Скопировать карточку</button>
        </div>
        <div className="aside-tip"><Check size={15} /><span>Используйте ссылки на документы, чтобы проверить условия перед консультацией клиента.</span></div>
      </aside>}
    </div>
  )
}
