import { useState, useEffect } from 'react';
import { useQuery, useSubscription } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import StatCard from '../../components/ui/StatCard';
import Toast from '../../components/ui/Toast';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { GET_ACCOUNTS_BY_CUSTOMER } from '../../graphql/accounts';
import { GET_LOANS_BY_CUSTOMER } from '../../graphql/loans';
import { GET_CARDS_BY_CUSTOMER } from '../../graphql/cards';
import {
  ACCOUNT_REQUEST_UPDATED,
  LOAN_STATUS_UPDATED,
  CARD_APPLICATION_UPDATED,
} from '../../graphql/subscriptions';

interface Account {
  id: string;
  accountNumber: string;
  accountType: string;
  status: string;
  balance: number;
  currency: string;
  createdAt: string;
}

interface Loan {
  id: string;
  loanNumber: string;
  loanType: string;
  status: string;
  principalAmount: number;
  outstandingAmount: number;
}

interface Card {
  id: string;
  cardNumber: string;
  cardType: string;
  status: string;
}

export default function CustomerDashboard() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';
  const [toasts, setToasts] = useState<{ id: number; message: string; type: 'success' | 'info' | 'warning' }[]>([]);

  const addToast = (message: string, type: 'success' | 'info' | 'warning' = 'info') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
  };

  const removeToast = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const { data: accountsData, loading: accountsLoading, error: accountsError, refetch: refetchAccounts } = useQuery(GET_ACCOUNTS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const { data: loansData, loading: loansLoading, error: loansError, refetch: refetchLoans } = useQuery(GET_LOANS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const { data: cardsData, loading: cardsLoading, error: cardsError, refetch: refetchCards } = useQuery(GET_CARDS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  // ── Real-time subscriptions ──
  const { data: accountSubData } = useSubscription(ACCOUNT_REQUEST_UPDATED, {
    variables: { customerId },
    skip: !customerId,
  });

  const { data: loanSubData } = useSubscription(LOAN_STATUS_UPDATED, {
    variables: { customerId },
    skip: !customerId,
  });

  const { data: cardSubData } = useSubscription(CARD_APPLICATION_UPDATED, {
    variables: { customerId },
    skip: !customerId,
  });

  useEffect(() => {
    if (accountSubData?.accountRequestUpdated) {
      const req = accountSubData.accountRequestUpdated;
      const statusType = req.status === 'APPROVED' ? 'success' : 'warning';
      addToast(
        `Account request ${req.requestNumber} has been ${req.status.toLowerCase()}!`,
        statusType,
      );
      refetchAccounts();
    }
  }, [accountSubData]);

  useEffect(() => {
    if (loanSubData?.loanStatusUpdated) {
      const loan = loanSubData.loanStatusUpdated;
      const statusType = loan.status === 'REJECTED' ? 'warning' : 'success';
      addToast(
        `Loan ${loan.loanNumber} status updated to ${loan.status}!`,
        statusType,
      );
      refetchLoans();
    }
  }, [loanSubData]);

  useEffect(() => {
    if (cardSubData?.cardApplicationUpdated) {
      const app = cardSubData.cardApplicationUpdated;
      const statusType = app.status === 'APPROVED' ? 'success' : 'warning';
      addToast(
        `Card application ${app.applicationNumber} has been ${app.status.toLowerCase()}!`,
        statusType,
      );
      refetchCards();
    }
  }, [cardSubData]);

  const loading = accountsLoading || loansLoading || cardsLoading;
  const error = accountsError || loansError || cardsError;

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;

  const accounts: Account[] = accountsData?.accountsByCustomer ?? [];
  const loans: Loan[] = loansData?.loansByCustomer ?? [];
  const cards: Card[] = cardsData?.cardsByCustomer ?? [];

  const totalBalance = accounts.reduce((sum, a) => sum + (a.balance ?? 0), 0);
  const activeLoans = loans.filter((l) => l.status === 'ACTIVE' || l.status === 'DISBURSED').length;
  const activeCards = cards.filter((c) => c.status === 'ACTIVE').length;

  return (
    <div className="space-y-6">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onDismiss={() => removeToast(toast.id)}
        />
      ))}
      <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Total Balance" value={formatCurrency(totalBalance)} color="green" />
        <StatCard title="Active Loans" value={activeLoans} subtitle="Loans in progress" color="blue" />
        <StatCard title="Active Cards" value={activeCards} subtitle="Active credit/debit cards" color="amber" />
      </div>

      {loans.length > 0 && (
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Recent Loan Status</h2>
          <div className="space-y-2">
            {loans.slice(0, 3).map((loan) => (
              <div key={loan.id} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                <span className="text-sm text-slate-600">{loan.loanNumber}</span>
                <Badge status={loan.status} />
                <span className="text-sm text-slate-500">{formatCurrency(loan.outstandingAmount ?? loan.principalAmount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Accounts</h2>
        {accounts.length === 0 ? (
          <p className="text-slate-500 text-sm">No accounts yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead>
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Account</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Type</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Balance</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((account) => (
                  <tr key={account.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-medium text-slate-900">{account.accountNumber}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{account.accountType}</td>
                    <td className="px-4 py-3">
                      <Badge status={account.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-900">{formatCurrency(account.balance, account.currency)}</td>
                    <td className="px-4 py-3 text-sm text-slate-500">{formatDate(account.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
