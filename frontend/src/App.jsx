import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import AppLayout from './components/AppLayout'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider, useAuth } from './context/AuthContext'
import DashboardPage from './pages/DashboardPage'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import NutritionPage from './pages/NutritionPage'
import LifestylePage from './pages/LifestylePage'
import PreventivePlanPage from './pages/PreventivePlanPage'
import ProfileSetupPage from './pages/ProfileSetupPage'
import RegisterPage from './pages/RegisterPage'
import RiskAssessmentPage from './pages/RiskAssessmentPage'
import RiskResultPage from './pages/RiskResultPage'
import SleepStressPage from './pages/SleepStressPage'
import BreathingPage from './pages/BreathingPage'
import MeditationPage from './pages/MeditationPage'
import MindfulnessPage from './pages/MindfulnessPage'
import BedtimeRelaxationPage from './pages/BedtimeRelaxationPage'
import RelaxationPage from './pages/RelaxationPage'
import MemoryMatchPage from './pages/MemoryMatchPage'
import MenstrualTrackingPage from './pages/MenstrualTrackingPage'
import SymptomTrackingPage from './pages/SymptomTrackingPage'
import HealthTimelinePage from './pages/HealthTimelinePage'
import ProgressPage from './pages/ProgressPage'
import GoalsPage from './pages/GoalsPage'
import GoalEditorPage from './pages/GoalEditorPage'
import AdaptivePlanPage from './pages/AdaptivePlanPage'
import AdaptationHistoryPage from './pages/AdaptationHistoryPage'
import ReportsPage from './pages/ReportsPage'
import './App.css'

function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <AppLayout />
    </ProtectedRoute>
  )
}

function AppRoutes() {
  const { isAuthenticated, user } = useAuth()
  const postAuthRoute = user?.hasProfile ? '/dashboard' : '/profile-setup'

  return (
    <Routes>
      {/* Public routes — no sidebar */}
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to={postAuthRoute} replace /> : <LoginPage />}
      />
      <Route
        path="/register"
        element={isAuthenticated ? <Navigate to={postAuthRoute} replace /> : <RegisterPage />}
      />
      <Route
        path="/profile-setup"
        element={
          <ProtectedRoute>
            <ProfileSetupPage />
          </ProtectedRoute>
        }
      />

      {/* Authenticated routes — all share AppLayout sidebar */}
      <Route element={<ProtectedLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/risk-assessment" element={<RiskAssessmentPage />} />
        <Route path="/risk-result" element={<RiskResultPage />} />
        <Route path="/nutrition" element={<NutritionPage />} />
        <Route path="/lifestyle" element={<LifestylePage />} />
        <Route path="/preventive-plan" element={<PreventivePlanPage />} />
        <Route path="/sleep-stress" element={<SleepStressPage />} />
        <Route path="/relaxation" element={<RelaxationPage />} />
        <Route path="/relaxation/breathing" element={<BreathingPage />} />
        <Route path="/relaxation/meditation" element={<MeditationPage />} />
        <Route path="/relaxation/mindfulness" element={<MindfulnessPage />} />
        <Route path="/relaxation/bedtime" element={<BedtimeRelaxationPage />} />
        <Route path="/relaxation/memory" element={<MemoryMatchPage />} />
        <Route path="/menstrual-tracking" element={<MenstrualTrackingPage />} />
        <Route path="/symptom-tracking" element={<SymptomTrackingPage />} />
        <Route path="/health-timeline" element={<HealthTimelinePage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/goals/:id" element={<GoalEditorPage />} />
        <Route path="/adaptive-plan" element={<AdaptivePlanPage />} />
        <Route path="/adaptation-history" element={<AdaptationHistoryPage />} />
        <Route path="/reports" element={<ReportsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
