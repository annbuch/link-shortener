import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Download,
  Link2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import * as linksApi from '../api/links'
import * as groupsApi from '../api/groups'
import * as analyticsApi from '../api/analytics'
import * as adminApi from '../api/admin'
import { getApiError } from '../api/client'
import { useDebounce } from '../hooks/useDebounce'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { BulkCreateModal } from '../features/links/BulkCreateModal'
import { BulkEditModal } from '../features/links/BulkEditModal'
import { LinkFormModal } from '../features/links/LinkFormModal'
import { LinkTable } from '../features/links/LinkTable'
import { QrModal } from '../features/links/QrModal'
import { Modal } from '../shared/ui/Modal'
import {
  Badge,
  Button,
  EmptyState,
  Field,
  PageLoader,
  Pagination,
  Tabs,
} from '../shared/ui/primitives'
import { downloadBlob } from '../utils/download'
import { formatDateTime, truncate } from '../utils/format'
import { linkStatusMeta } from '../utils/linkMeta'

const compareByName = (left, right) =>
  String(left.name || left.email || '').localeCompare(
    String(right.name || right.email || ''),
    'ru',
    { sensitivity: 'base' },
  )

export function LinksPage() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const { tr } = useLanguage()
  const toast = useToast()
  const adminMode = user?.role === 'admin'
  const [tab, setTab] = useState('links')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 400)
  const [status, setStatus] = useState('all')
  const [sort, setSort] = useState('newest')
  const [groupId, setGroupId] = useState(searchParams.get('group') || '')
  const [userId, setUserId] = useState('')
  const [adminUsers, setAdminUsers] = useState([])
  const [favorite, setFavorite] = useState(false)
  const [tagsFilter, setTagsFilter] = useState('')
  const [hasPassword, setHasPassword] = useState('')
  const [clicksFrom, setClicksFrom] = useState('')
  const [clicksTo, setClicksTo] = useState('')
  const [createdFrom, setCreatedFrom] = useState('')
  const [createdTo, setCreatedTo] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, page: 1, totalPages: 1 })
  const [trashItems, setTrashItems] = useState([])
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [bulkCreateOpen, setBulkCreateOpen] = useState(false)
  const [bulkEditOpen, setBulkEditOpen] = useState(false)
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [editing, setEditing] = useState(null)
  const [qr, setQr] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [trashConfirm, setTrashConfirm] = useState(false)

  useEffect(() => {
    groupsApi
      .list()
      .then((items) => setGroups([...items].sort(compareByName)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!adminMode) return
    adminApi
      .userOptions()
      .then((items) => setAdminUsers([...items].sort(compareByName)))
      .catch(() => {})
  }, [adminMode])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (tab === 'trash') {
        setTrashItems(await linksApi.trash())
      } else {
        const params = { page, limit: 10, sort }
        if (debouncedSearch) params.search = debouncedSearch
        if (status !== 'all') params.status = status
        if (adminMode && userId) params.userId = userId
        if (groupId) params.groupId = groupId
        if (favorite) params.favorite = 'true'
        if (tagsFilter.trim()) params.tags = tagsFilter.trim()
        if (hasPassword) params.hasPassword = hasPassword
        if (clicksFrom) params.clicksFrom = clicksFrom
        if (clicksTo) params.clicksTo = clicksTo
        if (createdFrom) params.createdFrom = createdFrom
        if (createdTo) params.createdTo = createdTo
        setData(await linksApi.list(params))
      }
    } catch (requestError) {
      setError(getApiError(requestError, tr('Не удалось загрузить ссылки')))
    } finally {
      setLoading(false)
    }
  }, [
    tab,
    page,
    debouncedSearch,
    status,
    sort,
    adminMode,
    userId,
    groupId,
    favorite,
    tagsFilter,
    hasPassword,
    clicksFrom,
    clicksTo,
    createdFrom,
    createdTo,
    tr,
  ])

  useEffect(() => {
    load()
  }, [load])

  const loadTrash = useCallback(async () => {
    try {
      setTrashItems(await linksApi.trash())
    } catch {
      // Trash count is an auxiliary hint and must not break the links page.
    }
  }, [])

  useEffect(() => {
    loadTrash()
  }, [loadTrash])

  const changeFilter = (setter, value) => {
    setter(value)
    setPage(1)
    setSelectedIds([])
  }

  const replaceLink = (updated) =>
    setData((previous) => ({
      ...previous,
      items: previous.items.map((item) => (item.id === updated.id ? updated : item)),
    }))

  const handleToggle = async (link) => {
    try {
      const updated = link.isActive
        ? await linksApi.deactivate(link.id)
        : await linksApi.activate(link.id)
      replaceLink(updated)
      toast.success(tr(updated.isActive ? 'Ссылка включена' : 'Ссылка выключена'))
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось изменить статус')))
    }
  }

  const handleFavorite = async (link) => {
    try {
      replaceLink(await linksApi.favorite(link.id))
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось изменить избранное')))
    }
  }

  const handleQr = async (link) => {
    try {
      setQr(await linksApi.qr(link.id))
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось получить QR-код')))
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    try {
      await linksApi.remove(pendingDelete.id)
      toast.success(tr('Ссылка перемещена в корзину'))
      setPendingDelete(null)
      load()
      loadTrash()
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось удалить ссылку')))
    }
  }

  const handleRestore = async (id) => {
    try {
      await linksApi.restore(id)
      toast.success(tr('Ссылка восстановлена'))
      load()
      loadTrash()
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось восстановить ссылку')))
    }
  }

  const handleEmptyTrash = async () => {
    try {
      await linksApi.emptyTrash()
      toast.success(tr('Корзина очищена'))
      setTrashConfirm(false)
      load()
      loadTrash()
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось очистить корзину')))
    }
  }

  const handleExport = async () => {
    try {
      const blob = await analyticsApi.exportLinks()
      downloadBlob(blob, 'clickme-links.csv')
      toast.success(tr('CSV-файл скачан'))
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось экспортировать ссылки')))
    }
  }

  const openCreate = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const openEdit = (link) => {
    setEditing(link)
    setEditorOpen(true)
  }

  const handleSelect = (id, checked) => {
    setSelectedIds((previous) =>
      checked ? Array.from(new Set([...previous, id])) : previous.filter((item) => item !== id),
    )
  }

  const handleSelectAll = (checked) => {
    setSelectedIds(checked ? data.items.map((link) => link.id) : [])
  }

  const handleDuplicate = async (link) => {
    try {
      await linksApi.duplicate(link.id)
      toast.success(tr('Ссылка продублирована'))
      load()
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось дублировать ссылку')))
    }
  }

  const handleBulkDelete = async () => {
    try {
      const result = await linksApi.bulkRemove(selectedIds)
      toast.success(tr('Перемещено в корзину: {count}', { count: result.deletedCount }))
      if (result.failedCount) {
        toast.error(tr('Не удалено: {count}', { count: result.failedCount }))
      }
      setBulkDeleteConfirm(false)
      setSelectedIds([])
      load()
      loadTrash()
    } catch (requestError) {
      toast.error(getApiError(requestError, tr('Не удалось удалить ссылки')))
    }
  }

  const clearFilters = () => {
    setTagsFilter('')
    setHasPassword('')
    setClicksFrom('')
    setClicksTo('')
    setCreatedFrom('')
    setCreatedTo('')
    setFavorite(false)
    setGroupId('')
    setUserId('')
    setStatus('all')
    setSearch('')
    setPage(1)
    setSelectedIds([])
  }

  const hasExtraFilters = Boolean(
    tagsFilter || hasPassword || clicksFrom || clicksTo || createdFrom || createdTo,
  )

  const tabItems = [
    { value: 'links', label: tr('Ссылки'), count: data.total },
    { value: 'trash', label: tr('Корзина'), count: trashItems.length },
  ]

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">{tr('Ссылки')}</div> */}
          <h1 className="page-title">
            {adminMode ? tr('Все ссылки пользователей') : tr('Управление ссылками')}
          </h1>
          <p className="page-description">
            {adminMode
              ? tr('Просматривайте, редактируйте и удаляйте ссылки любого пользователя.')
              : tr('Создавайте, редактируйте и анализируйте короткие адреса.')}
          </p>
        </div>
        <div className="row wrap">
          <Button variant="outline" onClick={() => setBulkCreateOpen(true)}>
            <Upload size={16} />
            {tr('Импорт CSV')}
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download size={16} />
            {tr('Экспорт CSV')}
          </Button>
          <Button variant="primary" onClick={openCreate}>
            <Plus size={16} />
            {tr('Новая ссылка')}
          </Button>
        </div>
      </div>

      <div className="row-between wrap">
        <Tabs items={tabItems} value={tab} onChange={(value) => changeFilter(setTab, value)} />
        {tab === 'trash' && trashItems.length ? (
          <Button variant="danger" onClick={() => setTrashConfirm(true)}>
            <Trash2 size={16} />
            {tr('Очистить корзину')}
          </Button>
        ) : null}
      </div>

      {tab === 'links' ? (
        <div className="card section-card">
          <div className="row wrap filters-row">
            <div className="row grow" style={{ minWidth: 220 }}>
              <Search size={16} className="muted" />
              <input
                className="input"
                value={search}
                onChange={(event) => changeFilter(setSearch, event.target.value)}
                placeholder={tr('Название, адрес, алиас')}
              />
            </div>
            <select
              className="select"
              style={{ maxWidth: 170 }}
              value={status}
              onChange={(event) => changeFilter(setStatus, event.target.value)}
            >
              <option value="all">{tr('Все статусы')}</option>
              <option value="active">{tr('Активные')}</option>
              <option value="inactive">{tr('Выключенные')}</option>
              <option value="expired">{tr('Истёкшие')}</option>
              <option value="exhausted">{tr('Исчерпанные')}</option>
            </select>
            {adminMode ? (
              <select
                className="select"
                style={{ maxWidth: 220 }}
                value={userId}
                onChange={(event) => changeFilter(setUserId, event.target.value)}
              >
                <option value="">{tr('Все пользователи')}</option>
                <option value="none">{tr('Гостевые ссылки')}</option>
                {adminUsers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name || item.email}
                  </option>
                ))}
              </select>
            ) : null}
            {!adminMode ? (
              <select
                className="select"
                style={{ maxWidth: 190 }}
                value={groupId}
                onChange={(event) => changeFilter(setGroupId, event.target.value)}
              >
                <option value="">{tr('Все группы')}</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            ) : null}
            <select
              className="select"
              style={{ maxWidth: 210 }}
              value={sort}
              onChange={(event) => changeFilter(setSort, event.target.value)}
            >
              <option value="newest">{tr('Сначала новые')}</option>
              <option value="oldest">{tr('Сначала старые')}</option>
              <option value="clicks">{tr('По переходам')}</option>
              <option value="title">{tr('По названию (А–Я)')}</option>
              {/* <option value="lastAccessed">{tr('По последнему переходу')}</option> */}
            </select>
            <Button
              variant={favorite ? 'secondary' : 'outline'}
              onClick={() => changeFilter(setFavorite, !favorite)}
            >
              <Star size={16} fill={favorite ? 'currentColor' : 'none'} />
              {tr('Избранное')}
            </Button>
            <Button
              variant={showFilters || hasExtraFilters ? 'secondary' : 'outline'}
              onClick={() => setShowFilters((value) => !value)}
            >
              <SlidersHorizontal size={16} />
              {tr('Фильтры')}
            </Button>
          </div>
          {showFilters ? (
            <div className="row wrap" style={{ marginTop: 12 }}>
              <Field label={tr('Теги')} hint={tr('Через запятую')}>
                <input
                  className="input"
                  value={tagsFilter}
                  onChange={(event) => changeFilter(setTagsFilter, event.target.value)}
                  placeholder={tr('акция, лендинг')}
                />
              </Field>
              <Field label={tr('Пароль')}>
                <select
                  className="select"
                  value={hasPassword}
                  onChange={(event) => changeFilter(setHasPassword, event.target.value)}
                >
                  <option value="">{tr('Не важно')}</option>
                  <option value="true">{tr('С паролем')}</option>
                  <option value="false">{tr('Без пароля')}</option>
                </select>
              </Field>
              <Field label={tr('Переходы от')}>
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={clicksFrom}
                  onChange={(event) => changeFilter(setClicksFrom, event.target.value)}
                  placeholder="0"
                />
              </Field>
              <Field label={tr('Переходы до')}>
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={clicksTo}
                  onChange={(event) => changeFilter(setClicksTo, event.target.value)}
                  placeholder="1000"
                />
              </Field>
              <Field label={tr('Создана с')}>
                <input
                  className="input"
                  type="date"
                  value={createdFrom}
                  onChange={(event) => changeFilter(setCreatedFrom, event.target.value)}
                />
              </Field>
              <Field label={tr('Создана по')}>
                <input
                  className="input"
                  type="date"
                  value={createdTo}
                  onChange={(event) => changeFilter(setCreatedTo, event.target.value)}
                />
              </Field>
              <Button variant="ghost" onClick={clearFilters}>
                <X size={16} />
                {tr('Сбросить')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'links' && selectedIds.length ? (
        <div className="card section-card row-between wrap">
          <div className="row">
            <Badge tone="info">{tr('Выбрано: {count}', { count: selectedIds.length })}</Badge>
            <Button variant="ghost" onClick={() => setSelectedIds([])}>
              <X size={16} />
              {tr('Снять выбор')}
            </Button>
          </div>
          <div className="row wrap">
            <Button variant="secondary" onClick={() => setBulkEditOpen(true)}>
              <Pencil size={16} />
              {tr('Изменить выбранные')}
            </Button>
            <Button variant="danger" onClick={() => setBulkDeleteConfirm(true)}>
              <Trash2 size={16} />
              {tr('Удалить выбранные')}
            </Button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <PageLoader text={tr('Загружаем ссылки…')} />
      ) : error ? (
        <div className="stack">
          <div className="form-error">{error}</div>
          <Button variant="secondary" onClick={load}>
            {tr('Повторить')}
          </Button>
        </div>
      ) : tab === 'links' ? (
        data.items.length ? (
          <>
            <LinkTable
              links={data.items}
              selectedIds={selectedIds}
              onSelect={handleSelect}
              onSelectAll={handleSelectAll}
              onEdit={openEdit}
              onDelete={setPendingDelete}
              onToggle={handleToggle}
              onFavorite={handleFavorite}
              onQr={handleQr}
              onDuplicate={handleDuplicate}
              showOwner={adminMode}
              detailsBase={adminMode ? '/admin/links' : '/app/links'}
            />
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              onChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            icon={<Link2 size={22} />}
            title={tr('Ссылок пока нет')}
            text={tr('Создайте первую короткую ссылку, чтобы начать собирать аналитику.')}
            action={
              <Button variant="primary" onClick={openCreate}>
                <Plus size={16} />
                {tr('Создать ссылку')}
              </Button>
            }
          />
        )
      ) : trashItems.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{tr('Ссылка')}</th>
                {adminMode ? <th>{tr('Владелец')}</th> : null}
                <th>{tr('Короткий адрес')}</th>
                <th>{tr('Статус')}</th>
                <th>{tr('Удалена')}</th>
                <th aria-label={tr('Действия')} />
              </tr>
            </thead>
            <tbody>
              {trashItems.map((link) => {
                const meta = linkStatusMeta(link.status)
                return (
                  <tr key={link.id}>
                    <td>
                      <div className="table-primary">{link.title || link.alias || link.shortCode}</div>
                      <div className="table-secondary"> {truncate(link.originalUrl, 64)}</div>
                    </td>
                    {adminMode ? (
                      <td>
                        <div className="table-primary">
                          {link.owner?.name || link.owner?.email || tr('Гость')}
                        </div>
                        {link.owner?.name ? (
                          <div className="table-secondary">{link.owner.email}</div>
                        ) : null}
                      </td>
                    ) : null}
                    <td className="mono small">{link.shortCode}</td>
                    <td>
                      <Badge tone={meta.tone}>{tr(meta.label)}</Badge>
                    </td>
                    <td className="small muted">{formatDateTime(link.deletedAt)}</td>
                    <td>
                      <div className="table-actions">
                        <Button variant="secondary" size="sm" onClick={() => handleRestore(link.id)}>
                          <RotateCcw size={14} />
                          {tr('Восстановить')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={<Trash2 size={22} />}
          title={tr('Корзина пуста')}
          text={tr('Удалённые ссылки появляются здесь и хранятся ограниченное время.')}
        />
      )}

      {editorOpen ? (
        <LinkFormModal
          link={editing}
          groups={groups}
          hideGroup={adminMode}
          onClose={() => setEditorOpen(false)}
          onSaved={() => load()}
        />
      ) : null}

      {bulkCreateOpen ? (
        <BulkCreateModal
          groups={groups}
          onClose={() => setBulkCreateOpen(false)}
          onDone={load}
        />
      ) : null}

      {bulkEditOpen ? (
        <BulkEditModal
          ids={selectedIds}
          groups={groups}
          hideGroup={adminMode}
          onClose={() => setBulkEditOpen(false)}
          onDone={() => {
            setBulkEditOpen(false)
            setSelectedIds([])
            load()
          }}
        />
      ) : null}

      {bulkDeleteConfirm ? (
        <Modal
          title={tr('Удаление выбранных ссылок')}
          size="modal-sm"
          onClose={() => setBulkDeleteConfirm(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setBulkDeleteConfirm(false)}>
                {tr('Отмена')}
              </Button>
              <Button variant="danger" onClick={handleBulkDelete}>
                {tr('Удалить')}
              </Button>
            </>
          }
        >
          <p className="muted">
            {tr('Выбранные ссылки ({count}) будут перемещены в корзину. Продолжить?', {
              count: selectedIds.length,
            })}
          </p>
        </Modal>
      ) : null}

      <QrModal data={qr} onClose={() => setQr(null)} />

      {pendingDelete ? (
        <Modal
          title={tr('Удаление ссылки')}
          size="modal-sm"
          onClose={() => setPendingDelete(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setPendingDelete(null)}>
                {tr('Отмена')}
              </Button>
              <Button variant="danger" onClick={confirmDelete}>
                {tr('Удалить')}
              </Button>
            </>
          }
        >
          <p className="muted">
            {tr('Ссылка «{title}» будет перемещена в корзину. Её можно восстановить позже.', {
              title: pendingDelete.title || pendingDelete.shortCode,
            })}
          </p>
        </Modal>
      ) : null}

      {trashConfirm ? (
        <Modal
          title={tr('Очистить корзину')}
          size="modal-sm"
          onClose={() => setTrashConfirm(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setTrashConfirm(false)}>
                {tr('Отмена')}
              </Button>
              <Button variant="danger" onClick={handleEmptyTrash}>
                {tr('Очистить')}
              </Button>
            </>
          }
        >
          <p className="muted">
            {tr('Все ссылки из корзины будут удалены безвозвратно. Продолжить?')}
          </p>
        </Modal>
      ) : null}
    </div>
  )
}
