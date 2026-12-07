import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AuthLayout } from '../shared/layout/AuthLayout'
import { AppLayout } from '../shared/layout/AppLayout'
import { GuestOnly, RequireAdmin, RequireAuth } from '../shared/layout/guards'
import { Spinner } from '../shared/ui/primitives'

const lazyPage = (loader, exportName) =>
  lazy(() => loader().then((module) => ({ default: module[exportName] })))

const LandingPage = lazyPage(() => import('../pages/LandingPage'), 'LandingPage')
const LoginPage = lazyPage(() => import('../pages/auth/LoginPage'), 'LoginPage')
const RegisterPage = lazyPage(() => import('../pages/auth/RegisterPage'), 'RegisterPage')
const ForgotPasswordPage = lazyPage(
  () => import('../pages/auth/ForgotPasswordPage'),
  'ForgotPasswordPage'
)
const ResetPasswordPage = lazyPage(
  () => import('../pages/auth/ResetPasswordPage'),
  'ResetPasswordPage'
)
const DashboardPage = lazyPage(() => import('../pages/DashboardPage'), 'DashboardPage')
const LinksPage = lazyPage(() => import('../pages/LinksPage'), 'LinksPage')
const LinkDetailsPage = lazyPage(() => import('../pages/LinkDetailsPage'), 'LinkDetailsPage')
const GroupsPage = lazyPage(() => import('../pages/GroupsPage'), 'GroupsPage')
const AnalyticsPage = lazyPage(() => import('../pages/AnalyticsPage'), 'AnalyticsPage')
const SupportPage = lazyPage(() => import('../pages/SupportPage'), 'SupportPage')
const ProfilePage = lazyPage(() => import('../pages/ProfilePage'), 'ProfilePage')
const AdminOverviewPage = lazyPage(
  () => import('../pages/admin/AdminOverviewPage'),
  'AdminOverviewPage'
)
const AdminUsersPage = lazyPage(() => import('../pages/admin/AdminUsersPage'), 'AdminUsersPage')
const AdminTicketsPage = lazyPage(
  () => import('../pages/admin/AdminTicketsPage'),
  'AdminTicketsPage'
)
const AdminAnalyticsPage = lazyPage(
  () => import('../pages/admin/AdminAnalyticsPage'),
  'AdminAnalyticsPage'
)
const NotFoundPage = lazyPage(() => import('../pages/NotFoundPage'), 'NotFoundPage')

export function AppRouter() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />

        <Route element={<GuestOnly />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/app" element={<DashboardPage />} />
            <Route path="/app/links" element={<LinksPage />} />
            <Route path="/app/links/:id" element={<LinkDetailsPage />} />
            <Route path="/app/groups" element={<GroupsPage />} />
            <Route path="/app/analytics" element={<AnalyticsPage />} />
            <Route path="/app/support" element={<SupportPage />} />
            <Route path="/app/support/:ticketId" element={<SupportPage />} />
            <Route path="/app/profile" element={<ProfilePage />} />
            <Route path="/app/*" element={<NotFoundPage />} />

            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminOverviewPage />} />
              <Route path="/admin/links" element={<LinksPage />} />
              <Route path="/admin/links/:id" element={<LinkDetailsPage />} />
              <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/tickets" element={<AdminTicketsPage />} />
              <Route path="/admin/tickets/:ticketId" element={<AdminTicketsPage />} />
              <Route path="/admin/profile" element={<ProfilePage />} />
              <Route path="/admin/*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
