import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { loginEmployee } from '../api'
import type { AuthUser } from '../types'

interface Props {
  onAuthenticated: (user: AuthUser) => void
}

export default function LoginPage({ onAuthenticated }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!username.trim() || !password || loading) return
    setLoading(true)
    setError(null)
    try {
      const session = await loginEmployee(username.trim(), password)
      if (session.authenticated && session.user) onAuthenticated(session.user)
      else setError('Не удалось создать сессию сотрудника')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось выполнить вход')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-intro">
        <div className="login-brand"><span>t2</span><div><strong>маяк</strong><small>B2B ASSISTANT</small></div></div>
        <div className="login-intro-copy">
          <div className="login-kicker"><ShieldCheck size={16}/> ВНУТРЕННИЙ СЕРВИС Т2</div>
          <h1>Знания компании —<br/><span>в одном диалоге</span></h1>
          <p>Помощник для сотрудников корпоративного бизнеса. Ответы формируются по внутренним регламентам и документам.</p>
        </div>
        <div className="login-security-note"><LockKeyhole size={17}/><span>Доступ предоставляется только авторизованным сотрудникам.</span></div>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="login-card-icon"><LockKeyhole size={22}/></div>
          <div className="eyebrow">ВХОД В РАБОЧЕЕ ПРОСТРАНСТВО</div>
          <h2>Добро пожаловать</h2>
          <p>Используйте данные сотрудника, созданные при запуске Маяка.</p>

          <label className="login-field"><span>Логин</span><div><UserRound size={16}/><input autoFocus autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Логин сотрудника" /></div></label>
          <label className="login-field"><span>Пароль</span><div><LockKeyhole size={16}/><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Пароль" /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}>{showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}</button></div></label>

          {error && <div className="login-error">{error}</div>}
          <button className="login-submit" type="submit" disabled={!username.trim() || !password || loading}>{loading ? <span className="button-spinner"/> : <>Войти в Маяк <ArrowRight size={17}/></>}</button>
          <div className="login-help">Нет данных для входа? Обратитесь к администратору сервиса.</div>
        </form>
      </section>
    </main>
  )
}
