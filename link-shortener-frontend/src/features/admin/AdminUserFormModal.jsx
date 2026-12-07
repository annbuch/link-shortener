import { useState } from 'react'
import * as adminApi from '../../api/admin'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { Modal } from '../../shared/ui/Modal'
import { Button, Field } from '../../shared/ui/primitives'

const emptyForm = {
  name: '',
  email: '',
  password: '',
  role: 'user',
  status: 'active',
}

export function AdminUserFormModal({ user, onClose, onSaved }) {
  const { tr } = useLanguage()
  const toast = useToast()
  const [form, setForm] = useState(
    user
      ? {
          name: user.name || '',
          email: user.email || '',
          password: '',
          role: user.role || 'user',
          status: user.status || 'active',
        }
      : emptyForm,
  )
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      if (user) {
        const updated = await adminApi.updateUser(user.id, {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          status: form.status,
        })
        onSaved(updated)
        toast.success(tr('Пользователь обновлён'))
      } else {
        const created = await adminApi.createUser({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          status: form.status,
        })
        onSaved(created)
        toast.success(tr('Пользователь создан'))
      }
      onClose()
    } catch (requestError) {
      setError(getApiError(requestError, tr('Не удалось сохранить пользователя')))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      title={tr(user ? 'Редактирование пользователя' : 'Новый пользователь')}
      subtitle={tr('Управление доступом и статусом аккаунта')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {tr('Отмена')}
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={submitting}>
            {tr(user ? 'Сохранить' : 'Создать')}
          </Button>
        </>
      }
    >
      <form className="stack" onSubmit={handleSubmit}>
        {error ? <div className="form-error">{error}</div> : null}
        <div className="form-grid">
          <Field label={tr('Имя')}>
            <input
              className="input"
              value={form.name}
              onChange={(event) => update('name', event.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
          </Field>
          <Field label={tr('Email')}>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              required
            />
          </Field>
          {!user ? (
            <Field label={tr('Пароль')} hint={tr('Минимум 8 символов')}>
              <input
                className="input"
                type="password"
                value={form.password}
                onChange={(event) => update('password', event.target.value)}
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                required
              />
            </Field>
          ) : null}
          <Field label={tr('Роль')}>
            <select
              className="select"
              value={form.role}
              onChange={(event) => update('role', event.target.value)}
            >
              <option value="user">{tr('Пользователь')}</option>
              <option value="admin">{tr('Администратор')}</option>
            </select>
          </Field>
          <Field label={tr('Статус')}>
            <select
              className="select"
              value={form.status}
              onChange={(event) => update('status', event.target.value)}
            >
              <option value="active">{tr('Активен')}</option>
              <option value="blocked">{tr('Заблокирован')}</option>
            </select>
          </Field>
        </div>
      </form>
    </Modal>
  )
}
