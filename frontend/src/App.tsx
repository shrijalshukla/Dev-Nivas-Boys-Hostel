import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';

// Login Pages
import { LoginSelectionPage } from './pages/LoginSelectionPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { UserCommonLoginPage } from './pages/UserCommonLoginPage';
import { UserPersonalLoginPage } from './pages/UserPersonalLoginPage';
import { GuardianLoginPage } from './pages/GuardianLoginPage';

// Admin Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { StudentsListPage } from './pages/admin/StudentsListPage';
import { AddStudentPage } from './pages/admin/AddStudentPage';
import { StudentProfilePage } from './pages/admin/StudentProfilePage';
import { RoomsAllocationPage } from './pages/admin/RoomsAllocationPage';
import { RentFeesPage } from './pages/admin/RentFeesPage';
import { SecurityDepositsPage } from './pages/admin/SecurityDepositsPage';
import { ReceiptsListPage } from './pages/admin/ReceiptsListPage';
import { ExpensesPage } from './pages/admin/ExpensesPage';
import { EmployeesPage } from './pages/admin/EmployeesPage';
import { FinesPage } from './pages/admin/FinesPage';
import { NoticesPollsPage } from './pages/admin/NoticesPollsPage';
import { ComplaintsPage } from './pages/admin/ComplaintsPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { AIExpenseIntelligencePage } from './pages/admin/AIExpenseIntelligencePage';
import { AttendanceAdminPage } from './pages/admin/AttendanceAdminPage';

// Student Pages
import { StudentDashboardPage } from './pages/student/StudentDashboardPage';
import { StudentProfilePage as StudentOwnProfilePage } from './pages/student/StudentProfilePage';
import { StudentRoomPage } from './pages/student/StudentRoomPage';
import { StudentFeesReceiptsPage } from './pages/student/StudentFeesReceiptsPage';
import { StudentNoticesPage } from './pages/student/StudentNoticesPage';
import { StudentPollsPage } from './pages/student/StudentPollsPage';
import { StudentComplaintsPage } from './pages/student/StudentComplaintsPage';
import { StudentDirectoryPage } from './pages/student/StudentDirectoryPage';
import { StudentAttendancePage } from './pages/student/StudentAttendancePage';
import { GuardianPortalPage } from './pages/guardian/GuardianPortalPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode; requiredRole?: 'ADMIN' | 'STUDENT' | 'GUARDIAN' }> = ({
  children,
  requiredRole
}) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="p-8 text-center text-slate-500 font-medium">Verifying Session Security...</div>;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    const fallback =
      user.role === 'ADMIN'
        ? '/admin/dashboard'
        : user.role === 'GUARDIAN'
        ? '/guardian/portal'
        : '/student/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Login Routes */}
          <Route path="/" element={<LoginSelectionPage />} />
          <Route path="/admin-login" element={<AdminLoginPage />} />
          <Route path="/user-login" element={<UserPersonalLoginPage />} />
          <Route path="/user-common-login" element={<UserCommonLoginPage />} />
          <Route path="/user-personal-login" element={<UserPersonalLoginPage />} />
          <Route path="/guardian-login" element={<GuardianLoginPage />} />

          {/* Admin Protected Routes */}
          <Route path="/admin/dashboard" element={<ProtectedRoute requiredRole="ADMIN"><AdminDashboardPage /></ProtectedRoute>} />
          <Route path="/admin/students" element={<ProtectedRoute requiredRole="ADMIN"><StudentsListPage /></ProtectedRoute>} />
          <Route path="/admin/students/add" element={<ProtectedRoute requiredRole="ADMIN"><AddStudentPage /></ProtectedRoute>} />
          <Route path="/admin/students/:id" element={<ProtectedRoute requiredRole="ADMIN"><StudentProfilePage /></ProtectedRoute>} />
          <Route path="/admin/rooms" element={<ProtectedRoute requiredRole="ADMIN"><RoomsAllocationPage /></ProtectedRoute>} />
          <Route path="/admin/rent-fees" element={<ProtectedRoute requiredRole="ADMIN"><RentFeesPage /></ProtectedRoute>} />
          <Route path="/admin/security-deposits" element={<ProtectedRoute requiredRole="ADMIN"><SecurityDepositsPage /></ProtectedRoute>} />
          <Route path="/admin/receipts" element={<ProtectedRoute requiredRole="ADMIN"><ReceiptsListPage /></ProtectedRoute>} />
          <Route path="/admin/expenses" element={<ProtectedRoute requiredRole="ADMIN"><ExpensesPage /></ProtectedRoute>} />
          <Route path="/admin/employees" element={<ProtectedRoute requiredRole="ADMIN"><EmployeesPage /></ProtectedRoute>} />
          <Route path="/admin/fines" element={<ProtectedRoute requiredRole="ADMIN"><FinesPage /></ProtectedRoute>} />
          <Route path="/admin/notices-polls" element={<ProtectedRoute requiredRole="ADMIN"><NoticesPollsPage /></ProtectedRoute>} />
          <Route path="/admin/complaints" element={<ProtectedRoute requiredRole="ADMIN"><ComplaintsPage /></ProtectedRoute>} />
          <Route path="/admin/reports" element={<ProtectedRoute requiredRole="ADMIN"><ReportsPage /></ProtectedRoute>} />
          <Route path="/admin/settings" element={<ProtectedRoute requiredRole="ADMIN"><SettingsPage /></ProtectedRoute>} />
          <Route path="/admin/ai-expense" element={<ProtectedRoute requiredRole="ADMIN"><AIExpenseIntelligencePage /></ProtectedRoute>} />
          <Route path="/admin/attendance" element={<ProtectedRoute requiredRole="ADMIN"><AttendanceAdminPage /></ProtectedRoute>} />

          {/* Student Protected Routes */}
          <Route path="/student/dashboard" element={<ProtectedRoute requiredRole="STUDENT"><StudentDashboardPage /></ProtectedRoute>} />
          <Route path="/student/profile" element={<ProtectedRoute requiredRole="STUDENT"><StudentOwnProfilePage /></ProtectedRoute>} />
          <Route path="/student/room" element={<ProtectedRoute requiredRole="STUDENT"><StudentRoomPage /></ProtectedRoute>} />
          <Route path="/student/fees-receipts" element={<ProtectedRoute requiredRole="STUDENT"><StudentFeesReceiptsPage /></ProtectedRoute>} />
          <Route path="/student/notices" element={<ProtectedRoute requiredRole="STUDENT"><StudentNoticesPage /></ProtectedRoute>} />
          <Route path="/student/polls" element={<ProtectedRoute requiredRole="STUDENT"><StudentPollsPage /></ProtectedRoute>} />
          <Route path="/student/complaints" element={<ProtectedRoute requiredRole="STUDENT"><StudentComplaintsPage /></ProtectedRoute>} />
          <Route path="/student/directory" element={<ProtectedRoute requiredRole="STUDENT"><StudentDirectoryPage /></ProtectedRoute>} />
          <Route path="/student/attendance" element={<ProtectedRoute requiredRole="STUDENT"><StudentAttendancePage /></ProtectedRoute>} />

          {/* Guardian Protected Route */}
          <Route path="/guardian/portal" element={<ProtectedRoute requiredRole="GUARDIAN"><GuardianPortalPage /></ProtectedRoute>} />

          {/* Fallback Catch-All */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
