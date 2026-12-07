import { useState } from 'react'
import * as groupsApi from '../../api/groups'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Modal } from '../../shared/ui/Modal'
import { Button, Field } from '../../shared/ui/primitives'
import { GROUP_COLORS } from '../../utils/linkMeta'

export function GroupFormModal({ group, onClose, onSaved }) {
  const { tr } = useLanguage()
  const toast = useToast()
  const [form, setForm] = useState({
    name: group?.name || '',
    description: group?.description || '',
    color: group?.color || GROUP_COLORS[0],
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.name.trim()) {
      setError(tr('Введите название группы'))
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        color: form.color,
      }
      const saved = group
        ? await groupsApi.update(group.id, payload)
        : await groupsApi.create(payload)
      toast.success(tr(group ? 'Группа обновлена' : 'Группа создана'))
      onSaved(saved)
      onClose()
    } catch (requestError) {
      setError(getApiError(requestError, tr('Не удалось сохранить группу')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={tr(group ? 'Редактирование группы' : 'Новая группа')}
      subtitle={tr('Объединяйте ссылки по проектам и кампаниям')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {tr('Отмена')}
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={submitting}>
            {tr(group ? 'Сохранить' : 'Создать группу')}
          </Button>
        </>
      }
    >
      <form className="stack" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}
        <Field label={tr('Название')}>
          <input
            className="input"
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder={tr('Например, Весенняя кампания')}
            maxLength={80}
            required
          />
        </Field>
        <Field label={tr('Описание')}>
          <textarea
            className="textarea"
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            placeholder={tr('Для чего эта группа')}
            rows={3}
            maxLength={500}
          />
        </Field>
        <Field label={tr('Цвет')}>
          <div className="row wrap">
            {GROUP_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className="btn btn-icon"
                aria-label={`${tr('Цвет')} ${color}`}
                aria-pressed={form.color === color}
                onClick={() => update('color', color)}
                style={{
                  background: color,
                  border:
                    form.color === color
                      ? '2px solid var(--text)'
                      : '1px solid var(--border)',
                }}
              />
            ))}
          </div>
        </Field>
      </form>
    </Modal>
  )
}
