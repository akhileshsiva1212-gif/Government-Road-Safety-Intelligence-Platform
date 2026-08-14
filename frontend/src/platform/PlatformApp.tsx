import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { Login } from './auth/Login'
import { RequireAuth } from './auth/RequireAuth'
import { FloatingAssistant } from './components/FloatingAssistant'
import { PlatformLayout } from './layout/PlatformLayout'
import './styles/platform.css'

// Lazy module bundles keep first paint fast (code splitting per module).
const HomePortal = lazy(() => import('./pages/home/HomePortal').then((m) => ({ default: m.HomePortal })))
const PreventShell = lazy(() => import('./pages/prevent/PreventShell').then((m) => ({ default: m.PreventShell })))

const fallback = <div className="flex h-64 items-center justify-center text-sm text-gov-muted">Loading module…</div>

/** GRSIP root: auth + browser routing + platform shell wrapping every module. */
export default function PlatformApp() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <PlatformLayout floatingSlot={<FloatingAssistant />} />
              </RequireAuth>
            }
          >
            <Route index element={<Suspense fallback={fallback}><HomePortal /></Suspense>} />
            <Route path="/prevent" element={<Suspense fallback={fallback}><PreventShell /></Suspense>} />
            <Route path="/monitor/*" element={<Suspense fallback={fallback}><MonitorRoutes /></Suspense>} />
            <Route path="/analyze/*" element={<Suspense fallback={fallback}><AnalyzeRoutes /></Suspense>} />
            <Route path="/respond/*" element={<Suspense fallback={fallback}><RespondRoutes /></Suspense>} />
            <Route path="/manage/*" element={<Suspense fallback={fallback}><ManageRoutes /></Suspense>} />
            <Route path="/improve/*" element={<Suspense fallback={fallback}><ImproveRoutes /></Suspense>} />
            <Route path="*" element={<Suspense fallback={fallback}><HomePortal /></Suspense>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

// Per-module sub-routers (lazy-loaded with their module bundle).
const MonitorRoutes = lazy(async () => {
  const m = await import('./pages/monitor/MonitorModule')
  return {
    default: () => (
      <Routes>
        <Route index element={<m.MonitorOverview />} />
        <Route path="road" element={<m.RoadMonitoring />} />
        <Route path="traffic" element={<m.TrafficMonitoring />} />
        <Route path="infrastructure" element={<m.InfrastructureMonitoring />} />
        <Route path="emergency" element={<m.EmergencyMonitoring />} />
        <Route path="environment" element={<m.EnvironmentMonitoring />} />
        <Route path="analytics" element={<m.MonitorAnalytics />} />
        <Route path="reports" element={<m.MonitorReports />} />
        <Route path="settings" element={<m.MonitorSettings />} />
      </Routes>
    ),
  }
})

const AnalyzeRoutes = lazy(async () => {
  const m = await import('./pages/analyze/AnalyzeModule')
  return {
    default: () => (
      <Routes>
        <Route index element={<m.AnalyzeOverview />} />
        <Route path="risk" element={<m.RiskAssessment />} />
        <Route path="blackspots" element={<m.BlackSpots />} />
        <Route path="predictions" element={<m.AiPredictions />} />
        <Route path="trends" element={<m.TrendAnalysis />} />
        <Route path="recommendations" element={<m.AiRecommendations />} />
        <Route path="reports" element={<m.SmartReports />} />
        <Route path="settings" element={<m.AnalyzeSettings />} />
      </Routes>
    ),
  }
})

const RespondRoutes = lazy(async () => {
  const m = await import('./pages/respond/RespondModule')
  return {
    default: () => (
      <Routes>
        <Route index element={<m.RespondOverview />} />
        <Route path="emergency" element={<m.EmergencyResponse />} />
        <Route path="complaints" element={<m.Complaints />} />
        <Route path="citizen" element={<m.CitizenEngagement />} />
        <Route path="workorders" element={<m.WorkOrders />} />
        <Route path="notifications" element={<m.NotificationCenter />} />
        <Route path="incidents" element={<m.Incidents />} />
        <Route path="analytics" element={<m.RespondAnalytics />} />
        <Route path="reports" element={<m.RespondReports />} />
        <Route path="settings" element={<m.RespondSettings />} />
      </Routes>
    ),
  }
})

const ManageRoutes = lazy(async () => {
  const m = await import('./pages/manage/ManageModule')
  return {
    default: () => (
      <Routes>
        <Route index element={<m.ManageOverview />} />
        <Route path="city" element={<m.CityDashboard />} />
        <Route path="departments" element={<m.Departments />} />
        <Route path="fleet" element={<m.Fleet />} />
        <Route path="assets" element={<m.Assets />} />
        <Route path="users" element={<m.Users />} />
        <Route path="analytics" element={<m.ManageAnalytics />} />
        <Route path="settings" element={<m.ManageSettings />} />
      </Routes>
    ),
  }
})

const ImproveRoutes = lazy(async () => {
  const m = await import('./pages/improve/ImproveModule')
  return {
    default: () => (
      <Routes>
        <Route index element={<m.ImproveOverview />} />
        <Route path="performance" element={<m.Performance />} />
        <Route path="budget" element={<m.Budget />} />
        <Route path="safety-score" element={<m.SafetyScore />} />
        <Route path="policy" element={<m.PolicyInsights />} />
        <Route path="timeline" element={<m.ImprovementTimeline />} />
        <Route path="kpi" element={<m.KpiReports />} />
      </Routes>
    ),
  }
})
