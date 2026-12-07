import { useState } from 'react'
import { Save } from 'lucide-react'
import * as linksApi from '../../api/links'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Modal } from '../../shared/ui/Modal'
import { Button, Field } from '../../shared/ui/primitives'
import { parseTags } from '../../utils/format'

const EMPTY_FORM = {
  status: 'keep',
  group: 'keep',
  maxClicksMode: 'keep',
  maxClicks: '',
  tags: '',
}

export function BulkEditModal({ ids, groups, onClose, onDone, hideGroup = false }) {
  const { tr } = useLanguage()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const setField = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const handleSubmit = async () => {
    const updates = {}
    if (form.status !== 'keep') updates.isActive = form.status === 'active'
    if (form.group !== 'keep') updates.groupId = form.group === 'none' ? null : Number(form.group)
    if (form.maxClicksMode === 'none') updates.maxClicks = null
    if (form.maxClicksMode === 'set') {
      const value = Number(form.maxClicks)
      if (!Number.isInteger(value) || value <= 0) {
        setError(tr('Укажите положительное число переходов'))
        return
      }
      updates.maxClicks = value
    }
    const tags = parseTags(form.tags)
    if (tags.length) updates.tags = tags
    if (!Object.keys(updates).length) {
      setError(tr('Выберите хотя бы одно изменение'))
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const response = await linksApi.bulkUpdate(ids, updates)
      toast.success(tr('Обновлено ссылок: {count}', { count: response.updatedCount }))
      if (response.failedCount) {
        toast.error(tr('Не обновлено: {count}', { count: response.failedCount }))
      }
      onDone()
    } catch (requestError) {
      setError(getApiError(requestError, tr('Не удалось обновить ссылки')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={tr('Массовое редактирование')}
      subtitle={tr('Выбрано ссылок: {count}', { count: ids.length })}
      size="modal-sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{tr('Отмена')}</Button>
          <Button variant="primary" onClick={handleSubmit} loading={submitting}>
            <Save size={16} />
            {tr('Применить')}
          </Button>
        </>
      }
    >
      <div className="stack">
        <Field label={tr('Статус')}>
          <select className="select" value={form.status} onChange={(event) => setField('status', event.target.value)}>
            <option value="keep">{tr('Не менять')}</option>
            <option value="active">{tr('Включить')}</option>
            <option value="inactive">{tr('Выключить')}</option>
          </select>
        </Field>
        {hideGroup ? null : (
          <Field label={tr('Группа')}>
            <select className="select" value={form.group} onChange={(event) => setField('group', event.target.value)}>
              <option value="keep">{tr('Не менять')}</option>
              <option value="none">{tr('Без группы')}</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>{group.name}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label={tr('Лимит переходов')}>
          <div className="row">
            <select
              className="select"
              value={form.maxClicksMode}
              onChange={(event) => setField('maxClicksMode', event.target.value)}
            >
              <option value="keep">{tr('Не менять')}</option>
              <option value="none">{tr('Без лимита')}</option>
              <option value="set">{tr('Установить')}</option>
            </select>
            {form.maxClicksMode === 'set' ? (
              <input
                className="input"
                type="number"
                min="1"
                value={form.maxClicks}
                onChange={(event) => setField('maxClicks', event.target.value)}
                placeholder="100"
              />
            ) : null}
          </div>
        </Field>
        <Field
          label={tr('Теги')}
          hint={tr('Через запятую. Если пусто — теги не меняются.')}
        >
          <input
            className="input"
            value={form.tags}
            onChange={(event) => setField('tags', event.target.value)}
            placeholder={tr('акция, лендинг')}
          />
        </Field>
        {error ? <div className="form-error">{error}</div> : null}
      </div>
    </Modal>
  )
}
