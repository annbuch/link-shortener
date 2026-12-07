import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getApiError } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Button, Field } from '../../shared/ui/primitives'

export function RegisterPage() {
  const { register } = useAuth()
  const { tr } = useLanguage()
  const navigate = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (form.password.length < 8) {
      setError('Пароль должен содержать минимум 8 символов')
      return
    }
    if (form.password !== form.confirm) {
      setError('Пароли не совпадают')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      })
      toast.success('Аккаунт создан')
      navigate('/app', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError, 'Не удалось создать аккаунт'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <h1 className="auth-card-title">{tr('Регистрация')}</h1>
      <p className="auth-card-subtitle">
        {tr('Создайте аккаунт, чтобы видеть аналитику и управлять ссылками.')}
      </p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}
        <Field label={tr('Имя')}>
          <input
            className="input"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder={tr('Как к вам обращаться')}
            maxLength={80}
            required
          />
        </Field>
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
        <Field label={tr('Пароль')} hint={tr('Минимум 8 символов')}>
          <input
            className="input"
            type="password"
            value={form.password}
            onChange={(event) => update('password', event.target.value)}
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
        </Field>
        <Field label={tr('Повторите пароль')}>
          <input
            className="input"
            type="password"
            value={form.confirm}
            onChange={(event) => update('confirm', event.target.value)}
            autoComplete="new-password"
            required
          />
        </Field>
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          {tr('Создать аккаунт')}
        </Button>
      </form>
      <div className="auth-switch">
        {tr('Уже есть аккаунт?')} <Link to="/login">{tr('Войти')}</Link>
      </div>
    </div>
  )
}
