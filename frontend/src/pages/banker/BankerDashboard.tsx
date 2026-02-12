import { useEffect, useState } from 'react';
import { useQuery, useSubscription } from '@apollo/client';
import { GET_ALL_ACCOUNT_REQUESTS } from '../../graphql/accounts';
import { GET_ALL_LOANS } from '../../graphql/loans';
import { GET_ALL_CARD_APPLICATIONS } from '../../graphql/cards';
import {
  NEW_ACCOUNT_REQUEST,
  NEW_LOAN_APPLICATION,
  NEW_CARD_APPLICATION,
} from '../../graphql/subscriptions';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import StatCard from '../../components/ui/StatCard';
import Toast from '../../components/ui/Toast';

export default function BankerDashboard() {
  const { data: acctData, loading: l1, refetch: refetchAccounts } = useQuery(GET_ALL_ACCOUNT_REQUESTS);
  const { data: loanData, loading: l2, refetch: refetchLoans } = useQuery(GET_ALL_LOANS);
  const { data: cardData, loading: l3, refetch: refetchCards } = useQuery(GET_ALL_CARD_APPLICATIONS);

  const [toasts, setToasts] = useState<{ id: number; message: string; type: 'info' }[]>([]);
  let toastId = 0;
  const addToast = (message: string) => {
    const id = Date.now() + toastId++;
    setToasts((prev) => [...prev.slice(-4), { id, message, type: 'info' as const }]);
  };

  // Real-time subscriptions for banker dashboard
  const { data: newAcctSub } = useSubscription(NEW_ACCOUNT_REQUEST);
  const { data: newLoanSub } = useSubscription(NEW_LOAN_APPLICATION);
  const { data: newCardSub } = useSubscription(NEW_CARD_APPLICATION);

  useEffect(() => {
    if (newAcctSub?.newAccountRequest) {
      const req = newAcctSub.newAccountRequest;
      addToast(`New account request ${req.requestNumber} (${req.accountType})`);
      refetchAccounts();
    }
  }, [newAcctSub]);

  useEffect(() => {
    if (newLoanSub?.newLoanApplication) {
      const loan = newLoanSub.newLoanApplication;
      addToast(`New ${loan.loanType} loan application ${loan.loanNumber}`);
      refetchLoans();
    }
  }, [newLoanSub]);

  useEffect(() => {
    if (newCardSub?.newCardApplication) {
      const app = newCardSub.newCardApplication;
      addToast(`New ${app.cardType} card application ${app.applicationNumber}`);
      refetchCards();
    }
  }, [newCardSub]);

  if (l1 || l2 || l3) return <LoadingSpinner />;

  const pendingAccounts = acctData?.accountRequests?.filter((r: any) => r.status === 'PENDING') || [];
  const pendingLoans = loanData?.loans?.filter((l: any) => l.status === 'PENDING') || [];
  const pendingCards = cardData?.cardApplications?.filter((a: any) => a.status === 'PENDING') || [];
  const totalLoans = loanData?.loans?.length || 0;
  const totalCards = cardData?.cardApplications?.length || 0;

  return (
    <div className="space-y-6">
      {toasts.map((t) => (
        <Toast
          key={t.id}
          message={t.message}
          type={t.type}
          onDismiss={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
        />
      ))}
      <h1 className="text-2xl font-bold">Banker Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon="🏦" title="Pending Accounts" value={pendingAccounts.length} color="amber" />
        <StatCard icon="📝" title="Pending Loans" value={pendingLoans.length} color="amber" />
        <StatCard icon="💳" title="Pending Cards" value={pendingCards.length} color="amber" />
        <StatCard icon="📊" title="Total Loans" value={totalLoans} subtitle={`${totalCards} card applications`} color="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-3">Recent Account Requests</h3>
          {pendingAccounts.length === 0 ? (
            <p className="text-sm text-slate-400">No pending requests</p>
          ) : (
            <ul className="space-y-2">
              {pendingAccounts.slice(0, 5).map((r: any) => (
                <li key={r.id} className="flex justify-between text-sm border-b border-slate-100 pb-2">
                  <span className="font-medium">{r.requestNumber}</span>
                  <span className="text-slate-500">{r.accountType}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <h3 className="font-semibold mb-3">Recent Loan Applications</h3>
          {pendingLoans.length === 0 ? (
            <p className="text-sm text-slate-400">No pending loans</p>
          ) : (
            <ul className="space-y-2">
              {pendingLoans.slice(0, 5).map((l: any) => (
                <li key={l.id} className="flex justify-between text-sm border-b border-slate-100 pb-2">
                  <span className="font-medium">{l.loanNumber}</span>
                  <span className="text-slate-500">{l.loanType}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <h3 className="font-semibold mb-3">Recent Card Applications</h3>
          {pendingCards.length === 0 ? (
            <p className="text-sm text-slate-400">No pending cards</p>
          ) : (
            <ul className="space-y-2">
              {pendingCards.slice(0, 5).map((c: any) => (
                <li key={c.id} className="flex justify-between text-sm border-b border-slate-100 pb-2">
                  <span className="font-medium">{c.applicationNumber}</span>
                  <span className="text-slate-500">{c.cardType}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
