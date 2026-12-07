import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  Bot,
  Download,
  FileDown,
  GitCompare,
  Link2,
  MousePointerClick,
  ShieldAlert,
  Users,
} from 'lucide-react'
import * as analyticsApi from '../api/analytics'
import { getApiError } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { useToast } from '../context/ToastContext'
import { Breakdown, DailyChart, KpiCard } from '../features/analytics/Charts'
import { Badge, Button, PageLoader } from '../shared/ui/primitives'
import { downloadBlob } from '../utils/download'
import { formatDate, formatNumber, take, truncate } from '../utils/format'
import { linkStatusMeta, PERIODS } from '../utils/linkMeta'

const comparisonHint = (totals, comparison, key, tr = (value) => value) => {
  if (!comparison) return undefined
  const current = Number(totals[key]) || 0
  const previous = Number(comparison.totals?.[key]) || 0
  if (!previous) return current ? tr('было 0, сейчас {current}', { current: formatNumber(current) }) : tr('было 0')
  const percent = Math.round(((current - previous) / previous) * 100)
  return tr('{percent}% к прошлому периоду (было {previous})', {
    percent: `${percent >= 0 ? '+' : ''}${percent}`,
    previous: formatNumber(previous),
  })
}

export function AnalyticsPage() {
  const { user } = useAuth()
  const { tr } = useLanguage()
  const toast = useToast()
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'
  const [overview, setOverview] = useState(null)
  const [period, setPeriod] = useState('30d')
  const [compare, setCompare] = useState(false)
  const [excludeBots, setExcludeBots] = useState(true)
  const [onlySuspicious, setOnlySuspicious] = useState(false)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const reportRef = useRef(null)

  useEffect(() => {
    if (isAdmin) navigate('/admin/analytics', { replace: true })
  }, [isAdmin, navigate])

  useEffect(() => {
    if (isAdmin) return undefined
    let active = true
    setLoading(true)
    analyticsApi
      .overview({
        period,
        ...(compare ? { compare: 'previous' } : {}),
        ...(excludeBots ? { excludeBots: 'true' } : {}),
        ...(onlySuspicious ? { onlySuspicious: 'true' } : {}),
      })
      .then((data) => {
        if (active) setOverview(data)
      })
      .catch((error) => {
        if (active) toast.error(getApiError(error, tr('Не удалось загрузить аналитику')))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [isAdmin, period, compare, excludeBots, onlySuspicious, toast, tr])

  if (isAdmin) return null

  const handleExport = async () => {
    try {
      const blob = await analyticsApi.exportLinks()
      downloadBlob(blob, 'clickme-links.csv')
      toast.success(tr('CSV-файл скачан'))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось экспортировать ссылки')))
    }
  }

  const handlePdf = async () => {
    if (!reportRef.current || exporting) return
    setExporting(true)
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ])
      const canvas = await html2canvas(reportRef.current, {
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        scale: 2,
        useCORS: true,

        onclone: (clonedDocument) => {
          const style = clonedDocument.createElement('style')

          style.textContent = `
            body {
              background-image: none !important;
            }

            * {
              box-shadow: none !important;
            }

            .bar-fill {
              background-image: none !important;
              background-color: var(--primary) !important;
            }
          `

          clonedDocument.head.appendChild(style)
        },
      })
      if (
        !canvas.width ||
        !canvas.height ||
        !Number.isFinite(canvas.width) ||
        !Number.isFinite(canvas.height)
      ) {
        throw new Error('Некорректный размер изображения отчёта')
      }
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageWidth = 210
      const pageHeight = 297
      const imageWidth = pageWidth
      const imageHeight = (canvas.height * imageWidth) / canvas.width
      const image = canvas.toDataURL('image/png')
      let heightLeft = imageHeight
      let position = 0

      pdf.addImage(image, 'PNG', 0, position, imageWidth, imageHeight)
      heightLeft -= pageHeight
      while (heightLeft > 0) {
        position = heightLeft - imageHeight
        pdf.addPage()
        pdf.addImage(image, 'PNG', 0, position, imageWidth, imageHeight)
        heightLeft -= pageHeight
      }
      pdf.save(`clickme-analytics-${period}.pdf`)
      toast.success(tr('PDF-отчёт скачан'))
    } catch (error) {
      toast.error(getApiError(error, tr('Не удалось сформировать PDF')))
    } finally {
      setExporting(false)
    }
  }

  if (loading && !overview) {
    return <PageLoader text={tr('Считаем статистику…')} />
  }

  const totals = overview?.totals || {}
  const topLinks = overview?.topLinks || []
  const comparisonPeriod = overview?.comparison?.period
  const comparisonRange = comparisonPeriod?.from && comparisonPeriod?.to
    ? `${formatDate(comparisonPeriod.from)} — ${formatDate(comparisonPeriod.to)}`
    : ''

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          {/* <div className="page-eyebrow">{tr('Аналитика')}</div> */}
          <h1 className="page-title">{tr('Аналитика переходов')}</h1>
          <p className="page-description">
            {tr('Динамика, география и источники по всем ссылкам.')}
          </p>
        </div>
        <div className="row wrap toolbar-actions">
          <select
            className="select"
            style={{ maxWidth: 170 }}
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
          <Button
            variant={compare ? 'secondary' : 'outline'}
            disabled={period === 'all'}
            title={period === 'all' ? tr('Для периода «Всё время» сравнение недоступно') : undefined}
            onClick={() => setCompare((value) => !value)}
          >
            <GitCompare size={16} />
            {tr('Сравнить с прошлым периодом')}
          </Button>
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
          {/* <Button variant="outline" onClick={handleExport}>
            <Download size={16} />
            CSV
          </Button> */}
          <Button variant="outline" onClick={handlePdf} loading={exporting}>
            <FileDown size={16} />
            PDF
          </Button>
        </div>
      </div>

      <div className="stack" ref={reportRef}>
        {compare && comparisonRange ? (
          <p className="muted small">
            {tr('Сравнение с предыдущим периодом: {range}', { range: comparisonRange })}
          </p>
        ) : null}
        <div className="kpi-grid-analytics">
          <KpiCard
            icon={Link2}
            label={tr('Ссылок')}
            value={formatNumber(totals.links)}
            hint={tr('{count} активных', { count: formatNumber(totals.activeLinks) })}
          />
          <KpiCard
            icon={MousePointerClick}
            label={tr('Переходов за период')}
            value={formatNumber(totals.clicksInPeriod)}
            hint={comparisonHint(totals, overview?.comparison, 'clicksInPeriod', tr)
              || tr('{count} всего', { count: formatNumber(totals.totalClicks) })}
          />
          <KpiCard
            icon={Users}
            label={tr('Уникальных посетителей')}
            value={formatNumber(totals.uniqueVisitors)}
            hint={comparisonHint(totals, overview?.comparison, 'uniqueVisitors', tr)}
          />
          <KpiCard
            icon={Activity}
            label={tr('В среднем на ссылку')}
            value={formatNumber(totals.averageClicks)}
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
            <h2 className="section-title">{tr('Переходы по дням')}</h2>
            <p className="section-subtitle">
              {tr('Период:')} {tr(PERIODS.find((item) => item.value === period)?.label || '')}
            </p>
          </div>
        </div>
        <DailyChart data={overview?.daily || []} height={320} />
      </section>

      <div className="grid grid-2">
        <section className="card section-card">
          <h2 className="section-title">{tr('Страны')}</h2>
          <p className="section-subtitle">{tr('Топ источников по географии')}</p>
          <Breakdown items={take(overview?.countries, 10)} />
        </section>
        <section className="card section-card">
          <h2 className="section-title">{tr('Устройства')}</h2>
          <p className="section-subtitle">{tr('С каких устройств переходят')}</p>
          <Breakdown items={take(overview?.devices, 10)} />
        </section>
      </div>

      <section className="card section-card">
        <div className="section-head">
          <div>
            <h2 className="section-title">{tr('Топ ссылок')}</h2>
            <p className="section-subtitle">{tr('Наибольшее число переходов за период')}</p>
          </div>
        </div>
        {topLinks.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{tr('Ссылка')}</th>
                  <th>{tr('Короткий адрес')}</th>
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
                        <Link to={`/app/links/${link.id}`} className="table-primary">
                          {link.title || link.alias || link.shortCode}
                        </Link>
                        <div className="table-secondary">{truncate(link.originalUrl, 64)}</div>
                      </td>
                      <td className="mono small">{link.shortCode}</td>
                      <td className="table-primary">{formatNumber(link.clicksInPeriod)}</td>
                      <td>{formatNumber(link.clicks)}</td>
                      <td>
                        <Badge tone={status.tone}>{tr(status.label)}</Badge>
                      </td>
                      <td>
                        <Link to={`/app/links/${link.id}`} className="btn btn-ghost btn-sm">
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
    </div>
  )
}
