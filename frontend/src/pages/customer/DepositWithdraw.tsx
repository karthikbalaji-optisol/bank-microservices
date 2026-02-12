import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import { formatCurrency } from '../../utils/formatters';
import { GET_ACCOUNTS_BY_CUSTOMER, DEPOSIT, WITHDRAW } from '../../graphql/accounts';

interface Account {
  id: string;
  accountNumber: string;
  accountType: string;
  status: string;
  balance: number;
  currency: string;
}

type Tab = 'deposit' | 'withdraw';

export default function DepositWithdraw() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';

  const [tab, setTab] = useState<Tab>('deposit');
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data, loading, error } = useQuery(GET_ACCOUNTS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const [deposit, { loading: depositLoading }] = useMutation(DEPOSIT, {
    onCompleted: (res) => {
      setMessage({ type: 'success', text: `Deposit successful. New balance: ${formatCurrency(res.deposit.balance)}` });
      setAmount('');
    },
    onError: (err) => setMessage({ type: 'error', text: err.message }),
  });

  const [withdraw, { loading: withdrawLoading }] = useMutation(WITHDRAW, {
    onCompleted: (res) => {
      setMessage({ type: 'success', text: `Withdrawal successful. New balance: ${formatCurrency(res.withdraw.balance)}` });
      setAmount('');
    },
    onError: (err) => setMessage({ type: 'error', text: err.message }),
  });

  const accounts: Account[] = data?.accountsByCustomer ?? [];
  const activeAccounts = accounts.filter((a) => a.status === 'ACTIVE');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const numAmount = parseFloat(amount);
    if (!accountId || isNaN(numAmount) || numAmount <= 0) {
      setMessage({ type: 'error', text: 'Please select an account and enter a valid amount.' });
      return;
    }
    if (tab === 'deposit') {
      await deposit({ variables: { input: { accountId, amount: numAmount } } });
    } else {
      await withdraw({ variables: { input: { accountId, amount: numAmount } } });
    }
  };

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Deposit / Withdraw</h1>

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          className={`px-4 py-2 rounded-lg font-medium ${tab === 'deposit' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => { setTab('deposit'); setMessage(null); }}
        >
          Deposit
        </button>
        <button
          type="button"
          className={`px-4 py-2 rounded-lg font-medium ${tab === 'withdraw' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => { setTab('withdraw'); setMessage(null); }}
        >
          Withdraw
        </button>
      </div>

      {activeAccounts.length === 0 ? (
        <p className="text-slate-500 text-sm">No active accounts. Please activate an account first.</p>
      ) : (
        <form onSubmit={handleSubmit} className="card max-w-md space-y-4">
          <ErrorMessage error={message?.type === 'error' ? message.text : null} />
          {message?.type === 'success' && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-700">
              {message.text}
            </div>
          )}

          <div>
            <label className="label">Account</label>
            <select
              className="input"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              required
            >
              <option value="">Select account</option>
              {activeAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.accountNumber} ({a.accountType}) - {formatCurrency(a.balance, a.currency)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Amount</label>
            <input
              type="number"
              className="input"
              min={0.01}
              step={0.01}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              required
            />
          </div>

          <button type="submit" disabled={depositLoading || withdrawLoading} className="btn-primary">
            {depositLoading || withdrawLoading ? 'Processing…' : tab === 'deposit' ? 'Deposit' : 'Withdraw'}
          </button>
        </form>
      )}
    </div>
  );
}
