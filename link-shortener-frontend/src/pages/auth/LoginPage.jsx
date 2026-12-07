import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getApiError } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Button, Field } from '../../shared/ui/primitives'

export function LoginPage() {
  const { login } = useAuth()
  const { tr } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await login({ email: form.email.trim(), password: form.password })
      toast.success('Добро пожаловать в Click.me')
      navigate(location.state?.from || '/app', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError, 'Не удалось войти'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <h1 className="auth-card-title">{tr('Вход')}</h1>
      <p className="auth-card-subtitle">
        {tr('Продолжите работу со своими ссылками и аналитикой.')}
      </p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}
        <Field label="Email">
          <input
            className="input"
            type="email"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            autoComplete="email"
            required
          />
        </Field>
        <Field label={tr('Пароль')}>
          <input
            className="input"
            type="password"
            value={form.password}
            onChange={(event) => update('password', event.target.value)}
            autoComplete="current-password"
            required
          />
        </Field>
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          {tr('Войти')}
        </Button>
      </form>
      <div className="auth-switch">
        {tr('Нет аккаунта?')} <Link to="/register">{tr('Зарегистрироваться')}</Link>
      </div>
      <div className="auth-links" style={{ marginTop: 16 }}>
        <Link to="/forgot-password" className="muted">
          {tr('Забыли пароль?')}
        </Link>
        <Link to="/" className="muted">
          {tr('На главную')}
        </Link>
      </div>
    </div>
  )
}
