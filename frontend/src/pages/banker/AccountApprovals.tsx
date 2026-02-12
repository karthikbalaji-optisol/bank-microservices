import { useState, useEffect } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import { GET_ALL_ACCOUNT_REQUESTS, APPROVE_ACCOUNT } from '../../graphql/accounts';
import { NEW_ACCOUNT_REQUEST } from '../../graphql/subscriptions';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import Toast from '../../components/ui/Toast';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function AccountApprovals() {
  const { data, loading, error, refetch } = useQuery(GET_ALL_ACCOUNT_REQUESTS);
  const [approveAccount, { loading: approving }] = useMutation(APPROVE_ACCOUNT);
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'info' } | null>(null);

  // Real-time: new account requests from customers
  const { data: subData } = useSubscription(NEW_ACCOUNT_REQUEST);

  useEffect(() => {
    if (subData?.newAccountRequest) {
      const req = subData.newAccountRequest;
      setToast({
        message: `New account request ${req.requestNumber} (${req.accountType}) received!`,
        type: 'info',
      });
      refetch();
    }
  }, [subData]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;

  const requests = data?.accountRequests || [];
  const filtered = filter === 'ALL' ? requests : requests.filter((r: any) => r.status === 'PENDING');

  const handleAction = async (requestId: string, approved: boolean) => {
    setMsg('');
    try {
      await approveAccount({
        variables: { input: { requestId, approved, notes: notes[requestId] || undefined } },
      });
      setMsg(`Request ${approved ? 'approved' : 'rejected'} successfully`);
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
        <h1 className="text-2xl font-bold">Account Approvals</h1>
        <div className="flex gap-2">
          <button onClick={() => setFilter('PENDING')} className={filter === 'PENDING' ? 'btn-primary' : 'btn-secondary'}>Pending</button>
          <button onClick={() => setFilter('ALL')} className={filter === 'ALL' ? 'btn-primary' : 'btn-secondary'}>All</button>
        </div>
      </div>

      {msg && <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-700">{msg}</div>}

      {filtered.length === 0 ? (
        <div className="card text-center text-slate-400 py-12">No {filter === 'PENDING' ? 'pending ' : ''}account requests</div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req: any) => (
            <div key={req.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{req.requestNumber}</p>
                  <p className="text-sm text-slate-500 mt-1">
                    Type: {req.accountType} &middot; Deposit: {formatCurrency(req.initialDeposit)} &middot; {formatDate(req.createdAt)}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">Customer: {req.customerId}</p>
                </div>
                <Badge status={req.status} />
              </div>

              {req.status === 'PENDING' && (
                <div className="mt-4 border-t border-slate-100 pt-4">
                  <input
                    className="input mb-3"
                    placeholder="Review notes (optional)"
                    value={notes[req.id] || ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [req.id]: e.target.value }))}
                  />
                  <div className="flex gap-2">
                    <button className="btn-success" disabled={approving} onClick={() => handleAction(req.id, true)}>
                      Approve
                    </button>
                    <button className="btn-danger" disabled={approving} onClick={() => handleAction(req.id, false)}>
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
