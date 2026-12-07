import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useLanguage } from '../../context/LanguageContext'
import { formatNumber } from '../../utils/format'

const formatDay = (value) => {
  if (!value) return ''
  const [, month, day] = value.split('-')
  return `${day}.${month}`
}

export function KpiCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="kpi">
      <div className="kpi-head">
        <span>{label}</span>
        {Icon ? (
          <span className="kpi-icon">
            <Icon size={17} />
          </span>
        ) : null}
      </div>
      <div className="kpi-value">{value}</div>
      {hint ? <div className="kpi-hint">{hint}</div> : null}
    </div>
  )
}

export function DailyChart({ data = [], color = '#8b5cf6', height = 280 }) {
  const { tr } = useLanguage()
  return (
    <div className="chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDay}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={46} />
          <Tooltip
            formatter={(value) => [formatNumber(value), tr('Переходы')]}
            labelFormatter={(value) => formatDay(value)}
            contentStyle={{
              background: 'var(--panel)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              color: 'var(--text)',
            }}
          />
          <Area
            type="monotone"
            dataKey="count"
            stroke={color}
            strokeWidth={2}
            fill={color}
            fillOpacity={0.16}
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

const PIE_COLORS = [
  '#8b5cf6',
  '#ec4899',
  '#38bdf8',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#14b8a6',
  '#a855f7',
  '#64748b',
  '#eab308',
]

export function FlowChart({ data = [], height = 320 }) {
  const { tr } = useLanguage()
  return (
    <div className="chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={formatDay}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={46} />
          <Tooltip
            formatter={(value, name) => [formatNumber(value), name]}
            labelFormatter={(value) => formatDay(value)}
            contentStyle={{
              background: 'var(--panel)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              color: 'var(--text)',
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Area
            type="monotone"
            dataKey="count"
            name={tr('Переходы')}
            stroke="#8b5cf6"
            strokeWidth={2}
            fill="#8b5cf6"
            fillOpacity={0.18}
            activeDot={{ r: 4 }}
          />
          <Area
            type="monotone"
            dataKey="bots"
            name={tr('Боты')}
            stroke="#f59e0b"
            strokeWidth={1.5}
            fill="#f59e0b"
            fillOpacity={0.08}
          />
          <Area
            type="monotone"
            dataKey="suspicious"
            name={tr('Подозрительные')}
            stroke="#ef4444"
            strokeWidth={1.5}
            fill="#ef4444"
            fillOpacity={0.06}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function DonutChart({ items = [], height = 260, emptyLabel }) {
  const { tr } = useLanguage()
  if (!items.length) {
    return <p className="muted small">{emptyLabel || tr('Нет данных за период')}</p>
  }

  return (
    <div className="chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={items}
            dataKey="count"
            nameKey="label"
            innerRadius="52%"
            outerRadius="82%"
            paddingAngle={2}
          >
            {items.map((item, index) => (
              <Cell key={`${item.label}-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, name) => [formatNumber(value), name]}
            contentStyle={{
              background: 'var(--panel)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              color: 'var(--text)',
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export function HourlyBars({ data = [], height = 240 }) {
  const { tr } = useLanguage()
  return (
    <div className="chart-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={18} />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={46} />
          <Tooltip
            formatter={(value) => [formatNumber(value), tr('Переходы')]}
            labelFormatter={(value) => value}
            contentStyle={{
              background: 'var(--panel)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              color: 'var(--text)',
            }}
          />
          <Bar dataKey="count" fill="#38bdf8" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Breakdown({ items = [], emptyLabel }) {
  const { tr } = useLanguage()
  if (!items.length) {
    return <p className="muted small">{emptyLabel || tr('Нет данных за период')}</p>
  }

  const max = Math.max(...items.map((item) => Number(item.count) || 0), 1)

  return (
    <div className="breakdown-list">
      {items.map((item, index) => {
        const count = Number(item.count) || 0
        const width = count > 0 ? Math.max(2, Math.round((count / max) * 100)) : 0
        return (
          <div className="breakdown-row" key={`${item.label}-${index}`}>
            <span className="breakdown-label" title={item.label}>
              {item.label}
            </span>
            <span className="breakdown-value">{formatNumber(item.count)}</span>
            <span className="bar-track">
              <span
                className="bar-fill"
                style={{
                  width: `${width}%`,
                  // html2canvas (PDF export) fails on a gradient with zero width.
                  ...(width === 0 ? { background: 'none' } : null),
                }}
              />
            </span>
          </div>
        )
      })}
    </div>
  )
}
