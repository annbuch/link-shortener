import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react'
import * as groupsApi from '../api/groups'
import { getApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { GroupFormModal } from '../features/groups/GroupFormModal'
import { Modal } from '../shared/ui/Modal'
import {
  Button,
  EmptyState,
  IconButton,
  PageLoader,
} from '../shared/ui/primitives'
import { formatDate, formatNumber, pluralize } from '../utils/format'

export function GroupsPage() {
  const { user } = useAuth()
  const { tr } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    groupsApi
      .list()
      .then(setGroups)
      .catch((error) => toast.error(getApiError(error, tr('Не удалось загрузить группы'))))
      .finally(() => setLoading(false))
  }, [toast, tr])

  useEffect(() => {
    if (isAdmin) {
      navigate('/admin/links', { replace: true })
      return
    }
    load()
  }, [isAdmin, load, navigate])

  if (isAdmin) return null

  const openCreate = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const openEdit = (group) => {
    setEditing(group)
    setEditorOpen(true)
  }

  const handleDelete = async () => {
    if (!pendingDelete) return
    try {
      await groupsApi.remove(pendingDelete.id)
      toast.success(tr('Группа удалена, ссылки остались без группы'))
      setPendingDelete(null)
      load()
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось удалить группу')))
    }
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">{tr('Группы')}</div> */}
          <h1 className="page-title">{tr('Группы ссылок')}</h1>
          <p className="page-description">{tr('Организуйте ссылки по проектам и кампаниям.')}</p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus size={16} />
          {tr('Новая группа')}
        </Button>
      </div>

      {loading ? (
        <PageLoader text={tr('Загружаем группы…')} />
      ) : groups.length ? (
        <div className="group-grid">
          {groups.map((group) => (
            <article className="group-card" key={group.id}>
              <div className="group-card-head">
                <span className="row" style={{ gap: 10 }}>
                  <span
                    className="color-dot"
                    style={{ background: group.color || 'var(--primary)', width: 12, height: 12 }}
                  />
                  <span className="table-primary">{group.name}</span>
                </span>
                <div className="table-actions">
                  <IconButton label={tr('Редактировать')} onClick={() => openEdit(group)}>
                    <Pencil size={15} />
                  </IconButton>
                  <IconButton label={tr('Удалить')} onClick={() => setPendingDelete(group)}>
                    <Trash2 size={15} />
                  </IconButton>
                </div>
              </div>

              <p className="muted small" style={{ minHeight: 36 }}>
                {group.description || tr('Без описания')}
              </p>

              <div className="row-between">
                <div>
                  <div className="table-primary">
                    {formatNumber(group.linksCount)}{' '}
                    {tr(pluralize(group.linksCount, ['ссылка', 'ссылки', 'ссылок']))}
                  </div>
                  <div className="table-secondary">
                    {tr('создана {date}', { date: formatDate(group.createdAt) })}
                  </div>
                </div>
                <Link
                  to={`/app/links?group=${group.id}`}
                  className="btn btn-ghost btn-sm"
                >
                  <ArrowUpRight size={15} />
                  {tr('Ссылки')}
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FolderKanban size={22} />}
          title={tr('Групп пока нет')}
          text={tr('Создайте группу, чтобы упорядочить ссылки по кампаниям.')}
          action={
            <Button variant="primary" onClick={openCreate}>
              <Plus size={16} />
              {tr('Создать группу')}
            </Button>
          }
        />
      )}

      {editorOpen ? (
        <GroupFormModal
          group={editing}
          onClose={() => setEditorOpen(false)}
          onSaved={load}
        />
      ) : null}

      {pendingDelete ? (
        <Modal
          title={tr('Удаление группы')}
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
            {tr('Группа «{name}» будет удалена. Ссылки останутся, но потеряют привязку к группе.', {
              name: pendingDelete.name,
            })}
          </p>
        </Modal>
      ) : null}
    </div>
  )
}
