import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import { CUSTOMER_LOGIN, BANKER_LOGIN } from '../../graphql/auth';

type Tab = 'customer' | 'banker';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('customer');
  const [error, setError] = useState('');

  // ── Customer form state ──
  const [custEmail, setCustEmail] = useState('');
  const [custDob, setCustDob] = useState('');

  // ── Banker form state ──
  const [bankerMobile, setBankerMobile] = useState('');
  const [bankerPassword, setBankerPassword] = useState('');

  const [customerLogin, { loading: custLoading }] = useMutation(CUSTOMER_LOGIN);
  const [bankerLogin, { loading: bankerLoading }] = useMutation(BANKER_LOGIN);

  const loading = custLoading || bankerLoading;

  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Client-side dd-mm-yyyy format check
    if (!/^\d{2}-\d{2}-\d{4}$/.test(custDob)) {
      setError('Date of birth must be in dd-mm-yyyy format');
      return;
    }

    try {
      const { data } = await customerLogin({
        variables: { input: { email: custEmail, dateOfBirth: custDob } },
      });
      const res = data.customerLogin;
      login(res.token, {
        sub: res.id,
        role: res.role,
        email: res.email,
        customerId: res.customerId,
        name: res.name,
      });
      navigate('/customer');
    } catch (err: any) {
      setError(
        err?.graphQLErrors?.[0]?.message ||
          err?.message ||
          'Login failed. Please try again.',
      );
    }
  };

  const handleBankerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await bankerLogin({
        variables: { input: { mobileNumber: bankerMobile, password: bankerPassword } },
      });
      const res = data.bankerLogin;
      login(res.token, {
        sub: res.id,
        role: res.role,
        name: res.name,
      });
      navigate('/banker');
    } catch (err: any) {
      setError(
        err?.graphQLErrors?.[0]?.message ||
          err?.message ||
          'Login failed. Please try again.',
      );
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-600 to-primary-900 px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <span className="text-5xl">🏛</span>
          <h1 className="text-3xl font-bold text-white mt-4">NestBank</h1>
          <p className="text-primary-200 mt-1">Banking Microservices Platform</p>
        </div>

        <div className="card">
          {/* Tabs */}
          <div className="flex border-b border-slate-200 mb-6">
            <button
              onClick={() => { setTab('customer'); setError(''); }}
              className={`flex-1 pb-3 text-sm font-medium border-b-2 transition-colors ${
                tab === 'customer'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              Customer Login
            </button>
            <button
              onClick={() => { setTab('banker'); setError(''); }}
              className={`flex-1 pb-3 text-sm font-medium border-b-2 transition-colors ${
                tab === 'banker'
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              Banker Login
            </button>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* ── Customer Login Form ── */}
          {tab === 'customer' && (
            <form onSubmit={handleCustomerLogin} className="space-y-4">
              <div>
                <label className="label">Email</label>
                <input
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={custEmail}
                  onChange={(e) => setCustEmail(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">Date of Birth</label>
                <input
                  type="text"
                  className="input"
                  placeholder="dd-mm-yyyy"
                  value={custDob}
                  onChange={(e) => setCustDob(e.target.value)}
                  required
                  maxLength={10}
                />
                <p className="text-xs text-slate-400 mt-1">Format: dd-mm-yyyy</p>
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Signing in…' : 'Sign In as Customer'}
              </button>
            </form>
          )}

          {/* ── Banker Login Form ── */}
          {tab === 'banker' && (
            <form onSubmit={handleBankerLogin} className="space-y-4">
              <div>
                <label className="label">Mobile Number</label>
                <input
                  type="text"
                  className="input"
                  placeholder="+1234567890"
                  value={bankerMobile}
                  onChange={(e) => setBankerMobile(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">Password</label>
                <input
                  type="password"
                  className="input"
                  placeholder="••••••••"
                  value={bankerPassword}
                  onChange={(e) => setBankerPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Signing in…' : 'Sign In as Banker'}
              </button>
              <p className="text-center text-xs text-slate-400">
                <Link to="/banker/register" className="text-primary-600 hover:underline">
                  Register as Banker
                </Link>
              </p>
            </form>
          )}

          {/* Apply link */}
          <div className="mt-6 pt-4 border-t border-slate-200 text-center">
            <p className="text-sm text-slate-500">
              Don't have an account?{' '}
              <Link to="/apply" className="text-primary-600 font-medium hover:underline">
                Apply for an Account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
