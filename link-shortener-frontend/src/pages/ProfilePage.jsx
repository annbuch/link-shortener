import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, Pencil, Save, Settings, Trash2, UserRound, X } from 'lucide-react'
import * as usersApi from '../api/users'
import { getApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { Modal } from '../shared/ui/Modal'
import {
  Avatar,
  Button,
  Field,
  PageLoader,
} from '../shared/ui/primitives'
import { KpiCard } from '../features/analytics/Charts'
import { formatNumber } from '../utils/format'

const FALLBACK_TIMEZONES = [
  'UTC',
  'Europe/Minsk',
  'Europe/Moscow',
  'Europe/Warsaw',
  'Europe/Berlin',
  'Europe/London',
  'Asia/Almaty',
  'Asia/Tbilisi',
  'Asia/Istanbul',
  'America/New_York',
]

const TIMEZONE_OPTIONS = (() => {
  let zones = FALLBACK_TIMEZONES
  try {
    if (typeof Intl.supportedValuesOf === 'function') {
      zones = Intl.supportedValuesOf('timeZone')
    }
  } catch {
    zones = FALLBACK_TIMEZONES
  }
  return Array.from(new Set(['UTC', ...zones])).sort((a, b) => a.localeCompare(b))
})()

const resizeAvatar = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onerror = () => reject(reader.error)
  reader.onload = () => {
    const image = new Image()
    image.onerror = () => reject(new Error('invalid_image'))
    image.onload = () => {
      const size = 256
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('canvas_unavailable'))
        return
      }
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, size, size)
      const scale = Math.max(size / image.width, size / image.height)
      const width = image.width * scale
      const height = image.height * scale
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    image.src = String(reader.result)
  }
  reader.readAsDataURL(file)
})

export function ProfilePage() {
  const { user, patchUser, logout } = useAuth()
  const { setLanguage, tr } = useLanguage()
  const navigate = useNavigate()
  const toast = useToast()
  const [profile, setProfile] = useState(user)
  const [loading, setLoading] = useState(true)
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    avatarUrl: user?.avatarUrl || '',
  })
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirm: '',
  })
  const [settings, setSettings] = useState({
    language: 'ru',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    notifications: true,
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const avatarInputRef = useRef(null)
  const [savingPassword, setSavingPassword] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([usersApi.getProfile(), usersApi.getSettings()])
      .then(([profileData, settingsData]) => {
        if (!active) return
        setProfile(profileData)
        setProfileForm({
          name: profileData.name || '',
          email: profileData.email || '',
          avatarUrl: profileData.avatarUrl || '',
        })
        setSettings({
          language: settingsData?.language || 'ru',
          timezone: settingsData?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || '',
          notifications: settingsData?.notifications !== false,
        })
      })
      .catch((error) => {
        if (active) toast.error(getApiError(error, tr('Не удалось загрузить профиль')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [toast, tr])

  const updateProfileField = (key, value) =>
    setProfileForm((previous) => ({ ...previous, [key]: value }))
  const updatePasswordField = (key, value) =>
    setPasswordForm((previous) => ({ ...previous, [key]: value }))
  const updateSettings = (key, value) =>
    setSettings((previous) => ({ ...previous, [key]: value }))

  const handleAvatarFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error(tr('Выберите файл изображения'))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(tr('Аватар должен быть не больше 5 МБ'))
      return
    }
    setAvatarBusy(true)
    try {
      updateProfileField('avatarUrl', await resizeAvatar(file))
    } catch {
      toast.error(tr('Не удалось обработать изображение'))
    } finally {
      setAvatarBusy(false)
    }
  }

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setSavingProfile(true)
    try {
      const updated = await usersApi.updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim(),
        avatarUrl: profileForm.avatarUrl.trim() || null,
      })
      setProfile(updated)
      patchUser(updated)
      toast.success(tr('Профиль обновлён'))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось обновить профиль')))
    } finally {
      setSavingProfile(false)
    }
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    if (passwordForm.newPassword.length < 8) {
      toast.error(tr('Новый пароль должен содержать минимум 8 символов'))
      return
    }
    if (passwordForm.newPassword !== passwordForm.confirm) {
      toast.error(tr('Пароли не совпадают'))
      return
    }
    setSavingPassword(true)
    try {
      await usersApi.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      })
      toast.success(tr('Пароль изменён. Войдите снова.'))
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось изменить пароль')))
    } finally {
      setSavingPassword(false)
    }
  }

  const handleSettingsSubmit = async (event) => {
    event.preventDefault()
    setSavingSettings(true)
    try {
      const updated = await usersApi.updateSettings({
        language: settings.language,
        timezone: settings.timezone.trim() || 'UTC',
        notifications: settings.notifications,
      })
      const savedSettings = updated?.settings || updated || {}
      setSettings((previous) => ({ ...previous, ...savedSettings }))
      patchUser(updated)
      toast.success(tr('Настройки сохранены'))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось сохранить настройки')))
    } finally {
      setSavingSettings(false)
    }
  }

  const handleDeleteAccount = async () => {
    setDeleting(true)
    try {
      await usersApi.deleteAccount(deletePassword)
      toast.success(tr('Аккаунт удалён'))
      await logout()
      navigate('/', { replace: true })
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось удалить аккаунт')))
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return <PageLoader text={tr('Загружаем профиль…')} />
  }

  const stats = profile?.stats || {}
  const timezoneOptions = settings.timezone && !TIMEZONE_OPTIONS.includes(settings.timezone)
    ? [settings.timezone, ...TIMEZONE_OPTIONS]
    : TIMEZONE_OPTIONS

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">{tr('Профиль')}</div> */}
          <h1 className="page-title">{tr('Аккаунт и настройки')}</h1>
          <p className="page-description">
            {tr('Управляйте личными данными, паролем и уведомлениями.')}
          </p>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label={tr('Ссылок')} value={formatNumber(stats.links)} />
        <KpiCard label={tr('Переходов')} value={formatNumber(stats.totalClicks)} />
        <KpiCard label={tr('Групп')} value={formatNumber(stats.groups)} />
        <KpiCard label={tr('Обращений')} value={formatNumber(stats.tickets)} />
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Личные данные')}</h2>
              <p className="section-subtitle">{tr('Имя, email и аватар')}</p>
            </div>
            <div className="avatar-edit">
              <Avatar name={profileForm.name} src={profileForm.avatarUrl} size={72} />
              <button
                type="button"
                className="avatar-edit-btn"
                onClick={() => avatarInputRef.current?.click()}
                disabled={avatarBusy}
                aria-label={tr('Изменить фото')}
                title={tr('Изменить фото')}
              >
                <Pencil size={14} />
              </button>
              {profileForm.avatarUrl ? (
                <button
                  type="button"
                  className="avatar-remove-btn"
                  onClick={() => updateProfileField('avatarUrl', '')}
                  aria-label={tr('Удалить фото')}
                  title={tr('Удалить фото')}
                >
                  <X size={13} />
                </button>
              ) : null}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleAvatarFile}
              />
            </div>
          </div>
          <form className="stack" onSubmit={handleProfileSubmit}>
            <Field label={tr('Имя')}>
              <input
                className="input"
                value={profileForm.name}
                onChange={(event) => updateProfileField('name', event.target.value)}
                minLength={2}
                maxLength={80}
                required
              />
            </Field>
            <Field label="Email">
              <input
                className="input"
                type="email"
                value={profileForm.email}
                onChange={(event) => updateProfileField('email', event.target.value)}
                required
              />
            </Field>
            <p className="muted small">{tr('Нажмите на фото, чтобы загрузить новый аватар (до 5 МБ).')}</p>
            <div className="row">
              <Button type="submit" variant="primary" loading={savingProfile}>
                <Save size={16} />
                {tr('Сохранить профиль')}
              </Button>
            </div>
          </form>
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Смена пароля')}</h2>
              <p className="section-subtitle">{tr('После смены потребуется войти заново')}</p>
            </div>
            <KeyRound size={20} className="muted" />
          </div>
          <form className="stack" onSubmit={handlePasswordSubmit}>
            <Field label={tr('Текущий пароль')}>
              <input
                className="input"
                type="password"
                value={passwordForm.currentPassword}
                onChange={(event) => updatePasswordField('currentPassword', event.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>
            <Field label={tr('Новый пароль')} hint={tr('Минимум 8 символов')}>
              <input
                className="input"
                type="password"
                value={passwordForm.newPassword}
                onChange={(event) => updatePasswordField('newPassword', event.target.value)}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
              />
            </Field>
            <Field label={tr('Повторите новый пароль')}>
              <input
                className="input"
                type="password"
                value={passwordForm.confirm}
                onChange={(event) => updatePasswordField('confirm', event.target.value)}
                autoComplete="new-password"
                required
              />
            </Field>
            <div className="row">
              <Button type="submit" variant="secondary" loading={savingPassword}>
                {tr('Изменить пароль')}
              </Button>
            </div>
          </form>
        </section>
      </div>

      <section className="card section-card">
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('Настройки')}</h2>
            <p className="section-subtitle">{tr('Язык, часовой пояс и уведомления')}</p>
          </div>
          <Settings size={20} className="muted" />
        </div>
        <form className="stack" onSubmit={handleSettingsSubmit}>
          <div className="form-grid">
            <Field label={tr('Язык')}>
              <select
                className="select"
                value={settings.language}
                onChange={(event) => {
                  updateSettings('language', event.target.value)
                  setLanguage(event.target.value)
                }}
              >
                <option value="ru">{tr('Русский')}</option>
                <option value="en">English</option>
              </select>
            </Field>
            <Field label={tr('Часовой пояс')} hint={tr('Выберите из списка')}>
              <select
                className="select"
                value={settings.timezone}
                onChange={(event) => updateSettings('timezone', event.target.value)}
              >
                {timezoneOptions.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </Field>
            <label className="checkbox" style={{ alignSelf: 'end', paddingBottom: 11 }}>
              <input
                type="checkbox"
                checked={settings.notifications}
                onChange={(event) => updateSettings('notifications', event.target.checked)}
              />
              {tr('Получать уведомления')}
            </label>
          </div>
          <div className="row">
            <Button type="submit" variant="primary" loading={savingSettings}>
              {tr('Сохранить настройки')}
            </Button>
          </div>
        </form>
      </section>

      <section className="card section-card" style={{ borderColor: 'rgba(251,113,133,0.35)' }}>
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('Удаление аккаунта')}</h2>
            <p className="section-subtitle">
              {tr('Все ссылки, группы и обращения будут удалены безвозвратно')}
            </p>
          </div>
          <UserRound size={20} className="muted" />
        </div>
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>
          <Trash2 size={16} />
          {tr('Удалить аккаунт')}
        </Button>
      </section>

      {deleteOpen ? (
        <Modal
          title={tr('Удалить аккаунт?')}
          size="modal-sm"
          onClose={() => setDeleteOpen(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                {tr('Отмена')}
              </Button>
              <Button
                variant="danger"
                onClick={handleDeleteAccount}
                loading={deleting}
                disabled={!deletePassword}
              >
                {tr('Удалить навсегда')}
              </Button>
            </>
          }
        >
          <div className="stack">
            <p className="muted">
              {tr('Действие необратимо. Введите пароль, чтобы подтвердить удаление аккаунта.')}
            </p>
            <Field label={tr('Пароль')}>
              <input
                className="input"
                type="password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                autoComplete="current-password"
              />
            </Field>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
