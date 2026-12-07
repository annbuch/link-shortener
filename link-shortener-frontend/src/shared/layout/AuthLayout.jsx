import { Outlet } from 'react-router-dom'
import { BarChart3, Languages, MessageSquare, ShieldCheck } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { Brand } from '../ui/Brand'
import { ThemeToggle } from '../ui/ThemeToggle'

const POINTS = [
  { icon: ShieldCheck, text: 'Гостевой режим и защита паролем' },
  { icon: BarChart3, text: 'Аналитика переходов в реальном времени' },
  { icon: MessageSquare, text: 'Поддержка с мгновенным чатом' },
]

export function AuthLayout() {
  const { language, setLanguage, tr } = useLanguage()

  return (
    <div className="auth-page">
      <aside className="auth-visual">
        <div className="row-between">
          <Brand to="/" />
          <div className="row">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setLanguage(language === 'ru' ? 'en' : 'ru')}
              title={language === 'ru' ? 'Switch to English' : 'Переключить на русский'}
            >
              <Languages size={16} />
              {language.toUpperCase()}
            </button>
            <ThemeToggle />
          </div>
        </div>
        <div>
          <h1 className="auth-visual-title">
            {tr('Ссылки, аналитика и поддержка в одном месте')}
          </h1>
          <p className="auth-visual-text">
            {tr(
              'Создавайте короткие ссылки, объединяйте их в группы и следите за переходами по странам, устройствам и источникам.',
            )}
          </p>
          <div className="auth-points">
            {POINTS.map((point) => {
              const Icon = point.icon
              return (
                <div key={point.text} className="auth-point">
                  <span className="auth-point-icon">
                    <Icon size={18} />
                  </span>
                  {tr(point.text)}
                </div>
              )
            })}
          </div>
        </div>
        <p className="small" style={{ color: '#8b93a7' }}>
          {tr('Click.me — сервис сокращения ссылок с аналитикой')}
        </p>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
