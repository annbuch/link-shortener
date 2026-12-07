import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Link2, MousePointerClick, Star, FolderKanban } from 'lucide-react'
import * as usersApi from '../api/users'
import * as linksApi from '../api/links'
import * as analyticsApi from '../api/analytics'
import { getApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { Breakdown, DailyChart, KpiCard } from '../features/analytics/Charts'
import { PageLoader, Badge } from '../shared/ui/primitives'
import { formatNumber, take } from '../utils/format'
import { PERIODS, linkStatusMeta } from '../utils/linkMeta'

export function DashboardPage() {
  const { user } = useAuth()
  const { tr } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'
  const [stats, setStats] = useState(null)
  const [overview, setOverview] = useState(null)
  const [recent, setRecent] = useState([])
  const [period, setPeriod] = useState('30d')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (isAdmin) navigate('/admin', { replace: true })
  }, [isAdmin, navigate])

  useEffect(() => {
    if (isAdmin) return undefined
    let active = true
    setLoading(true)
    Promise.all([
      usersApi.getStats(),
      analyticsApi.overview({ period, excludeBots: 'true' }),
      linksApi.list({ limit: 6, sort: 'newest' }),
    ])
      .then(([statsData, overviewData, linksData]) => {
        if (!active) return
        setStats(statsData)
        setOverview(overviewData)
        setRecent(linksData.items || [])
      })
      .catch((error) => {
        if (active) toast.error(getApiError(error, tr('Не удалось загрузить обзор')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [isAdmin, period, toast, tr])

  if (isAdmin) return null

  if (loading && !overview) {
    return <PageLoader text={tr('Собираем статистику…')} />
  }

  const totals = overview?.totals || {}
  const topLinks = overview?.topLinks || []

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">{tr('Обзор')}</div> */}
          <h1 className="page-title">{tr('Привет, {name}!', { name: user?.name || user?.email })}</h1>
          <p className="page-description">{tr('Ключевые метрики ваших ссылок и переходов.')}</p>
        </div>
        <div className="row">
          <Link to="/app/links" className="btn btn-primary">
            <Link2 size={16} />
            {tr('Управлять ссылками')}
          </Link>
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard
          icon={Link2}
          label={tr('Всего ссылок')}
          value={formatNumber(stats?.links)}
          hint={tr('{count} активных', { count: formatNumber(stats?.activeLinks) })}
        />
        <KpiCard
          icon={MousePointerClick}
          label={tr('Переходы за период')}
          value={formatNumber(totals.clicksInPeriod)}
          hint={tr('Без ботов, только за выбранный период')}
        />
        <KpiCard
          icon={Star}
          label={tr('Избранное')}
          value={formatNumber(stats?.favorites)}
        />
        <KpiCard
          icon={FolderKanban}
          label={tr('Группы')}
          value={formatNumber(stats?.groups)}
        />
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Переходы по дням')}</h2>
              <p className="section-subtitle">{tr('Динамика за выбранный период')}</p>
            </div>
            <select
              className="select"
              style={{ maxWidth: 160 }}
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            >
              {PERIODS.map((item) => (
                <option key={item.value} value={item.value}>
                  {tr(item.label)}
                </option>
              ))}
            </select>
          </div>
          <DailyChart data={overview?.daily || []} />
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Устройства и страны')}</h2>
              <p className="section-subtitle">{tr('Откуда приходят посетители')}</p>
            </div>
          </div>
          <div className="grid grid-2">
            <div>
              <h3 className="small muted" style={{ marginBottom: 10 }}>
                {tr('Устройства')}
              </h3>
              <Breakdown items={take(overview?.devices, 5)} />
            </div>
            <div>
              <h3 className="small muted" style={{ marginBottom: 10 }}>
                {tr('Страны')}
              </h3>
              <Breakdown items={take(overview?.countries, 5)} />
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Топ ссылок')}</h2>
              <p className="section-subtitle">{tr('Больше всего переходов за период')}</p>
            </div>
            <Link to="/app/analytics" className="btn btn-ghost btn-sm">
              {tr('Вся аналитика')}
            </Link>
          </div>
          {topLinks.length ? (
            <div className="detail-list">
              {topLinks.map((link) => (
                <div className="detail-row" key={link.id}>
                  <div className="grow">
                    <Link to={`/app/links/${link.id}`} className="table-primary">
                      {link.title || link.alias || link.shortCode}
                    </Link>
                    {/* <div className="table-secondary mono">{link.shortCode}</div> */}
                  </div>
                  <div className="text-right">
                    <div className="table-primary">{formatNumber(link.clicksInPeriod)}</div>
                    {/* <div className="table-secondary">
                      {tr('{count} всего', { count: formatNumber(link.clicks) })}
                    </div> */}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">{tr('Пока нет переходов за период.')}</p>
          )}
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Недавние ссылки')}</h2>
              <p className="section-subtitle">{tr('Последние созданные адреса')}</p>
            </div>
            <Link to="/app/links" className="btn btn-ghost btn-sm">
              {tr('Все ссылки')}
            </Link>
          </div>
          {recent.length ? (
            <div className="detail-list">
              {recent.map((link) => {
                const status = linkStatusMeta(link.status)
                return (
                  <div className="detail-row" key={link.id}>
                    <div className="grow">
                      <Link to={`/app/links/${link.id}`} className="table-primary">
                        {link.title || link.alias || link.shortCode}
                      </Link>
                      <div className="table-secondary mono">{link.shortUrl}</div>
                    </div>
                    <div className="text-right">
                      <Badge tone={status.tone}>{tr(status.label)}</Badge>
                      <div className="table-secondary">
                        {tr('{count} переходов', { count: formatNumber(link.clicks) })}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="muted small">
              {tr('Создайте первую ссылку, чтобы увидеть статистику.')}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}
