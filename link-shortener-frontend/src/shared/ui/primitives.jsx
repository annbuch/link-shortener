import { formatNumber, initials } from '../../utils/format'

const VARIANTS = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  outline: 'btn-outline',
  danger: 'btn-danger',
}

const SIZES = {
  sm: 'btn-sm',
  lg: 'btn-lg',
}

export function Button({
  variant = 'secondary',
  size,
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  children,
  ...rest
}) {
  const classes = ['btn', VARIANTS[variant] || VARIANTS.secondary, SIZES[size] || '', className]
    .filter(Boolean)
    .join(' ')
  return (
    <button type={type} className={classes} disabled={disabled || loading} {...rest}>
      {loading ? <span className="spinner" /> : null}
      {children}
    </button>
  )
}

export function IconButton({ label, active = false, className = '', children, ...rest }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={['btn', 'btn-icon', active ? 'active' : '', className].filter(Boolean).join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Badge({ tone = 'neutral', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function Spinner() {
  return <span className="spinner" />
}

export function PageLoader({ text = 'Загрузка данных…' }) {
  return (
    <div className="page-loader">
      <span className="spinner" />
      <span>{text}</span>
    </div>
  )
}

export function EmptyState({ icon, title, text, action }) {
  return (
    <div className="empty">
      {icon ? <span className="empty-icon">{icon}</span> : null}
      <span className="empty-title">{title}</span>
      {text ? <span className="empty-text">{text}</span> : null}
      {action}
    </div>
  )
}

export function Avatar({ name, src, size = 36 }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: Math.round(size / 2.8) }}
    >
      {src ? <img src={src} alt={name || 'Аватар'} /> : initials(name)}
    </span>
  )
}

export function Field({ label, error, hint, className = '', children }) {
  return (
    <label className={`field ${className}`.trim()}>
      {label ? <span className="label">{label}</span> : null}
      {children}
      {error ? <span className="field-error">{error}</span> : null}
      {!error && hint ? <span className="hint">{hint}</span> : null}
    </label>
  )
}

const buildPageList = (current, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, 'gap-end', totalPages]
  }
  if (current >= totalPages - 3) {
    return [1, 'gap-start', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  }
  return [1, 'gap-start', current - 1, current, current + 1, 'gap-end', totalPages]
}

export function Pagination({ page = 1, totalPages = 1, total, onChange }) {
  if (totalPages <= 1) return null

  return (
    <div className="pagination">
      <span>
        Страница {page} из {totalPages}
        {typeof total === 'number' ? ` · всего ${formatNumber(total)}` : ''}
      </span>
      <div className="pagination-buttons">
        <button
          type="button"
          className="page-btn"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          aria-label="Предыдущая страница"
        >
          ‹
        </button>
        {buildPageList(page, totalPages).map((item) =>
          typeof item === 'number' ? (
            <button
              key={item}
              type="button"
              className={item === page ? 'page-btn active' : 'page-btn'}
              onClick={() => onChange(item)}
              aria-current={item === page ? 'page' : undefined}
            >
              {item}
            </button>
          ) : (
            <span key={item} className="muted small">
              …
            </span>
          ),
        )}
        <button
          type="button"
          className="page-btn"
          disabled={page >= totalPages}
          onClick={() => onChange(page + 1)}
          aria-label="Следующая страница"
        >
          ›
        </button>
      </div>
    </div>
  )
}

export function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={item.value === value}
          className={item.value === value ? 'tab active' : 'tab'}
          onClick={() => onChange(item.value)}
        >
          {item.label}
          {item.count !== undefined ? <span className="tab-badge">{item.count}</span> : null}
        </button>
      ))}
    </div>
  )
}
