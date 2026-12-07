import { useCallback, useEffect, useState } from 'react'
import { useDebounce } from '../../hooks/useDebounce'
import { Lock, Pencil, Plus, Search, Trash2, Unlock, UserRound } from 'lucide-react'
import * as adminApi from '../../api/admin'
import { getApiError } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { AdminUserFormModal } from '../../features/admin/AdminUserFormModal'
import { Modal } from '../../shared/ui/Modal'
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  IconButton,
  PageLoader,
  Pagination,
} from '../../shared/ui/primitives'
import { displayName, formatDate, formatNumber } from '../../utils/format'

export function AdminUsersPage() {
  const { user: currentUser } = useAuth()
  const { tr } = useLanguage()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 400)
  const [role, setRole] = useState('all')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, page: 1, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, limit: 20 }
      if (debouncedSearch) params.search = debouncedSearch
      if (role !== 'all') params.role = role
      if (status !== 'all') params.status = status
      setData(await adminApi.users(params))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось загрузить пользователей')))
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, role, status, toast, tr])

  useEffect(() => {
    load()
  }, [load])

  const changeFilter = (setter, value) => {
    setter(value)
    setPage(1)
  }

  const replaceUser = (updated) =>
    setData((previous) => ({
      ...previous,
      items: previous.items.map((item) => (item.id === updated.id ? updated : item)),
    }))

  const handleToggleBlock = async (user) => {
    try {
      const updated =
        user.status === 'active'
          ? await adminApi.blockUser(user.id)
          : await adminApi.unblockUser(user.id)
      replaceUser(updated)
      toast.success(tr(
        updated.status === 'blocked' ? 'Пользователь заблокирован' : 'Пользователь разблокирован',
      ))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось изменить статус')))
    }
  }

  const handleDelete = async () => {
    if (!pendingDelete) return
    try {
      await adminApi.deleteUser(pendingDelete.id)
      toast.success(tr('Пользователь удалён'))
      setPendingDelete(null)
      load()
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось удалить пользователя')))
    }
  }

  const openCreate = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const openEdit = (user) => {
    setEditing(user)
    setEditorOpen(true)
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">Администрирование</div> */}
          <h1 className="page-title">{tr('Пользователи')}</h1>
          <p className="page-description">{tr('Роли, блокировки и активность аккаунтов.')}</p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus size={16} />
          {tr('Новый пользователь')}
        </Button>
      </div>

      <div className="card section-card">
        <div className="row wrap">
          <div className="row grow" style={{ minWidth: 220 }}>
            <Search size={16} className="muted" />
            <input
              className="input"
              value={search}
              onChange={(event) => changeFilter(setSearch, event.target.value)}
              placeholder={tr('Поиск по имени или email')}
            />
          </div>
          <select
            className="select"
            style={{ maxWidth: 180 }}
            value={role}
            onChange={(event) => changeFilter(setRole, event.target.value)}
          >
            <option value="all">{tr('Все роли')}</option>
            <option value="user">{tr('Пользователи')}</option>
            <option value="admin">{tr('Администраторы')}</option>
          </select>
          <select
            className="select"
            style={{ maxWidth: 180 }}
            value={status}
            onChange={(event) => changeFilter(setStatus, event.target.value)}
          >
            <option value="all">{tr('Все статусы')}</option>
            <option value="active">{tr('Активные')}</option>
            <option value="blocked">{tr('Заблокированные')}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <PageLoader text={tr('Загружаем пользователей…')} />
      ) : data.items.length ? (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{tr('Пользователь')}</th>
                  <th>{tr('Роль')}</th>
                  <th>{tr('Статус')}</th>
                  <th>{tr('Ссылки')}</th>
                  <th>{tr('Переходы')}</th>
                  <th>{tr('Создан')}</th>
                  <th aria-label={tr('Действия')} />
                </tr>
              </thead>
              <tbody>
                {data.items.map((user) => {
                  const isSelf = user.id === currentUser?.id
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <Avatar name={displayName(user)} src={user.avatarUrl} size={34} />
                          <div>
                            <div className="table-primary">
                              {displayName(user)}{' '}
                              {isSelf ? <Badge tone="info">{tr('Вы')}</Badge> : null}
                            </div>
                            <div className="table-secondary">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge tone={user.role === 'admin' ? 'primary' : 'neutral'}>
                          {user.role === 'admin' ? tr('Админ') : tr('Пользователь')}
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={user.status === 'active' ? 'success' : 'danger'}>
                          {user.status === 'active' ? tr('Активен') : tr('Заблокирован')}
                        </Badge>
                      </td>
                      <td>{formatNumber(user.stats?.links)}</td>
                      <td>{formatNumber(user.stats?.totalClicks)}</td>
                      <td className="small muted">{formatDate(user.createdAt)}</td>
                      <td>
                        <div className="table-actions">
                          <IconButton label={tr('Редактировать')} onClick={() => openEdit(user)}>
                            <Pencil size={15} />
                          </IconButton>
                          <IconButton
                            label={tr(user.status === 'active' ? 'Заблокировать' : 'Разблокировать')}
                            onClick={() => handleToggleBlock(user)}
                            disabled={isSelf}
                          >
                            {user.status === 'active' ? <Lock size={15} /> : <Unlock size={15} />}
                          </IconButton>
                          <IconButton
                            label={tr('Удалить')}
                            onClick={() => setPendingDelete(user)}
                            disabled={isSelf}
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            onChange={setPage}
          />
        </>
      ) : (
        <EmptyState
          icon={<UserRound size={22} />}
          title={tr('Пользователи не найдены')}
          text={tr('Измените фильтры или создайте нового пользователя.')}
          action={
            <Button variant="primary" onClick={openCreate}>
              <Plus size={16} />
              {tr('Новый пользователь')}
            </Button>
          }
        />
      )}

      {editorOpen ? (
        <AdminUserFormModal
          user={editing}
          onClose={() => setEditorOpen(false)}
          onSaved={load}
        />
      ) : null}

      {pendingDelete ? (
        <Modal
          title={tr('Удаление пользователя')}
          size="modal-sm"
          onClose={() => setPendingDelete(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setPendingDelete(null)}>
                {tr('Отмена')}
              </Button>
              <Button variant="danger" onClick={handleDelete}>
                {tr('Удалить')}
              </Button>
            </>
          }
        >
          <p className="muted">
            {tr('Аккаунт «{name}» будет удалён вместе со ссылками и обращениями. Это действие необратимо.', {
              name: displayName(pendingDelete),
            })}
          </p>
        </Modal>
      ) : null}
    </div>
  )
}
