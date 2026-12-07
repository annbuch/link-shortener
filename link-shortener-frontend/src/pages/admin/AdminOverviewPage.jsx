import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Bot,
  Link2,
  MousePointerClick,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react'
import * as adminApi from '../../api/admin'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import {
  DailyChart,
  DonutChart,
  FlowChart,
  KpiCard,
} from '../../features/analytics/Charts'
import { Badge, Button, PageLoader } from '../../shared/ui/primitives'
import { formatDate, formatNumber } from '../../utils/format'
import { linkStatusMeta, PERIODS } from '../../utils/linkMeta'

export function AdminOverviewPage() {
  const { tr } = useLanguage()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [period, setPeriod] = useState('30d')
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    adminApi
      .analytics({ period, excludeBots: 'true' })
      .then((result) => {
        if (active) setData(result)
      })
      .catch((error) => {
        if (active) toast.error(getApiError(error, tr('Не удалось загрузить админ-статистику')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [period, reloadKey, toast, tr])

  if (loading && !data) {
    return <PageLoader text={tr('Загружаем админ-статистику…')} />
  }

  const totals = data?.totals || {}
  const support = data?.support || {}
  const topUsers = data?.topUsers || []
  const topLinks = data?.topLinks || []
  const periodLabel = PERIODS.find((item) => item.value === period)?.label || ''
  const range = data?.period?.from && data?.period?.to
    ? `${formatDate(data.period.from)} — ${formatDate(data.period.to)}`
    : ''

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{tr('Сводка сервиса')}</h1>
          <p className="page-description">
            {tr('Пользователи, ссылки, переходы и нагрузка поддержки.')}
          </p>
        </div>
        <div className="row wrap toolbar-actions">
          <select
            className="select"
            style={{ maxWidth: 170 }}
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            {PERIODS.map((item) => (
              <option key={item.value} value={item.value}>
                {tr(item.label)}
              </option>
            ))}
          </select>
          <Link to="/admin/links" className="btn btn-outline">
            <Link2 size={16} />
            {tr('Все ссылки')}
          </Link>
          <Link to="/admin/analytics" className="btn btn-secondary">
            <Activity size={16} />
            {tr('Аналитика')}
          </Link>
        </div>
      </div>

      {range ? (
        <p className="muted small">
          {tr('Период: {period} · {range}', { period: tr(periodLabel), range })}
        </p>
      ) : null}

      <div className="kpi-grid-analytics">
        <KpiCard
          icon={Users}
          label={tr('Пользователей')}
          value={formatNumber(totals.users)}
          hint={tr('{active} активных · {blocked} блок', {
            active: formatNumber(totals.activeUsers),
            blocked: formatNumber(totals.blockedUsers),
          })}
        />
        <KpiCard
          icon={Link2}
          label={tr('Ссылок')}
          value={formatNumber(totals.links)}
          hint={tr('{active} активных · {guest} гостевых', {
            active: formatNumber(totals.activeLinks),
            guest: formatNumber(totals.guestLinks),
          })}
        />
        <KpiCard
          icon={MousePointerClick}
          label={tr('Переходов за период')}
          value={formatNumber(totals.clicksInPeriod)}
          hint={tr('{count} всего', { count: formatNumber(totals.totalClicks) })}
        />
        <KpiCard
          icon={Users}
          label={tr('Уникальных посетителей')}
          value={formatNumber(totals.uniqueVisitors)}
        />
        <KpiCard
          icon={Bot}
          label={tr('Ботов')}
          value={formatNumber(totals.bots)}
          // hint={tr('по user-agent')}
        />
        <KpiCard
          icon={ShieldAlert}
          label={tr('Подозрительных')}
          value={formatNumber(totals.suspicious)}
          hint={tr('боты и инструменты')}
        />
      </div>

      <section className="card section-card">
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('Динамика переходов')}</h2>
            <p className="section-subtitle">
              {tr('Все пользователи и гости · без ботов · {period}', { period: tr(periodLabel) })}
            </p>
          </div>
          <Badge tone="info">{tr('Боты и подозрительные показаны отдельно')}</Badge>
        </div>
        <FlowChart data={data?.daily || []} height={320} />
      </section>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Регистрации')}</h2>
              <p className="section-subtitle">{tr('Новые пользователи за период')}</p>
            </div>
          </div>
          <DailyChart data={data?.registrations || []} color="#38bdf8" height={240} />
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Обращения по дням')}</h2>
              <p className="section-subtitle">{tr('Нагрузка на поддержку за период')}</p>
            </div>
          </div>
          <DailyChart data={data?.ticketsDaily || []} color="#ec4899" height={240} />
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('География')}</h2>
              <p className="section-subtitle">{tr('Страны посетителей за период')}</p>
            </div>
          </div>
          <DonutChart items={data?.countries || []} height={280} />
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Устройства')}</h2>
              <p className="section-subtitle">{tr('С каких устройств переходят')}</p>
            </div>
          </div>
          <DonutChart items={data?.devices || []} height={280} />
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Топ пользователей')}</h2>
              <p className="section-subtitle">{tr('По переходам за период')}</p>
            </div>
            <Link to="/admin/users" className="btn btn-ghost btn-sm">
              {tr('Все пользователи')}
            </Link>
          </div>
          {topUsers.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>{tr('Пользователь')}</th>
                    <th>{tr('Ссылок')}</th>
                    <th>{tr('За период')}</th>
                    <th>{tr('Всего')}</th>
                  </tr>
                </thead>
                <tbody>
                  {topUsers.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="table-primary">{item.name || item.email}</div>
                        <div className="table-secondary">{item.email}</div>
                      </td>
                      <td>{formatNumber(item.links)}</td>
                      <td className="table-primary">{formatNumber(item.clicksInPeriod)}</td>
                      <td>{formatNumber(item.totalClicks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted small">{tr('Нет данных за период')}</p>
          )}
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Поддержка')}</h2>
              <p className="section-subtitle">{tr('Текущие обращения')}</p>
            </div>
            <Link to="/admin/tickets" className="btn btn-ghost btn-sm">
              {tr('Открыть')}
            </Link>
          </div>
          <div className="detail-list">
            <div className="detail-row">
              <span className="muted small">{tr('Открыто')}</span>
              <span className="table-primary">{formatNumber(support.open)}</span>
            </div>
            <div className="detail-row">
              <span className="muted small">{tr('В ожидании')}</span>
              <span className="table-primary">{formatNumber(support.pending)}</span>
            </div>
            <div className="detail-row">
              <span className="muted small">{tr('Решено')}</span>
              <span className="table-primary">{formatNumber(support.resolved)}</span>
            </div>
            <div className="detail-row">
              <span className="muted small">{tr('Закрыто')}</span>
              <span className="table-primary">{formatNumber(support.closed)}</span>
            </div>
            <div className="detail-row">
              <span className="muted small">{tr('Непрочитанные сообщения')}</span>
              <span className="table-primary">{formatNumber(support.unread)}</span>
            </div>
          </div>
          <div className="row wrap" style={{ marginTop: 16 }}>
            <Link to="/admin/users" className="btn btn-secondary btn-sm">
              <Users size={16} />
              {tr('Управление пользователями')}
            </Link>
            <Button variant="outline" size="sm" onClick={() => setReloadKey((value) => value + 1)}>
              <ShieldCheck size={16} />
              {tr('Обновить статистику')}
            </Button>
          </div>
        </section>
      </div>

      <section className="card section-card">
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('Топ ссылок')}</h2>
            <p className="section-subtitle">{tr('Наибольшее число переходов за период')}</p>
          </div>
          <Link to="/admin/links" className="btn btn-ghost btn-sm">
            {tr('Все ссылки')}
          </Link>
        </div>
        {topLinks.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{tr('Ссылка')}</th>
                  <th>{tr('Владелец')}</th>
                  <th>{tr('За период')}</th>
                  <th>{tr('Всего')}</th>
                  <th>{tr('Статус')}</th>
                  <th aria-label={tr('Действия')} />
                </tr>
              </thead>
              <tbody>
                {topLinks.map((link) => {
                  const status = linkStatusMeta(link.status)
                  return (
                    <tr key={link.id}>
                      <td>
                        <Link to={`/admin/links/${link.id}`} className="table-primary">
                          {link.title || link.alias || link.shortCode}
                        </Link>
                        <div className="table-secondary">{link.originalUrl}</div>
                      </td>
                      <td>
                        <div className="table-primary">
                          {link.owner?.name || link.owner?.email || tr('Гость')}
                        </div>
                        {link.owner?.name ? (
                          <div className="table-secondary">{link.owner.email}</div>
                        ) : null}
                      </td>
                      <td className="table-primary">{formatNumber(link.clicksInPeriod)}</td>
                      <td>{formatNumber(link.clicks)}</td>
                      <td>
                        <Badge tone={status.tone}>{tr(status.label)}</Badge>
                      </td>
                      <td>
                        <Link to={`/admin/links/${link.id}`} className="btn btn-ghost btn-sm">
                          {tr('Детали')}
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted small">{tr('За выбранный период переходов пока нет.')}</p>
        )}
      </section>
    </div>
  )
}
