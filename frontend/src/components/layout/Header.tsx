import { useAuth } from '../../auth/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
      <div />
      <div className="flex items-center gap-4">
        <div className="text-right">
          <p className="text-sm font-medium text-slate-700">{user?.email}</p>
          <p className="text-xs text-slate-400">{user?.role}</p>
        </div>
        <div className="h-9 w-9 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-sm font-bold">
          {user?.email?.charAt(0).toUpperCase() || 'U'}
        </div>
        <button onClick={handleLogout} className="text-sm text-slate-500 hover:text-red-600 transition-colors">
          Logout
        </button>
      </div>
    </header>
  );
}
