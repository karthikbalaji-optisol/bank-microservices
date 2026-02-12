import { useState, useEffect } from 'react';
import { useMutation, useSubscription } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Toast from '../../components/ui/Toast';
import { REQUEST_ACCOUNT } from '../../graphql/accounts';
import { ACCOUNT_REQUEST_UPDATED } from '../../graphql/subscriptions';

type AccountType = 'SAVINGS' | 'CHECKING' | 'BUSINESS';

interface FormState {
  accountType: AccountType;
  initialDeposit: number;
  currency: string;
}

export default function ApplyAccount() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';

  const [form, setForm] = useState<FormState>({
    accountType: 'SAVINGS',
    initialDeposit: 0,
    currency: 'USD',
  });

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning' } | null>(null);

  const [requestAccount, { loading, error, data }] = useMutation(REQUEST_ACCOUNT);

  // ── Real-time account request subscription ──
  const { data: subData } = useSubscription(ACCOUNT_REQUEST_UPDATED, {
    variables: { customerId },
    skip: !customerId,
  });

  useEffect(() => {
    if (subData?.accountRequestUpdated) {
      const req = subData.accountRequestUpdated;
      const type = req.status === 'APPROVED' ? 'success' : 'warning';
      setToast({
        message: `Account request ${req.requestNumber} has been ${req.status.toLowerCase()}!`,
        type,
      });
    }
  }, [subData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestAccount({
      variables: {
        input: {
          customerId,
          accountType: form.accountType,
          initialDeposit: form.initialDeposit,
          currency: form.currency,
        },
      },
    });
  };

  const successData = data?.requestAccount;

  return (
    <div className="space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}
      <h1 className="text-2xl font-bold text-slate-900">Apply for Account</h1>

      {successData ? (
        <div className="card bg-emerald-50 border-emerald-200">
          <h2 className="text-lg font-semibold text-emerald-800 mb-2">Request Submitted</h2>
          <p className="text-emerald-700 text-sm">
            Your account request has been submitted. Request number: <strong>{successData.requestNumber}</strong>
          </p>
          <p className="text-emerald-600 text-xs mt-2">Status: {successData.status}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card max-w-md space-y-4">
          <ErrorMessage error={error} />

          <div>
            <label className="label">Account Type</label>
            <select
              className="input"
              value={form.accountType}
              onChange={(e) => setForm((f) => ({ ...f, accountType: e.target.value as AccountType }))}
            >
              <option value="SAVINGS">Savings</option>
              <option value="CHECKING">Checking</option>
              <option value="BUSINESS">Business</option>
            </select>
          </div>

          <div>
            <label className="label">Initial Deposit</label>
            <input
              type="number"
              className="input"
              min={0}
              step={0.01}
              value={form.initialDeposit}
              onChange={(e) => setForm((f) => ({ ...f, initialDeposit: parseFloat(e.target.value) || 0 }))}
            />
          </div>

          <div>
            <label className="label">Currency</label>
            <input
              type="text"
              className="input"
              value={form.currency}
              onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
              placeholder="USD"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? 'Submitting…' : 'Submit Request'}
          </button>
        </form>
      )}
    </div>
  );
}
