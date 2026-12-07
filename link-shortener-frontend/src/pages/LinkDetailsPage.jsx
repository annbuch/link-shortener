import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bot,
  Copy,
  Download,
  ExternalLink,
  GitCompare,
  History,
  Pencil,
  QrCode,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import * as linksApi from '../api/links'
import * as groupsApi from '../api/groups'
import * as analyticsApi from '../api/analytics'
import { getApiError } from '../api/client'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { LinkFormModal } from '../features/links/LinkFormModal'
import { QrModal } from '../features/links/QrModal'
import { Breakdown, DailyChart, KpiCard } from '../features/analytics/Charts'
import { Modal } from '../shared/ui/Modal'
import {
  Badge,
  Button,
  EmptyState,
  PageLoader,
} from '../shared/ui/primitives'
import { copyText, downloadBlob } from '../utils/download'
import {
  formatDate,
  formatDateTime,
  formatNumber,
  formatRelative,
  take,
} from '../utils/format'
import { linkStatusMeta, PERIODS } from '../utils/linkMeta'

const DEVICE_LABELS = {
  desktop: 'Компьютер',
  mobile: 'Смартфон',
  tablet: 'Планшет',
  bot: 'Бот',
}

const deviceLabel = (value, tr = (text) => text) => {
  if (!value) return tr('Не определено')
  return tr(DEVICE_LABELS[value] || value)
}

const referrerLabel = (value, tr = (text) => text) => {
  if (!value || value === 'direct') return tr('Прямой')
  try {
    return new URL(value).hostname.replace(/^www\./, '')
  } catch {
    return value
  }
}

const InfoRow = ({ label, children }) => (
  <div className="detail-row">
    <span className="muted small">{label}</span>
    <span className="detail-value small">{children}</span>
  </div>
)

const HISTORY_ACTIONS = {
  created: 'Создание',
  updated: 'Изменение',
  deleted: 'Удаление',
  restored: 'Восстановление',
  activated: 'Включение',
  deactivated: 'Выключение',
  favorited: 'В избранное',
  unfavorited: 'Из избранного',
  duplicated: 'Дублирование',
}

const historySummary = (item, tr = (text) => text) => {
  if (item.action === 'duplicated' && item.changes?.sourceLinkId) {
    return tr('Копия ссылки #{id}', { id: item.changes.sourceLinkId })
  }
  const before = item.changes?.before
  const after = item.changes?.after
  if (!before || !after) return ''
  const keys = ['title', 'originalUrl', 'alias', 'groupId', 'expiresAt', 'maxClicks', 'tags', 'isActive', 'hasPassword']
  const changed = keys.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
  return changed.length ? tr('Поля: {fields}', { fields: changed.join(', ') }) : ''
}

const comparisonHint = (summary, comparison, key, tr = (text) => text) => {
  if (!comparison) return undefined
  const current = Number(summary[key]) || 0
  const previous = Number(comparison.totals?.[key]) || 0
  if (!previous) return current ? tr('было 0, сейчас {current}', { current: formatNumber(current) }) : tr('было 0')
  const percent = Math.round(((current - previous) / previous) * 100)
  return tr('{percent}% к прошлому периоду (было {previous})', {
    percent: `${percent >= 0 ? '+' : ''}${percent}`,
    previous: formatNumber(previous),
  })
}

export function LinkDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const backPath = location.pathname.startsWith('/admin') ? '/admin/links' : '/app/links'
  const { tr } = useLanguage()
  const toast = useToast()
  const [analytics, setAnalytics] = useState(null)
  const [groups, setGroups] = useState([])
  const [history, setHistory] = useState([])
  const [period, setPeriod] = useState('30d')
  const [compare, setCompare] = useState(false)
  const [excludeBots, setExcludeBots] = useState(true)
  const [onlySuspicious, setOnlySuspicious] = useState(false)
  const [loading, setLoading] = useState(true)
  const [editorOpen, setEditorOpen] = useState(false)
  const [qr, setQr] = useState(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      analyticsApi.link(id, {
        period,
        ...(compare ? { compare: 'previous' } : {}),
        ...(excludeBots ? { excludeBots: 'true' } : {}),
        ...(onlySuspicious ? { onlySuspicious: 'true' } : {}),
      }),
      groupsApi.list(),
      linksApi.history(id).catch(() => []),
    ])
      .then(([analyticsData, groupsData, historyData]) => {
        if (!active) return
        setAnalytics(analyticsData)
        setGroups(groupsData)
        setHistory(historyData)
      })
      .catch((error) => {
        if (active) toast.error(getApiError(error, tr('Не удалось загрузить ссылку')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, period, compare, excludeBots, onlySuspicious, reloadKey, toast, tr])

  const link = analytics?.link
  const summary = analytics?.summary || {}
  const comparisonPeriod = analytics?.comparison?.period
  const comparisonRange = comparisonPeriod?.from && comparisonPeriod?.to
    ? `${formatDate(comparisonPeriod.from)} — ${formatDate(comparisonPeriod.to)}`
    : ''

  const handleCopy = async () => {
    const copied = await copyText(link.shortUrl)
    toast[copied ? 'success' : 'error'](tr(copied ? 'Ссылка скопирована' : 'Не удалось скопировать'))
  }

  const handleQr = async () => {
    try {
      setQr(await linksApi.qr(link.id))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось получить QR-код')))
    }
  }

  const handleExport = async () => {
    try {
      const blob = await analyticsApi.exportLink(link.id, {
        period,
        ...(excludeBots ? { excludeBots: 'true' } : {}),
        ...(onlySuspicious ? { onlySuspicious: 'true' } : {}),
      })
      downloadBlob(blob, `clickme-${link.shortCode}-analytics.csv`)
      toast.success(tr('CSV-файл скачан'))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось экспортировать аналитику')))
    }
  }

  const handleDelete = async () => {
    try {
      await linksApi.remove(link.id)
      toast.success(tr('Ссылка перемещена в корзину'))
      navigate(backPath)
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось удалить ссылку')))
    }
  }

  if (!analytics && loading) {
    return <PageLoader text={tr('Загружаем ссылку…')} />
  }

  if (!analytics) {
    return (
      <EmptyState
        title={tr('Ссылка не найдена')}
        text={tr('Возможно, она удалена или принадлежит другому пользователю.')}
        action={
          <Link to={backPath} className="btn btn-primary">
            {tr('К списку ссылок')}
          </Link>
        }
      />
    )
  }

  const status = linkStatusMeta(link.status)

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <Link to={backPath} className="btn btn-ghost btn-sm" style={{ marginBottom: 8 }}>
            <ArrowLeft size={16} />
            {tr('Все ссылки')}
          </Link>
          <div className="row wrap" style={{ gap: 10 }}>
            <h1 className="page-title">{link.title || link.alias || link.shortCode}</h1>
            <Badge tone={status.tone}>{tr(status.label)}</Badge>
          </div>
          <a
            className="table-link mono small"
            href={link.shortUrl}
            target="_blank"
            rel="noreferrer"
          >
            {link.shortUrl}
          </a>
        </div>
        <div className="row wrap">
          <Button variant="outline" onClick={handleQr}>
            <QrCode size={16} />
            {tr('QR-код')}
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <Download size={16} />
            {tr('Экспорт CSV')}
          </Button>
          <Button variant="secondary" onClick={() => setEditorOpen(true)}>
            <Pencil size={16} />
            {tr('Редактировать')}
          </Button>
          <Button variant="danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={16} />
            {tr('Удалить')}
          </Button>
        </div>
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Параметры ссылки')}</h2>
              <p className="section-subtitle">{tr('Исходный адрес и ограничения')}</p>
            </div>
            <div className="row">
              <Button variant="ghost" size="sm" onClick={handleCopy}>
                <Copy size={14} />
                {tr('Копировать')}
              </Button>
              <a
                href={link.shortUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
              >
                <ExternalLink size={14} />
                {tr('Открыть')}
              </a>
            </div>
          </div>
          <div className="detail-list">
            <InfoRow label={tr('Короткая ссылка')}>
              <span className="mono">{link.shortCode}</span>
            </InfoRow>
            {link.owner ? (
              <InfoRow label={tr('Владелец')}>
                {link.owner.name || link.owner.email}
              </InfoRow>
            ) : null}
            <InfoRow label={tr('Исходный адрес')}>
              <a href={link.originalUrl} target="_blank" rel="noreferrer" className="table-link">
                {link.originalUrl}
              </a>
            </InfoRow>
            <InfoRow label={tr('Группа')}>
              {link.group ? (
                <span className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                  <span
                    className="color-dot"
                    style={{ background: link.group.color || 'var(--primary)' }}
                  />
                  {link.group.name}
                </span>
              ) : (
                tr('Без группы')
              )}
            </InfoRow>
            <InfoRow label={tr('Создана')}>{formatDateTime(link.createdAt)}</InfoRow>
            <InfoRow label={tr('Действует до')}>
              {link.expiresAt ? formatDateTime(link.expiresAt) : tr('Без ограничений')}
            </InfoRow>
            <InfoRow label={tr('Лимит переходов')}>
              {link.maxClicks ? formatNumber(link.maxClicks) : tr('Без ограничений')}
            </InfoRow>
            <InfoRow label={tr('Пароль')}>
              {link.hasPassword ? <Badge tone="neutral">{tr('Защищена')}</Badge> : tr('Нет')}
            </InfoRow>
            <InfoRow label={tr('Последний переход')}>
              {link.lastAccessedAt ? formatRelative(link.lastAccessedAt) : tr('Ещё не было')}
            </InfoRow>
          </div>
          {link.tags?.length ? (
            <div className="row wrap" style={{ marginTop: 12 }}>
              {link.tags.map((tag) => (
                <Badge key={tag} tone="info">
                  {tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Сводка по ссылке')}</h2>
              <p className="section-subtitle">{tr('Ключевые метрики за период')}</p>
            </div>
            <select
              className="select"
              style={{ maxWidth: 160 }}
              value={period}
              onChange={(event) => {
                const next = event.target.value
                setPeriod(next)
                if (next === 'all') setCompare(false)
              }}
            >
              {PERIODS.map((item) => (
                <option key={item.value} value={item.value}>
                  {tr(item.label)}
                </option>
              ))}
            </select>
          </div>
          <div className="row wrap" style={{ marginBottom: 12 }}>
            <Button
              size="sm"
              variant={compare ? 'secondary' : 'outline'}
              disabled={period === 'all'}
              title={period === 'all' ? tr('Для периода «Всё время» сравнение недоступно') : undefined}
              onClick={() => setCompare((value) => !value)}
            >
              <GitCompare size={14} />
              {tr('Сравнить с прошлым периодом')}
            </Button>
            <Button
              size="sm"
              variant={excludeBots ? 'secondary' : 'outline'}
              onClick={() => setExcludeBots((value) => !value)}
            >
              <Bot size={14} />
              {tr(excludeBots ? 'Без ботов' : 'С ботами')}
            </Button>
            <Button
              size="sm"
              variant={onlySuspicious ? 'secondary' : 'outline'}
              onClick={() => setOnlySuspicious((value) => !value)}
            >
              <ShieldAlert size={14} />
              {tr('Подозрительные')}
            </Button>
          </div>
          {compare && comparisonRange ? (
            <p className="muted small" style={{ marginBottom: 12 }}>
              {tr('Сравнение с предыдущим периодом: {range}', { range: comparisonRange })}
            </p>
          ) : null}
          <div className="kpi-grid-details">
            <KpiCard label={tr('Всего за всё время')} value={formatNumber(summary.totalClicks)} />
            <KpiCard
              label={tr('Переходы за период')}
              value={formatNumber(summary.clicksInPeriod)}
              hint={comparisonHint(summary, analytics.comparison, 'clicksInPeriod', tr)}
            />
            <KpiCard
              label={tr('Уникальных')}
              value={formatNumber(summary.uniqueVisitors)}
              hint={comparisonHint(summary, analytics.comparison, 'uniqueVisitors', tr)}
            />
            <KpiCard
              label={tr('Последний клик')}
              value={summary.lastClickAt ? formatRelative(summary.lastClickAt) : '—'}
            />
            <KpiCard label={tr('Ботов')} value={formatNumber(summary.bots)} />
            <KpiCard label={tr('Подозрительных')} value={formatNumber(summary.suspicious)} />
          </div>
          <DailyChart data={analytics.daily || []} height={220} />
        </section>
      </div>

      <div className="grid grid-3">
        <section className="card section-card">
          <h2 className="section-title">{tr('Страны')}</h2>
          <Breakdown items={take(analytics.countries, 8)} />
        </section>
        <section className="card section-card">
          <h2 className="section-title">{tr('Города')}</h2>
          <Breakdown items={take(analytics.cities, 8)} />
        </section>
        <section className="card section-card">
          <h2 className="section-title">{tr('Источники')}</h2>
          <Breakdown items={take(analytics.referrers, 8)} />
        </section>
        <section className="card section-card">
          <h2 className="section-title">{tr('Устройства')}</h2>
          <Breakdown items={take(analytics.devices, 6)} />
        </section>
        <section className="card section-card">
          <h2 className="section-title">{tr('Браузеры')}</h2>
          <Breakdown items={take(analytics.browsers, 6)} />
        </section>
        <section className="card section-card">
          <h2 className="section-title">{tr('Операционные системы')}</h2>
          <Breakdown items={take(analytics.os, 6)} />
        </section>
      </div>

      <section className="card section-card">
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('Последние переходы')}</h2>
            <p className="section-subtitle">{tr('До 15 последних кликов за период')}</p>
          </div>
        </div>
        {analytics.recentClicks?.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{tr('Дата')}</th>
                  <th>{tr('Гео')}</th>
                  <th>{tr('Устройство')}</th>
                  <th>{tr('Браузер')}</th>
                  <th>{tr('ОС')}</th>
                  <th>{tr('Источник')}</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {analytics.recentClicks.map((click) => (
                  <tr key={click.id}>
                    <td className="small">{formatDateTime(click.timestamp)}</td>
                    <td className="small">
                      {click.location?.countryName
                        || click.location?.country
                        || (click.location?.private ? tr('Локальная сеть') : tr('Не определено'))}
                      {click.location?.city ? `, ${click.location.city}` : ''}
                    </td>
                    <td className="small">
                      <div className="row wrap" style={{ gap: 5 }}>
                        {deviceLabel(click.device, tr)}
                        {click.isBot ? <Badge tone="danger">{tr('бот')}</Badge> : null}
                        {click.isSuspicious && !click.isBot ? (
                          <Badge tone="warning">{tr('подозр.')}</Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="small">{click.browser || tr('Не определено')}</td>
                    <td className="small">{click.os || tr('Не определено')}</td>
                    <td className="small">{referrerLabel(click.referer, tr)}</td>
                    <td className="small mono">{click.ip || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted small">{tr('Переходов за период пока нет.')}</p>
        )}
      </section>

      <section className="card section-card">
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('История изменений')}</h2>
            <p className="section-subtitle">{tr('Последние 100 действий по ссылке')}</p>
          </div>
          <History size={18} className="muted" />
        </div>
        {history.length ? (
          <div className="history-list">
            {history.map((item) => (
              <div key={item.id} className="history-row">
                <span className="history-dot" />
                <div className="grow">
                  <div className="row-between wrap" style={{ gap: 8 }}>
                    <b className="small">{tr(HISTORY_ACTIONS[item.action] || item.action)}</b>
                    <span className="muted small">{formatDateTime(item.createdAt)}</span>
                  </div>
                  {historySummary(item, tr) ? (
                    <div className="muted small">{historySummary(item, tr)}</div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">{tr('Изменений пока не было.')}</p>
        )}
      </section>

      {editorOpen ? (
        <LinkFormModal
          link={link}
          groups={groups}
          onClose={() => setEditorOpen(false)}
          onSaved={() => setReloadKey((previous) => previous + 1)}
        />
      ) : null}

      <QrModal data={qr} onClose={() => setQr(null)} />

      {deleteOpen ? (
        <Modal
          title={tr('Удаление ссылки')}
          size="modal-sm"
          onClose={() => setDeleteOpen(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setDeleteOpen(false)}>
                {tr('Отмена')}
              </Button>
              <Button variant="danger" onClick={handleDelete}>
                {tr('Удалить')}
              </Button>
            </>
          }
        >
          <p className="muted">
            {tr('Ссылка будет перемещена в корзину. Аналитика сохранится.')}
          </p>
        </Modal>
      ) : null}
    </div>
  )
}
