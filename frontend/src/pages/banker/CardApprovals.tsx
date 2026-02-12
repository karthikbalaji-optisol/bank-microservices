import { useState, useEffect } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import { GET_ALL_CARD_APPLICATIONS, APPROVE_CARD } from '../../graphql/cards';
import { NEW_CARD_APPLICATION } from '../../graphql/subscriptions';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import Toast from '../../components/ui/Toast';
import { formatCurrency, formatDate } from '../../utils/formatters';

export default function CardApprovals() {
  const { data, loading, error, refetch } = useQuery(GET_ALL_CARD_APPLICATIONS);
  const [approveCard, { loading: approving }] = useMutation(APPROVE_CARD);
  const [filter, setFilter] = useState<'PENDING' | 'ALL'>('PENDING');
  const [limits, setLimits] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'info' } | null>(null);

  // Real-time: new card applications from customers
  const { data: subData } = useSubscription(NEW_CARD_APPLICATION);

  useEffect(() => {
    if (subData?.newCardApplication) {
      const app = subData.newCardApplication;
      setToast({
        message: `New ${app.cardType} card application ${app.applicationNumber} received!`,
        type: 'info',
      });
      refetch();
    }
  }, [subData]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} />;

  const apps = data?.cardApplications || [];
  const filtered = filter === 'ALL' ? apps : apps.filter((a: any) => a.status === 'PENDING');

  const handleAction = async (applicationId: string, approved: boolean, cardType: string) => {
    setMsg('');
    try {
      const creditLimit = cardType === 'CREDIT' && limits[applicationId]
        ? parseFloat(limits[applicationId])
        : undefined;
      await approveCard({
        variables: {
          input: { applicationId, approved, creditLimit, notes: notes[applicationId] || undefined },
        },
      });
      setMsg(`Card application ${approved ? 'approved' : 'rejected'} successfully`);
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
        <h1 className="text-2xl font-bold">Card Approvals</h1>
        <div className="flex gap-2">
          <button onClick={() => setFilter('PENDING')} className={filter === 'PENDING' ? 'btn-primary' : 'btn-secondary'}>Pending</button>
          <button onClick={() => setFilter('ALL')} className={filter === 'ALL' ? 'btn-primary' : 'btn-secondary'}>All</button>
        </div>
      </div>

      {msg && <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm text-blue-700">{msg}</div>}

      {filtered.length === 0 ? (
        <div className="card text-center text-slate-400 py-12">No {filter === 'PENDING' ? 'pending ' : ''}card applications</div>
      ) : (
        <div className="space-y-4">
          {filtered.map((app: any) => (
            <div key={app.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{app.applicationNumber}</p>
                  <p className="text-sm text-slate-500 mt-1">
                    {app.cardType} card &middot; Account: {app.accountId?.slice(0, 8)}…
                    {app.requestedCreditLimit && <> &middot; Requested limit: {formatCurrency(app.requestedCreditLimit)}</>}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">Customer: {app.customerId} &middot; {formatDate(app.createdAt)}</p>
                </div>
                <Badge status={app.status} />
              </div>

              {app.status === 'PENDING' && (
                <div className="mt-4 border-t border-slate-100 pt-4 space-y-3">
                  {app.cardType === 'CREDIT' && (
                    <div>
                      <label className="label">Credit Limit to Approve</label>
                      <input
                        type="number"
                        className="input"
                        placeholder={app.requestedCreditLimit?.toString() || '10000'}
                        value={limits[app.id] || ''}
                        onChange={(e) => setLimits((p) => ({ ...p, [app.id]: e.target.value }))}
                      />
                    </div>
                  )}
                  <input
                    className="input"
                    placeholder="Review notes (optional)"
                    value={notes[app.id] || ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [app.id]: e.target.value }))}
                  />
                  <div className="flex gap-2">
                    <button className="btn-success" disabled={approving} onClick={() => handleAction(app.id, true, app.cardType)}>
                      Approve &amp; Issue Card
                    </button>
                    <button className="btn-danger" disabled={approving} onClick={() => handleAction(app.id, false, app.cardType)}>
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
