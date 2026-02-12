import { useState, useEffect } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import {
  APPLY_CARD,
  GET_CARD_APPLICATIONS_BY_CUSTOMER,
} from '../../graphql/cards';
import { GET_ACCOUNTS_BY_CUSTOMER } from '../../graphql/accounts';
import { CARD_APPLICATION_UPDATED } from '../../graphql/subscriptions';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import Toast from '../../components/ui/Toast';
import { formatCurrency, formatDate } from '../../utils/formatters';

interface Account {
  id: string;
  accountNumber: string;
  accountType: string;
   status: string;
  balance: number;
  currency: string;
}

interface CardApplication {
  id: string;
  applicationNumber: string;
  cardType: string;
  accountId: string;
  requestedCreditLimit?: number;
  status: string;
  reviewNotes?: string;
  cardId?: string;
  createdAt: string;
}

interface AccountsByCustomerData {
  accountsByCustomer: Account[];
}

interface CardApplicationsByCustomerData {
  cardApplicationsByCustomer: CardApplication[];
}

interface ApplyCardData {
  applyCard: { id: string; applicationNumber: string; cardType: string; status: string };
}

interface ApplyCardVars {
  input: {
    customerId: string;
    cardType: string;
    accountId: string;
    requestedCreditLimit?: number;
  };
}

const CARD_TYPES = ['DEBIT', 'CREDIT', 'PREPAID'] as const;

export default function ApplyCard() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning' } | null>(null);

  const [cardType, setCardType] = useState<string>(CARD_TYPES[0]);
  const [accountId, setAccountId] = useState('');
  const [requestedCreditLimit, setRequestedCreditLimit] = useState('');

  const { data: accountsData, loading: accountsLoading, error: accountsError } = useQuery<
    AccountsByCustomerData
  >(GET_ACCOUNTS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const { data: applicationsData, loading: applicationsLoading, error: applicationsError, refetch } =
    useQuery<CardApplicationsByCustomerData>(GET_CARD_APPLICATIONS_BY_CUSTOMER, {
      variables: { customerId },
      skip: !customerId,
    });

  const [applyCard, { loading: applyLoading, error: applyError }] = useMutation<
    ApplyCardData,
    ApplyCardVars
  >(APPLY_CARD, {
    onCompleted: () => refetch(),
  });

  // ── Real-time card application subscription ──
  const { data: subData } = useSubscription(CARD_APPLICATION_UPDATED, {
    variables: { customerId },
    skip: !customerId,
  });

  useEffect(() => {
    if (subData?.cardApplicationUpdated) {
      const app = subData.cardApplicationUpdated;
      const type = app.status === 'APPROVED' ? 'success' : 'warning';
      setToast({
        message: `Card application ${app.applicationNumber} has been ${app.status.toLowerCase()}!`,
        type,
      });
      refetch();
    }
  }, [subData]);

  const accounts = accountsData?.accountsByCustomer ?? [];
  const activeAccounts = accounts.filter((a) => a.status === 'ACTIVE');
  const applications = applicationsData?.cardApplicationsByCustomer ?? [];
  const showCreditLimit = cardType === 'CREDIT';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !accountId) return;

    const input: ApplyCardVars['input'] = {
      customerId,
      accountId,
      cardType: cardType as 'DEBIT' | 'CREDIT' | 'PREPAID',
    };

    if (showCreditLimit) {
      const limit = parseFloat(requestedCreditLimit);
      if (!isNaN(limit) && limit > 0) {
        input.requestedCreditLimit = limit;
      }
    }

    await applyCard({ variables: { input } });
    setRequestedCreditLimit('');
  };

  if (accountsLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}
      <h1 className="text-2xl font-semibold text-slate-800">Apply for a Card</h1>

      <ErrorMessage error={accountsError || applicationsError || applyError} />

      <form onSubmit={handleSubmit} className="card max-w-xl space-y-4">
        <div>
          <label className="label">Card Type</label>
          <select
            className="input"
            value={cardType}
            onChange={(e) => setCardType(e.target.value)}
            required
          >
            {CARD_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Linked Account</label>
          <select
            className="input"
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            required
          >
            <option value="">Select an account</option>
            {activeAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.accountNumber} – {formatCurrency(a.balance)} ({a.accountType})
              </option>
            ))}
          </select>
          {activeAccounts.length === 0 && (
            <p className="mt-1 text-sm text-amber-600">No active accounts available.</p>
          )}
        </div>

        {showCreditLimit && (
          <div>
            <label className="label">Requested Credit Limit ($)</label>
            <input
              type="number"
              className="input"
              min="0.01"
              step="0.01"
              placeholder="e.g. 5000"
              value={requestedCreditLimit}
              onChange={(e) => setRequestedCreditLimit(e.target.value)}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={applyLoading || activeAccounts.length === 0}
          className="btn-primary"
        >
          {applyLoading ? 'Submitting…' : 'Apply for Card'}
        </button>
      </form>

      <div className="card">
        <h2 className="text-lg font-semibold text-slate-800 mb-4">Your Card Applications</h2>
        {applicationsLoading ? (
          <LoadingSpinner className="py-8" />
        ) : applications.length === 0 ? (
          <p className="text-slate-500 text-sm">No applications yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-2">Application #</th>
                  <th className="text-left py-2">Type</th>
                  <th className="text-right py-2">Credit Limit</th>
                  <th className="text-left py-2">Status</th>
                  <th className="text-left py-2">Applied</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => (
                  <tr key={app.id} className="border-b border-slate-100">
                    <td className="py-2 font-medium">{app.applicationNumber}</td>
                    <td className="py-2">{app.cardType}</td>
                    <td className="text-right py-2">
                      {app.requestedCreditLimit != null ? formatCurrency(app.requestedCreditLimit) : '—'}
                    </td>
                    <td className="py-2"><Badge status={app.status} /></td>
                    <td className="py-2 text-slate-500">{formatDate(app.createdAt)}</td>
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
