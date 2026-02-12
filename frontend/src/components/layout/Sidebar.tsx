import { NavLink } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';

interface NavItem { to: string; label: string; icon: string; }

const customerNav: NavItem[] = [
  { to: '/customer', label: 'Dashboard', icon: '📊' },
  { to: '/customer/apply-account', label: 'Apply Account', icon: '🏦' },
  { to: '/customer/accounts', label: 'My Accounts', icon: '💳' },
  { to: '/customer/deposit-withdraw', label: 'Deposit / Withdraw', icon: '💰' },
  { to: '/customer/apply-loan', label: 'Apply Loan', icon: '📝' },
  { to: '/customer/loans', label: 'Loan Status', icon: '📋' },
  { to: '/customer/apply-card', label: 'Apply Card', icon: '💎' },
  { to: '/customer/card-usage', label: 'Card Usage', icon: '🛒' },
  { to: '/customer/card-repayment', label: 'Card Repayment', icon: '🔄' },
];

const bankerNav: NavItem[] = [
  { to: '/banker', label: 'Dashboard', icon: '📊' },
  { to: '/banker/account-approvals', label: 'Account Approvals', icon: '🏦' },
  { to: '/banker/loan-approvals', label: 'Loan Approvals', icon: '📝' },
  { to: '/banker/card-approvals', label: 'Card Approvals', icon: '💳' },
  { to: '/banker/system-overview', label: 'System Overview', icon: '⚙️' },
];

export default function Sidebar() {
  const { user } = useAuth();
  const items = user?.role === 'BANKER' ? bankerNav : customerNav;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 text-white overflow-y-auto">
      <div className="flex h-16 items-center gap-2 px-6 border-b border-slate-700">
        <span className="text-2xl">🏛</span>
        <span className="text-lg font-bold tracking-tight">NestBank</span>
      </div>

      <nav className="mt-4 px-3 space-y-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/customer' || item.to === '/banker'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-primary-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <span className="text-lg">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
