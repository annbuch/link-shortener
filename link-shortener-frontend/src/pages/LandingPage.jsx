import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart3,
  FolderKanban,
  Languages,
  LifeBuoy,
  Link2,
  QrCode,
  ShieldCheck,
} from 'lucide-react'
import * as publicApi from '../api/public'
import { useAuth } from '../context/AuthContext'
import { useLanguage } from '../context/LanguageContext'
import { ShortenerPanel } from '../features/shortener/ShortenerPanel'
import { Brand } from '../shared/ui/Brand'
import { ThemeToggle } from '../shared/ui/ThemeToggle'
import { formatNumber, pluralize } from '../utils/format'

const FEATURES = [
  {
    icon: BarChart3,
    title: 'Аналитика',
    text: 'Переходы по дням, странам, городам, устройствам, браузерам и источникам.',
  },
  {
    icon: FolderKanban,
    title: 'Группы ссылок',
    text: 'Объединяйте кампании и проекты, фильтруйте ссылки и следите за динамикой.',
  },
  {
    icon: QrCode,
    title: 'QR-коды',
    text: 'Скачивайте QR в PNG для печати и офлайн-размещения.',
  },
  {
    icon: ShieldCheck,
    title: 'Доступ и лимиты',
    text: 'Пароль на переход, срок действия и лимит кликов для каждой ссылки.',
  },
  {
    icon: LifeBuoy,
    title: 'Поддержка',
    text: 'Встроенный чат с обращениями и статусами, работает в реальном времени.',
  },
  {
    icon: Link2,
    title: 'Гостевой режим',
    text: 'Сокращайте ссылки без регистрации: управление хранится в браузере.',
  },
]

export function LandingPage() {
  const { isAuthenticated } = useAuth()
  const { language, setLanguage, tr } = useLanguage()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    let active = true
    publicApi
      .stats()
      .then((data) => {
        if (active) setStats(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="landing">
      <nav className="landing-nav">
        <Brand to="/" compact />
        <div className="landing-nav-links">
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
          {/* {isAuthenticated ? (
            <Link to="/app" className="btn btn-primary">
              {tr('В кабинет')}
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                {tr('Войти')}
              </Link>
              <Link to="/register" className="btn btn-primary">
                {tr('Создать аккаунт')}
              </Link>
            </>
          )} */}
        </div>
      </nav>

      <section className="landing-hero">
        <div>
          <h1 className="hero-title">
            {tr('Сокращение ссылок с')} <span className="gradient-text">{tr('аналитикой')}</span>{' '}
            {tr('переходов')}
          </h1>
          <p className="hero-subtitle">
            {tr(
              'Click.me сокращает длинные адреса, показывает переходы в реальном времени и помогает держать ссылки, группы и обращения в одном рабочем пространстве.',
            )}
          </p>
          <div className="hero-actions">
            {isAuthenticated ? (
              <Link to="/app" className="btn btn-primary btn-lg">
                {tr('Открыть кабинет')}
              </Link>
            ) : (
              <Link to="/register" className="btn btn-primary btn-lg">
                {tr('Зарегистрироваться')}
              </Link>
            )}
            {!isAuthenticated ? (
            <Link to="/login" className="btn btn-outline btn-lg">
              {tr('У меня есть аккаунт')}
            </Link>
            ) : (
             null 
            )}
          </div>
          <div className="hero-meta">
            <div className="hero-meta-item">
              <strong>{formatNumber(stats?.links)}</strong>
              <span>{tr(pluralize(stats?.links, ['ссылка', 'ссылки', 'ссылок']))}</span>
            </div>
            <div className="hero-meta-item">
              <strong>{formatNumber(stats?.clicks)}</strong>
              <span>{tr('переходов')}</span>
            </div>
            <div className="hero-meta-item">
              <strong>{formatNumber(stats?.users)}</strong>
              <span>
                {tr(pluralize(stats?.users, ['пользователь', 'пользователя', 'пользователей']))}
              </span>
            </div>
          </div>
        </div>
        <ShortenerPanel />
      </section>

      <section className="features">
        <h2 className="page-title">{tr('Всё для работы со ссылками')}</h2>
        <p className="page-description">{tr('Один сервис вместо множества инструментов')}</p>
        <div className="features-grid">
          {FEATURES.map((feature) => {
            const Icon = feature.icon
            return (
              <article className="feature-card" key={feature.title}>
                <span className="feature-icon">
                  <Icon size={20} />
                </span>
                <h3 className="feature-title">{tr(feature.title)}</h3>
                <p className="feature-text">{tr(feature.text)}</p>
              </article>
            )
          })}
        </div>
      </section>

      <footer className="landing-footer">
        <span>{tr('Click.me — сервис сокращения ссылок с аналитикой переходов')}</span>
      </footer>
    </div>
  )
}
