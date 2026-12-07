import { useEffect, useState } from 'react'
import * as linksApi from '../../api/links'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Modal } from '../../shared/ui/Modal'
import { Button, Field } from '../../shared/ui/primitives'
import { formatDateTimeInput, parseTags } from '../../utils/format'

const EMPTY_FORM = {
  originalUrl: '',
  title: '',
  alias: '',
  groupId: '',
  password: '',
  clearPassword: false,
  expiresAt: '',
  maxClicks: '',
  tags: '',
}

export function LinkFormModal({ link, groups, onClose, onSaved, hideGroup = false }) {
  const { tr } = useLanguage()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [aliasState, setAliasState] = useState({ status: 'idle', message: '' })

  useEffect(() => {
    if (!link) {
      setForm(EMPTY_FORM)
      setAliasState({ status: 'idle', message: '' })
      setError('')
      return
    }
    setForm({
      originalUrl: link.originalUrl || '',
      title: link.title || '',
      alias: link.alias || '',
      groupId: link.groupId ? String(link.groupId) : '',
      password: '',
      clearPassword: false,
      expiresAt: link.expiresAt ? formatDateTimeInput(link.expiresAt) : '',
      maxClicks: link.maxClicks ? String(link.maxClicks) : '',
      tags: (link.tags || []).join(', '),
    })
    setAliasState({ status: 'idle', message: '' })
    setError('')
  }, [link])

  const update = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }))
    if (key === 'alias') setAliasState({ status: 'idle', message: '' })
  }

  const checkAlias = async () => {
    const alias = form.alias.trim()
    if (!alias || alias === (link?.alias || '')) {
      setAliasState({ status: 'idle', message: '' })
      return
    }
    try {
      const result = await linksApi.checkAlias(alias)
      setAliasState({
        status: result.available ? 'available' : 'taken',
        message: tr(result.available ? 'Алиас свободен' : 'Алиас уже занят'),
      })
    } catch {
      setAliasState({ status: 'idle', message: '' })
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.originalUrl.trim()) {
      setError(tr('Укажите исходную ссылку'))
      return
    }
    setSubmitting(true)
    setError('')

    const payload = {
      originalUrl: form.originalUrl.trim(),
      title: form.title.trim() || null,
      alias: form.alias.trim() || null,
      groupId: form.groupId ? Number(form.groupId) : null,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      maxClicks: form.maxClicks ? Number(form.maxClicks) : null,
      tags: parseTags(form.tags),
    }

    if (form.password) payload.password = form.password
    if (link && form.clearPassword) payload.clearPassword = true

    try {
      const saved = link
        ? await linksApi.update(link.id, payload)
        : await linksApi.create(payload)
      toast.success(tr(link ? 'Ссылка обновлена' : 'Ссылка создана'))
      onSaved(saved)
      onClose()
    } catch (requestError) {
      setError(getApiError(requestError, tr('Не удалось сохранить ссылку')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={tr(link ? 'Редактирование ссылки' : 'Новая ссылка')}
      subtitle={tr('Настройте адрес, доступ и ограничения')}
      size="modal-lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {tr('Отмена')}
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={submitting}>
            {tr(link ? 'Сохранить' : 'Создать ссылку')}
          </Button>
        </>
      }
    >
      <form className="stack" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}

        <Field label={tr('Исходная ссылка')}>
          <input
            className="input"
            type="text"
            value={form.originalUrl}
            onChange={(event) => update('originalUrl', event.target.value)}
            placeholder="https://example.com/very/long/url"
            required
          />
        </Field>

        <div className="form-grid">
          <Field label={tr('Название')}>
            <input
              className="input"
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
              placeholder={tr('Например, лендинг кампании')}
              maxLength={255}
            />
          </Field>

          <Field
            label={tr('Алиас')}
            hint={
              aliasState.message
              || tr('Латиница, цифры, дефис и подчёркивание, от 2 символов')
            }
            error={aliasState.status === 'taken' ? tr('Занят') : ''}
          >
            <input
              className="input"
              value={form.alias}
              onChange={(event) => update('alias', event.target.value)}
              onBlur={checkAlias}
              placeholder="my-link"
              maxLength={50}
            />
          </Field>

          {hideGroup ? null : (
            <Field label={tr('Группа')}>
              <select
                className="select"
                value={form.groupId}
                onChange={(event) => update('groupId', event.target.value)}
              >
                <option value="">{tr('Без группы')}</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <Field label={tr('Метки')} hint={tr('Через запятую, до 10 меток')}>
            <input
              className="input"
              value={form.tags}
              onChange={(event) => update('tags', event.target.value)}
              placeholder="marketing, promo"
            />
          </Field>

          <Field label={tr('Действует до')}>
            <input
              className="input"
              type="datetime-local"
              value={form.expiresAt}
              onChange={(event) => update('expiresAt', event.target.value)}
            />
          </Field>

          <Field label={tr('Лимит переходов')}>
            <input
              className="input"
              type="number"
              min="1"
              value={form.maxClicks}
              onChange={(event) => update('maxClicks', event.target.value)}
              placeholder={tr('Без ограничений')}
            />
          </Field>

          <Field
            label={tr(link?.hasPassword ? 'Новый пароль' : 'Пароль')}
            hint={tr('Оставьте пустым, чтобы не менять')}
          >
            <input
              className="input"
              type="password"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              placeholder={tr('Защита перехода')}
              maxLength={72}
            />
          </Field>

          {link?.hasPassword ? (
            <label className="checkbox" style={{ alignSelf: 'end', paddingBottom: 11 }}>
              <input
                type="checkbox"
                checked={form.clearPassword}
                onChange={(event) => update('clearPassword', event.target.checked)}
              />
              {tr('Удалить пароль')}
            </label>
          ) : null}
        </div>
      </form>
    </Modal>
  )
}
