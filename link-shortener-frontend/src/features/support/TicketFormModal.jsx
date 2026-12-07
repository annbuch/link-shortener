import { useState } from 'react'
import * as supportApi from '../../api/support'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Modal } from '../../shared/ui/Modal'
import { Button, Field } from '../../shared/ui/primitives'

export function TicketFormModal({ onClose, onCreated }) {
  const { tr } = useLanguage()
  const toast = useToast()
  const [form, setForm] = useState({ subject: '', priority: 'normal', message: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const ticket = await supportApi.create({
        subject: form.subject.trim(),
        priority: form.priority,
        message: form.message.trim(),
      })
      toast.success(tr('Обращение создано'))
      onCreated(ticket)
      onClose()
    } catch (requestError) {
      setError(getApiError(requestError, tr('Не удалось создать обращение')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={tr('Новое обращение')}
      subtitle={tr('Опишите проблему, и поддержка ответит в чате')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {tr('Отмена')}
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={submitting}>
            {tr('Отправить')}
          </Button>
        </>
      }
    >
      <form className="stack" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}
        <Field label={tr('Тема')}>
          <input
            className="input"
            value={form.subject}
            onChange={(event) => update('subject', event.target.value)}
            placeholder={tr('Коротко о проблеме')}
            minLength={3}
            maxLength={255}
            required
          />
        </Field>
        <Field label={tr('Приоритет')}>
          <select
            className="select"
            value={form.priority}
            onChange={(event) => update('priority', event.target.value)}
          >
            <option value="low">{tr('Низкий')}</option>
            <option value="normal">{tr('Обычный')}</option>
            <option value="high">{tr('Высокий')}</option>
          </select>
        </Field>
        <Field label={tr('Сообщение')}>
          <textarea
            className="textarea"
            value={form.message}
            onChange={(event) => update('message', event.target.value)}
            placeholder={tr('Что случилось и чем помочь?')}
            rows={5}
            maxLength={5000}
            required
          />
        </Field>
      </form>
    </Modal>
  )
}
