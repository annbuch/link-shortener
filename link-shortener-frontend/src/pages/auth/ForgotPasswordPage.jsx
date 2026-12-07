import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiError } from '../../api/client'
import * as authApi from '../../api/auth'
import { useLanguage } from '../../context/LanguageContext'
import { Button, Field } from '../../shared/ui/primitives'

export function ForgotPasswordPage() {
  const { tr } = useLanguage()
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [resetLink, setResetLink] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setMessage('')
    setResetLink('')
    try {
      const data = await authApi.forgotPassword(email.trim())
      setMessage(data.message || 'Проверьте почту.')
      if (data.resetLink) setResetLink(data.resetLink)
    } catch (requestError) {
      setError(getApiError(requestError, 'Не удалось отправить запрос'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <h1 className="auth-card-title">{tr('Восстановление пароля')}</h1>
      <p className="auth-card-subtitle">
        {tr('Укажите email, и мы отправим ссылку для сброса пароля.')}
      </p>
      <form className="auth-form" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}
        {message ? <div className="result-card">{message}</div> : null}
        {resetLink ? (
          <div className="form-error" style={{ borderColor: 'var(--border-strong)', background: 'var(--surface-2)', color: 'var(--text-muted)' }}>
            <div className="small">{tr('Ссылка для разработки:')}</div>
            <Link to={resetLink} className="table-link small" style={{ wordBreak: 'break-all' }}>
              {resetLink}
            </Link>
          </div>
        ) : null}
        <Field label="Email">
          <input
            className="input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
        </Field>
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          {tr('Отправить инструкции')}
        </Button>
      </form>
      <div className="auth-switch">
        <Link to="/login">{tr('Вернуться ко входу')}</Link>
      </div>
    </div>
  )
}
