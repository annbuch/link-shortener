import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Copy,
  CopyPlus,
  Pencil,
  Power,
  QrCode,
  Star,
  Trash2,
} from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { copyText } from '../../utils/download'
import { formatNumber, truncate } from '../../utils/format'
import { linkStatusMeta } from '../../utils/linkMeta'
import { Badge, IconButton } from '../../shared/ui/primitives'

export function LinkTable({
  links,
  selectedIds = [],
  onSelect,
  onSelectAll,
  onEdit,
  onDelete,
  onToggle,
  onFavorite,
  onQr,
  onDuplicate,
  showOwner = false,
  detailsBase = '/app/links',
}) {
  const { tr } = useLanguage()
  const toast = useToast()
  const selected = new Set(selectedIds)
  const allSelected = links.length > 0 && links.every((link) => selected.has(link.id))

  const handleCopy = async (url) => {
    const copied = await copyText(url)
    toast[copied ? 'success' : 'error'](tr(copied ? 'Ссылка скопирована' : 'Не удалось скопировать'))
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th className="table-check">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(event) => onSelectAll?.(event.target.checked)}
                aria-label={tr('Выбрать все ссылки')}
              />
            </th>
            <th>{tr('Ссылка')}</th>
            {showOwner ? <th>{tr('Владелец')}</th> : null}
            <th>{tr('Короткий адрес')}</th>
            <th>{tr('Группа')}</th>
            <th>{tr('Переходы')}</th>
            <th>{tr('Статус')}</th>
            <th aria-label={tr('Действия')} />
          </tr>
        </thead>
        <tbody>
          {links.map((link) => {
            const status = linkStatusMeta(link.status)
            return (
              <tr key={link.id}>
                <td className="table-check">
                  <input
                    type="checkbox"
                    checked={selected.has(link.id)}
                    onChange={(event) => onSelect?.(link.id, event.target.checked)}
                    aria-label={tr('Выбрать {name}', { name: link.title || link.shortCode })}
                  />
                </td>
                <td style={{ minWidth: 240 }}>
                  <Link to={`${detailsBase}/${link.id}`} className="table-primary">
                    {link.title || link.alias || link.shortCode}
                  </Link>
                  <div className="table-secondary" title={link.originalUrl}>
                    {truncate(link.originalUrl, 64)}
                  </div>
                </td>
                {showOwner ? (
                  <td>
                    <div className="table-primary">
                      {link.owner?.name || link.owner?.email || tr('Гость')}
                    </div>
                    {link.owner?.name ? (
                      <div className="table-secondary">{link.owner.email}</div>
                    ) : null}
                  </td>
                ) : null}
                <td>
                  <div className="row" style={{ gap: 6 }}>
                    <a
                      className="table-link mono small"
                      href={link.shortUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {link.shortCode}
                    </a>
                    <IconButton
                      label={tr('Копировать ссылку')}
                      onClick={() => handleCopy(link.shortUrl)}
                    >
                      <Copy size={14} />
                    </IconButton>
                  </div>
                </td>
                <td>
                  {link.group ? (
                    <span className="row" style={{ gap: 8 }}>
                      <span
                        className="color-dot"
                        style={{
                          color: link.group.color || 'var(--primary)',
                          background: link.group.color || 'var(--primary)',
                        }}
                      />
                      <span className="small">{link.group.name}</span>
                    </span>
                  ) : (
                    <span className="muted small">—</span>
                  )}
                </td>
                <td className="table-primary">{formatNumber(link.clicks)}</td>
                <td>
                  <div className="status-line">
                    <Badge tone={status.tone}>{tr(status.label)}</Badge>
                    {link.hasPassword ? <Badge tone="neutral">{tr('пароль')}</Badge> : null}
                  </div>
                </td>
                <td>
                  <div className="table-actions">
                    <IconButton
                      label={tr(link.isFavorite ? 'Убрать из избранного' : 'В избранное')}
                      active={link.isFavorite}
                      onClick={() => onFavorite(link)}
                    >
                      <Star size={16} fill={link.isFavorite ? 'currentColor' : 'none'} />
                    </IconButton>
                    <IconButton label={tr('QR-код')} onClick={() => onQr(link)}>
                      <QrCode size={16} />
                    </IconButton>
                    <IconButton label={tr('Дублировать')} onClick={() => onDuplicate(link)}>
                      <CopyPlus size={16} />
                    </IconButton>
                    <IconButton
                      label={tr(link.isActive ? 'Выключить' : 'Включить')}
                      onClick={() => onToggle(link)}
                    >
                      <Power size={16} />
                    </IconButton>
                    <IconButton label={tr('Редактировать')} onClick={() => onEdit(link)}>
                      <Pencil size={16} />
                    </IconButton>
                    <IconButton label={tr('Удалить')} onClick={() => onDelete(link)}>
                      <Trash2 size={16} />
                    </IconButton>
                    <Link
                      to={`${detailsBase}/${link.id}`}
                      className="btn btn-icon"
                      aria-label={tr('Открыть детали')}
                      title={tr('Открыть детали')}
                    >
                      <ArrowUpRight size={16} />
                    </Link>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
