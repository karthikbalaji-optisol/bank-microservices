import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import ProtectedRoute from './auth/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';

// Auth
import LoginPage from './pages/auth/LoginPage';
import ApplyAccountPublic from './pages/auth/ApplyAccountPublic';
import BankerRegister from './pages/auth/BankerRegister';

// Customer
import CustomerDashboard from './pages/customer/CustomerDashboard';
import ApplyAccount from './pages/customer/ApplyAccount';
import AccountDetails from './pages/customer/AccountDetails';
import DepositWithdraw from './pages/customer/DepositWithdraw';
import ApplyLoan from './pages/customer/ApplyLoan';
import LoanStatus from './pages/customer/LoanStatus';
import ApplyCard from './pages/customer/ApplyCard';
import CardUsage from './pages/customer/CardUsage';
import CardRepayment from './pages/customer/CardRepayment';

// Banker
import BankerDashboard from './pages/banker/BankerDashboard';
import AccountApprovals from './pages/banker/AccountApprovals';
import LoanApprovals from './pages/banker/LoanApprovals';
import CardApprovals from './pages/banker/CardApprovals';
import SystemOverview from './pages/banker/SystemOverview';

function RootRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={user?.role === 'BANKER' ? '/banker' : '/customer'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/apply" element={<ApplyAccountPublic />} />
        <Route path="/banker/register" element={<BankerRegister />} />

        {/* Root redirect */}
        <Route path="/" element={<RootRedirect />} />

        {/* Customer routes */}
        <Route
          path="/customer"
          element={
            <ProtectedRoute requiredRole="CUSTOMER">
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<CustomerDashboard />} />
          <Route path="apply-account" element={<ApplyAccount />} />
          <Route path="accounts" element={<AccountDetails />} />
          <Route path="deposit-withdraw" element={<DepositWithdraw />} />
          <Route path="apply-loan" element={<ApplyLoan />} />
          <Route path="loans" element={<LoanStatus />} />
          <Route path="apply-card" element={<ApplyCard />} />
          <Route path="card-usage" element={<CardUsage />} />
          <Route path="card-repayment" element={<CardRepayment />} />
        </Route>

        {/* Banker routes */}
        <Route
          path="/banker"
          element={
            <ProtectedRoute requiredRole="BANKER">
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<BankerDashboard />} />
          <Route path="account-approvals" element={<AccountApprovals />} />
          <Route path="loan-approvals" element={<LoanApprovals />} />
          <Route path="card-approvals" element={<CardApprovals />} />
          <Route path="system-overview" element={<SystemOverview />} />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
