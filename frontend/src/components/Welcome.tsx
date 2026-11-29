import { ArrowUpRight, BriefcaseBusiness, FileSearch, MessageCircleQuestion, ShieldCheck } from 'lucide-react'

export default function Welcome() {
  return (
    <section className="welcome">
      <div className="welcome-icon"><FileSearch size={24} /></div>
      <div className="eyebrow">ВАШ РАБОЧИЙ ИНСТРУМЕНТ</div>
      <h2>Вся информация<br /><span>под рукой.</span></h2>
      <p>Задайте вопрос о продуктах, тарифах и регламентах Т2. Маяк найдёт нужные документы и соберёт ответ в одном месте.</p>
      <div className="welcome-features">
        <div><MessageCircleQuestion size={18} /><span>Поиск обычным языком</span></div>
        <div><ShieldCheck size={18} /><span>Ответы с источниками</span></div>
        <div><BriefcaseBusiness size={18} /><span>Карточки услуг для продаж</span></div>
      </div>
      <div className="welcome-foot"><span>Начните с вопроса выше</span><ArrowUpRight size={16} /></div>
    </section>
  )
}
