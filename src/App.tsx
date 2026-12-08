import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ConfigNotice } from './components/ConfigNotice'
import { Layout } from './components/Layout'
import { LoadingScreen } from './components/LoadingScreen'
import { OnboardingGate } from './components/OnboardingGate'
import { SeedGate } from './components/SeedGate'
import { AuthProvider, useAuth } from './context/AuthContext'
import { RestTimerProvider } from './context/RestTimerContext'
import { ToastProvider } from './context/ToastContext'
import { isSupabaseConfigured } from './lib/supabase'
import { AuthView } from './pages/AuthView'
import { CalendarPage } from './pages/CalendarPage'
import { HistoryPage } from './pages/HistoryPage'
import { RoutineEditorPage } from './pages/RoutineEditorPage'
import { RoutinesPage } from './pages/RoutinesPage'
import { SetPasswordView } from './pages/SetPasswordView'
import { TrainPage } from './pages/TrainPage'

function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<TrainPage />} />
        <Route path="calendario" element={<CalendarPage />} />
        <Route path="rutinas" element={<RoutinesPage />} />
        <Route path="rutinas/nueva" element={<RoutineEditorPage />} />
        <Route path="rutinas/:id" element={<RoutineEditorPage />} />
        <Route path="historial" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

function Root() {
  const { session, loading, requiresPasswordSetup } = useAuth()

  if (!isSupabaseConfigured) return <ConfigNotice />
  if (loading) return <LoadingScreen message="Comprobando sesión…" />

  // Invitación o recuperación: nada más hasta que defina su contraseña.
  if (requiresPasswordSetup) return <SetPasswordView />

  if (!session) return <AuthView />

  return (
    <SeedGate>
      <OnboardingGate>
        <AppRoutes />
      </OnboardingGate>
    </SeedGate>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <RestTimerProvider>
            <Root />
          </RestTimerProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
