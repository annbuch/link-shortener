import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { Brand } from '../shared/ui/Brand'

export function NotFoundPage() {
  const { tr } = useLanguage()
  return (
    <div className="empty" style={{ minHeight: '60vh' }}>
      <Brand to="/" />
      <span className="empty-icon">
        <Compass size={26} />
      </span>
      <span className="empty-title">{tr('Страница не найдена')}</span>
      <span className="empty-text">
        {tr('Возможно, адрес устарел или в ссылке опечатка.')}
      </span>
      <div className="row" style={{ marginTop: 12 }}>
        <Link to="/" className="btn btn-primary">
          {tr('На главную')}
        </Link>
        <Link to="/app" className="btn btn-outline">
          {tr('В кабинет')}
        </Link>
      </div>
    </div>
  )
}
