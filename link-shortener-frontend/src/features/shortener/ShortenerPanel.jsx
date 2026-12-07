import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, ExternalLink, Link2, QrCode, Sparkles, Trash2 } from 'lucide-react'
import * as linksApi from '../../api/links'
import * as publicApi from '../../api/public'
import { getApiError } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Button, Field, IconButton } from '../../shared/ui/primitives'
import { copyText } from '../../utils/download'
import { useGuestLinks } from '../guest/useGuestLinks'
import { QrModal } from '../links/QrModal'

export function ShortenerPanel() {
  const { isAuthenticated } = useAuth()
  const toast = useToast()
  const guestLinks = useGuestLinks()
  const [form, setForm] = useState({ originalUrl: '', alias: '', title: '', password: '' })
  const [advanced, setAdvanced] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const [qr, setQr] = useState(null)

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.originalUrl.trim()) {
      setError('Вставьте ссылку, которую нужно сократить')
      return
    }
    setSubmitting(true)
    setError('')

    const payload = {
      originalUrl: form.originalUrl.trim(),
      alias: form.alias.trim() || null,
      title: form.title.trim() || null,
    }
    if (form.password) payload.password = form.password

    try {
      if (isAuthenticated) {
        const link = await linksApi.create(payload)
        setResult({ ...link, token: null })
        toast.success('Ссылка создана в вашем аккаунте')
      } else {
        const data = await publicApi.createLink(payload)
        setResult({ ...data.link, token: data.manageToken })
        guestLinks.add({
          token: data.manageToken,
          id: data.link.id,
          shortUrl: data.link.shortUrl,
          shortCode: data.link.shortCode,
          originalUrl: data.link.originalUrl,
          title: data.link.title,
          status: data.link.status,
          clicks: data.link.clicks,
          hasPassword: data.link.hasPassword,
          createdAt: data.link.createdAt,
        })
      }
      setForm({ originalUrl: '', alias: '', title: '', password: '' })
      setAdvanced(false)
    } catch (requestError) {
      setError(getApiError(requestError, 'Не удалось сократить ссылку'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopy = async (value) => {
    const copied = await copyText(value)
    toast[copied ? 'success' : 'error'](copied ? 'Ссылка скопирована' : 'Не удалось скопировать')
  }

  const openQr = async (entry) => {
    try {
      const data = entry.token ? await publicApi.qr(entry.token) : await linksApi.qr(entry.id)
      setQr(data)
    } catch (requestError) {
      toast.error(getApiError(requestError, 'Не удалось получить QR-код'))
    }
  }

  const removeGuest = async (entry) => {
    guestLinks.remove(entry.token)
    try {
      await publicApi.deleteLink(entry.token)
      toast.success('Гостевая ссылка удалена')
    } catch {
      toast.info('Ссылка удалена из этого браузера')
    }
  }

  return (
    <div className="shortener-card">
      <div className="row" style={{ marginBottom: 16 }}>
        <span className="feature-icon" style={{ margin: 0, width: 36, height: 36 }}>
          <Link2 size={18} />
        </span>
        <div>
          <h2 className="section-title">Сократить ссылку</h2>
          <p className="section-subtitle">Без регистрации. С аналитикой после входа.</p>
        </div>
      </div>

      <form className="shortener-form" onSubmit={handleSubmit}>
        <div className="shortener-input-row">
          <input
            className="input"
            type="text"
            value={form.originalUrl}
            onChange={(event) => update('originalUrl', event.target.value)}
            placeholder="https://example.com/very/long/link"
            aria-label="Исходная ссылка"
            required
          />
          <Button type="submit" variant="primary" loading={submitting}>
            <Sparkles size={16} />
            Сократить
          </Button>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => setAdvanced((previous) => !previous)}
        >
          {advanced ? 'Скрыть настройки' : 'Дополнительные настройки'}
        </button>

        {advanced ? (
          <div className="form-grid">
            <Field label="Название">
              <input
                className="input"
                value={form.title}
                onChange={(event) => update('title', event.target.value)}
                placeholder="Например, презентация"
                maxLength={255}
              />
            </Field>
            <Field label="Алиас" hint="Латиница, цифры, - и _, от 2 символов">
              <input
                className="input"
                value={form.alias}
                onChange={(event) => update('alias', event.target.value)}
                placeholder="my-link"
                maxLength={50}
              />
            </Field>
            <Field label="Пароль" hint="Потребуется при переходе">
              <input
                className="input"
                type="password"
                value={form.password}
                onChange={(event) => update('password', event.target.value)}
                placeholder="Необязательно"
                maxLength={72}
              />
            </Field>
          </div>
        ) : null}

        {error ? <div className="form-error">{error}</div> : null}
      </form>

      {result ? (
        <div className="result-card">
          <div className="row-between">
            <span className="small muted">Ваша короткая ссылка</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setResult(null)}
            >
              Создать ещё
            </button>
          </div>
          <a
            className="result-url"
            href={result.shortUrl}
            target="_blank"
            rel="noreferrer"
          >
            {result.shortUrl}
          </a>
          <div className="result-actions">
            <Button variant="secondary" onClick={() => handleCopy(result.shortUrl)}>
              <Copy size={16} />
              Копировать
            </Button>
            <Button variant="outline" onClick={() => openQr(result)}>
              <QrCode size={16} />
              QR-код
            </Button>
            <a
              className="btn btn-ghost"
              href={result.shortUrl}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={16} />
              Открыть
            </a>
            {isAuthenticated && result.id ? (
              <Link className="btn btn-ghost" to={`/app/links/${result.id}`}>
                В кабинете
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {!isAuthenticated && guestLinks.links.length ? (
        <div className="guest-links">
          <div className="row-between">
            <span className="small muted">Сохранённые ссылки этого браузера</span>
          </div>
          {guestLinks.links.map((entry) => (
            <div className="guest-link-row" key={entry.token}>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 6 }}>
                  <a
                    className="table-link mono small"
                    href={entry.shortUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {entry.shortCode}
                  </a>
                  {entry.hasPassword ? <span className="badge badge-neutral">пароль</span> : null}
                </div>
                <div className="muted small truncate" title={entry.originalUrl}>
                  {entry.title || entry.originalUrl}
                </div>
              </div>
              <IconButton label="Копировать" onClick={() => handleCopy(entry.shortUrl)}>
                <Copy size={14} />
              </IconButton>
              <IconButton label="QR-код" onClick={() => openQr(entry)}>
                <QrCode size={14} />
              </IconButton>
              <IconButton label="Удалить" onClick={() => removeGuest(entry)}>
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))}
        </div>
      ) : null}

      <QrModal data={qr} onClose={() => setQr(null)} />
    </div>
  )
}
