import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './features/auth/context/AuthProvider.jsx'
import { LoginPage } from './features/auth/pages/LoginPage.jsx'
import { RegisterPage } from './features/auth/pages/RegisterPage.jsx'
import { ResidentHomePage } from './features/requests/pages/ResidentHomePage.jsx'
import { AdminDashboardPage } from './features/admin/pages/AdminDashboardPage.jsx'
import { AdminRoomPage } from './features/admin/pages/AdminRoomPage.jsx'
import { AdminResidencePage } from './features/admin/pages/AdminResidencePage.jsx'
import { ProtectedRoute } from './shared/components/ProtectedRoute.jsx'
import './features/requests/pages/resident-home.css'

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/account"
            element={(
              <ProtectedRoute requiredRole="Resident">
                <ResidentHomePage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="/admin"
            element={(
              <ProtectedRoute requiredRole="Admin">
                <AdminDashboardPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="/admin/rooms/:roomNumber"
            element={(
              <ProtectedRoute requiredRole="Admin">
                <AdminRoomPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="/admin/residence"
            element={(
              <ProtectedRoute requiredRole="Admin">
                <AdminResidencePage />
              </ProtectedRoute>
            )}
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
