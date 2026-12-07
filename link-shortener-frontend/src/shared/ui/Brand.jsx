import { Link } from 'react-router-dom'
import { Link2 } from 'lucide-react'

export function Brand({ to = '/', onClick, compact = false }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="sidebar-brand"
      style={{ padding: compact ? '0' : undefined }}
    >
      <span className="logo-mark">
        <Link2 size={20} />
      </span>
      <span>
        <span className="logo-name">Click.me</span>
        <span className="logo-tag">link shortening</span>
      </span>
    </Link>
  )
}
