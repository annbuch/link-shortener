import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getApiError } from '../../api/client'
import * as authApi from '../../api/auth'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Button, Field } from '../../shared/ui/primitives'

export function ResetPasswordPage() {
  const { tr } = useLanguage()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const token = searchParams.get('token') || ''
  const [form, setForm] = useState({ password: '', confirm: '' })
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
      await authApi.resetPassword(token, form.password)
      toast.success('Пароль изменён. Войдите с новым паролем.')
      navigate('/login', { replace: true })
    } catch (requestError) {
      setError(getApiError(requestError, 'Не удалось сбросить пароль'))
    } finally {
      setSubmitting(false)
    }
  }

  if (!token) {
    return (
      <div>
        <h1 className="auth-card-title">{tr('Сброс пароля')}</h1>
        <p className="auth-card-subtitle">{tr('Ссылка не содержит токен сброса.')}</p>
        <div className="auth-switch" style={{ marginTop: 20 }}>
          <Link to="/forgot-password">{tr('Запросить новую ссылку')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div>
      <h1 className="auth-card-title">{tr('Новый пароль')}</h1>
      <p className="auth-card-subtitle">
        {tr('Придумайте новый пароль для входа в аккаунт.')}
      </p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}
        <Field label={tr('Новый пароль')} hint={tr('Минимум 8 символов')}>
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
          {tr('Сохранить пароль')}
        </Button>
      </form>
      <div className="auth-switch">
        <Link to="/login">{tr('Вернуться ко входу')}</Link>
      </div>
    </div>
  )
}
