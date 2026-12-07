import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  FolderKanban,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  LogOut,
  Menu,
  Ticket,
  UserRound,
  Users,
  Languages,
} from 'lucide-react'
import * as usersApi from '../../api/users'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { NotificationMenu } from '../../features/notifications/NotificationMenu'
import { useSupportUnread } from '../../features/support/useSupportUnread'
import { Brand } from '../ui/Brand'
import { Avatar, IconButton } from '../ui/primitives'
import { ThemeToggle } from '../ui/ThemeToggle'
import { displayName } from '../../utils/format'

const MAIN_NAV = [
  { to: '/app', label: 'Обзор', icon: LayoutDashboard, end: true },
  { to: '/app/links', label: 'Ссылки', icon: Link2 },
  { to: '/app/groups', label: 'Группы', icon: FolderKanban },
  { to: '/app/analytics', label: 'Аналитика', icon: BarChart3 },
  { to: '/app/support', label: 'Поддержка', icon: LifeBuoy, badge: 'support' },
  { to: '/app/profile', label: 'Профиль', icon: UserRound },
]

const ADMIN_NAV = [
  { to: '/admin', label: 'Обзор', icon: LayoutDashboard, end: true },
  { to: '/admin/links', label: 'Все ссылки', icon: Link2 },
  { to: '/admin/analytics', label: 'Аналитика', icon: BarChart3 },
  { to: '/admin/users', label: 'Пользователи', icon: Users },
  { to: '/admin/tickets', label: 'Обращения', icon: Ticket, badge: 'adminTickets' },
  { to: '/admin/profile', label: 'Профиль', icon: UserRound },
]

const PAGE_TITLES = [
  { prefix: '/admin/tickets', title: 'Обращения' },
  { prefix: '/admin/users', title: 'Пользователи' },
  { prefix: '/admin/links/', title: 'Детали ссылки' },
  { prefix: '/admin/links', title: 'Все ссылки' },
  { prefix: '/admin/analytics', title: 'Аналитика' },
  { prefix: '/admin/profile', title: 'Профиль' },
  { prefix: '/admin', title: 'Админ-панель' },
  { prefix: '/app/links/', title: 'Детали ссылки' },
  { prefix: '/app/links', title: 'Ссылки' },
  { prefix: '/app/groups', title: 'Группы' },
  { prefix: '/app/analytics', title: 'Аналитика' },
  { prefix: '/app/support', title: 'Поддержка' },
  { prefix: '/app/profile', title: 'Профиль' },
  { prefix: '/app', title: 'Обзор' },
]

const resolveTitle = (pathname) =>
  PAGE_TITLES.find((item) => pathname.startsWith(item.prefix))?.title || 'Click.me'

export function AppLayout() {
  const { user, isAdmin, logout, patchUser } = useAuth()
  const { language, setLanguage, tr } = useLanguage()
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const supportUnread = useSupportUnread()

  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  const handleLogout = async () => {
    await logout()
    navigate('/', { replace: true })
  }

  const handleLanguageToggle = async () => {
    const next = language === 'ru' ? 'en' : 'ru'
    setLanguage(next)
    patchUser({ settings: { ...(user?.settings || {}), language: next } })
    try {
      const profile = await usersApi.updateSettings({ language: next })
      patchUser(profile)
    } catch {
      // The interface language still changes locally even if saving fails.
    }
  }

  const renderNav = (items) =>
    items.map((item) => {
      const Icon = item.icon
      const badgeValue =
        item.badge === 'support'
          ? supportUnread
          : item.badge === 'adminTickets' && isAdmin
            ? supportUnread
            : 0
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
        >
          <Icon size={18} />
          <span>{tr(item.label)}</span>
          {badgeValue > 0 ? <span className="nav-count">{badgeValue}</span> : null}
        </NavLink>
      )
    })

  return (
    <div className="app-shell">
      {sidebarOpen ? (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      ) : null}

      <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'}>
        <Brand to={isAdmin ? '/admin' : '/app'} compact />
        <nav className="sidebar-nav">
          {isAdmin ? (
            <>
              <span className="nav-section">{tr('Администрирование')}</span>
              {renderNav(ADMIN_NAV)}
            </>
          ) : (
            <>
              <span className="nav-section">{tr('Рабочее пространство')}</span>
              {renderNav(MAIN_NAV)}
            </>
          )}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <Avatar name={displayName(user)} src={user?.avatarUrl} size={36} />
            <div className="grow">
              <div className="sidebar-user-name">{displayName(user)}</div>
              <div className="sidebar-user-email">{user?.email}</div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
            <LogOut size={16} />
            {tr('Выйти')}
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="row">
            <IconButton
              label={tr('Меню')}
              className="sidebar-toggle"
              onClick={() => setSidebarOpen((previous) => !previous)}
            >
              <Menu size={18} />
            </IconButton>
            <span className="topbar-title">{tr(resolveTitle(location.pathname))}</span>
          </div>
          <div className="topbar-actions">
            <Link to="/" className="btn btn-ghost btn-sm desktop-only">
              {tr('На главную')}
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleLanguageToggle}
              title={language === 'ru' ? 'Switch to English' : 'Переключить на русский'}
            >
              <Languages size={16} />
              {language.toUpperCase()}
            </button>
            <ThemeToggle />
            <NotificationMenu />
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
