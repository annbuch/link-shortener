import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  Bot,
  Link2,
  MousePointerClick,
  ShieldAlert,
  Ticket,
  Users,
} from 'lucide-react'
import * as adminApi from '../../api/admin'
import { getApiError } from '../../api/client'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import {
  Breakdown,
  DailyChart,
  DonutChart,
  FlowChart,
  HourlyBars,
  KpiCard,
} from '../../features/analytics/Charts'
import { Badge, Button, PageLoader } from '../../shared/ui/primitives'
import { formatDate, formatNumber, take, truncate } from '../../utils/format'
import { linkStatusMeta, PERIODS } from '../../utils/linkMeta'

export function AdminAnalyticsPage() {
  const { tr } = useLanguage()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [period, setPeriod] = useState('30d')
  const [excludeBots, setExcludeBots] = useState(true)
  const [onlySuspicious, setOnlySuspicious] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    adminApi
      .analytics({
        period,
        ...(excludeBots ? { excludeBots: 'true' } : {}),
        ...(onlySuspicious ? { onlySuspicious: 'true' } : {}),
      })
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
  }, [period, excludeBots, onlySuspicious, toast, tr])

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
          <h1 className="page-title">{tr('Аналитика сервиса')}</h1>
          <p className="page-description">
            {tr('Переходы, пользователи и поддержка по всем ссылкам сервиса.')}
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
          <Button
            variant={excludeBots ? 'secondary' : 'outline'}
            onClick={() => setExcludeBots((value) => !value)}
          >
            <Bot size={16} />
            {tr(excludeBots ? 'Без ботов' : 'С ботами')}
          </Button>
          <Button
            variant={onlySuspicious ? 'secondary' : 'outline'}
            onClick={() => setOnlySuspicious((value) => !value)}
          >
            <ShieldAlert size={16} />
            {tr('Подозрительные')}
          </Button>
          <Link to="/admin/links" className="btn btn-outline">
            <Link2 size={16} />
            {tr('Все ссылки')}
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
          icon={Activity}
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
          icon={Ticket}
          label={tr('Открытых обращений')}
          value={formatNumber(support.open)}
          hint={tr('{count} непрочитанных', { count: formatNumber(support.unread) })}
        />
      </div>

      <section className="card section-card">
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('Динамика переходов')}</h2>
            <p className="section-subtitle">
              {tr('Все ссылки сервиса · {period}', { period: tr(periodLabel) })}
            </p>
          </div>
          <Badge tone={onlySuspicious ? 'danger' : 'info'}>
            {onlySuspicious ? tr('Только подозрительные') : tr('Боты и подозрительные показаны отдельно')}
          </Badge>
        </div>
        <FlowChart data={data?.daily || []} height={330} />
      </section>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Активность по часам')}</h2>
              <p className="section-subtitle">{tr('UTC · когда пользователи переходят по ссылкам')}</p>
            </div>
          </div>
          <HourlyBars data={data?.hourly || []} height={250} />
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Обращения по дням')}</h2>
              <p className="section-subtitle">{tr('Нагрузка на поддержку за период')}</p>
            </div>
            <Link to="/admin/tickets" className="btn btn-ghost btn-sm">
              {tr('Открыть')}
            </Link>
          </div>
          <DailyChart data={data?.ticketsDaily || []} color="#ec4899" height={250} />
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
          <DonutChart items={data?.countries || []} height={300} />
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Устройства')}</h2>
              <p className="section-subtitle">{tr('С каких устройств переходят')}</p>
            </div>
          </div>
          <DonutChart items={data?.devices || []} height={300} />
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <h2 className="section-title">{tr('Браузеры')}</h2>
          <p className="section-subtitle">{tr('Топ браузеров за период')}</p>
          <Breakdown items={take(data?.browsers, 8)} />
        </section>
        <section className="card section-card">
          <h2 className="section-title">{tr('Операционные системы')}</h2>
          <p className="section-subtitle">{tr('Топ ОС за период')}</p>
          <Breakdown items={take(data?.os, 8)} />
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Источники')}</h2>
              <p className="section-subtitle">{tr('Откуда приходят посетители')}</p>
            </div>
          </div>
          <Breakdown items={take(data?.referrers, 8)} />
        </section>

        <section className="card section-card">
          <div className="section-head">
            <div>
              <h2 className="section-title">{tr('Регистрации')}</h2>
              <p className="section-subtitle">{tr('Новые пользователи за период')}</p>
            </div>
          </div>
          <DailyChart data={data?.registrations || []} color="#38bdf8" height={240} />
        </section>
      </div>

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
                  <th>{tr('Среднее на ссылку')}</th>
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
                    <td>{formatNumber(item.links ? Math.round(item.totalClicks / item.links) : 0)}</td>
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
                        <div className="table-secondary">{truncate(link.originalUrl, 64)}</div>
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
