import { useState, useEffect } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import { GET_ALL_LOANS, APPROVE_LOAN } from '../../graphql/loans';
import { NEW_LOAN_APPLICATION } from '../../graphql/subscriptions';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import Toast from '../../components/ui/Toast';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function LoanApprovals() {
  const { data, loading, error, refetch } = useQuery(GET_ALL_LOANS);
  const [approveLoan, { loading: approving }] = useMutation(APPROVE_LOAN);
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'info' } | null>(null);

  // Real-time: new loan applications from customers
  const { data: subData } = useSubscription(NEW_LOAN_APPLICATION);

  useEffect(() => {
    if (subData?.newLoanApplication) {
      const loan = subData.newLoanApplication;
      setToast({
        message: `New ${loan.loanType} loan application ${loan.loanNumber} for ${formatCurrency(loan.principalAmount)} received!`,
        type: 'info',
      });
      refetch();
    }
  }, [subData]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;

  const loans = data?.loans || [];
  const filtered = filter === 'ALL' ? loans : loans.filter((l: any) => l.status === 'PENDING');

  const handleAction = async (loanId: string, approved: boolean) => {
    setMsg('');
    try {
      await approveLoan({ variables: { input: { loanId, approved, notes: notes[loanId] || undefined } } });
      setMsg(`Loan ${approved ? 'approved and disbursed' : 'rejected'} successfully`);
      refetch();
    } catch (err: any) {
      setMsg(`Error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
      )}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Loan Approvals</h1>
        <div className="flex gap-2">
          <button onClick={() => setFilter('PENDING')} className={filter === 'PENDING' ? 'btn-primary' : 'btn-secondary'}>Pending</button>
          <button onClick={() => setFilter('ALL')} className={filter === 'ALL' ? 'btn-primary' : 'btn-secondary'}>All</button>
        </div>
      </div>

      {msg && <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-700">{msg}</div>}

      {filtered.length === 0 ? (
        <div className="card text-center text-slate-400 py-12">No {filter === 'PENDING' ? 'pending ' : ''}loan applications</div>
      ) : (
        <div className="space-y-4">
          {filtered.map((loan: any) => (
            <div key={loan.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{loan.loanNumber}</p>
                  <p className="text-sm text-slate-500 mt-1">
                    {loan.loanType} &middot; {formatCurrency(loan.principalAmount)} &middot; {loan.interestRate}% &middot; {loan.termMonths}mo
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Customer: {loan.customerId} &middot; {formatDate(loan.createdAt)}
                  </p>
                  {loan.purpose && <p className="text-xs text-slate-500 mt-1 italic">"{loan.purpose}"</p>}
                </div>
                <Badge status={loan.status} />
              </div>

              {loan.status === 'PENDING' && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <input
                    className="input mb-3"
                    placeholder="Review notes (optional)"
                    value={notes[loan.id] || ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [loan.id]: e.target.value }))}
                  />
                  <div className="flex gap-2">
                    <button className="btn-success" disabled={approving} onClick={() => handleAction(loan.id, true)}>
                      Approve &amp; Disburse
                    </button>
                    <button className="btn-danger" disabled={approving} onClick={() => handleAction(loan.id, false)}>
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
