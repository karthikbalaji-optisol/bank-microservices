import { useQuery } from '@apollo/client';
import { GET_ALL_ACCOUNT_REQUESTS } from '../../graphql/accounts';
import { GET_ALL_LOANS } from '../../graphql/loans';
import { GET_ALL_CARD_APPLICATIONS } from '../../graphql/cards';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import StatCard from '../../components/ui/StatCard';
import { formatCurrency } from '../../utils/formatters';

export default function SystemOverview() {
  const { data: acctData, loading: l1, error: e1 } = useQuery(GET_ALL_ACCOUNT_REQUESTS);
  const { data: loanData, loading: l2, error: e2 } = useQuery(GET_ALL_LOANS);
  const { data: cardData, loading: l3, error: e3 } = useQuery(GET_ALL_CARD_APPLICATIONS);

  if (l1 || l2 || l3) return <LoadingSpinner />;
  const err = e1 || e2 || e3;
  if (err) return <ErrorMessage error={err} />;

  const requests = acctData?.accountRequests || [];
  const loans = loanData?.loans || [];
  const cardApps = cardData?.cardApplications || [];

  const byStatus = (arr: any[], status: string) => arr.filter((i) => i.status === status).length;

  const totalLoanValue = loans.reduce((s: number, l: any) => s + parseFloat(l.principalAmount || 0), 0);
  const disbursedLoans = loans.filter((l: any) => ['DISBURSED', 'ACTIVE'].includes(l.status));
  const disbursedValue = disbursedLoans.reduce((s: number, l: any) => s + parseFloat(l.principalAmount || 0), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">System Overview</h1>

      {/* Account Stats */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Accounts</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard icon="📋" title="Total Requests" value={requests.length} color="blue" />
          <StatCard icon="⏳" title="Pending" value={byStatus(requests, 'PENDING')} color="amber" />
          <StatCard icon="✅" title="Approved" value={byStatus(requests, 'APPROVED')} color="green" />
          <StatCard icon="❌" title="Rejected" value={byStatus(requests, 'REJECTED')} color="red" />
        </div>
      </div>

      {/* Loan Stats */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Loans</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard icon="📝" title="Total Applications" value={loans.length} subtitle={formatCurrency(totalLoanValue)} color="blue" />
          <StatCard icon="⏳" title="Pending Review" value={byStatus(loans, 'PENDING')} color="amber" />
          <StatCard icon="💰" title="Disbursed / Active" value={disbursedLoans.length} subtitle={formatCurrency(disbursedValue)} color="green" />
          <StatCard icon="🚫" title="Rejected / Defaulted" value={byStatus(loans, 'REJECTED') + byStatus(loans, 'DEFAULTED')} color="red" />
        </div>
      </div>

      {/* Card Stats */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Cards</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <StatCard icon="💳" title="Total Applications" value={cardApps.length} color="blue" />
          <StatCard icon="⏳" title="Pending" value={byStatus(cardApps, 'PENDING')} color="amber" />
          <StatCard icon="✅" title="Approved" value={byStatus(cardApps, 'APPROVED')} color="green" />
          <StatCard icon="❌" title="Rejected" value={byStatus(cardApps, 'REJECTED')} color="red" />
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Platform Summary</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-y-3 text-sm">
          <div><span className="text-slate-500">Total account requests:</span> <strong>{requests.length}</strong></div>
          <div><span className="text-slate-500">Total loan applications:</span> <strong>{loans.length}</strong></div>
          <div><span className="text-slate-500">Total card applications:</span> <strong>{cardApps.length}</strong></div>
          <div><span className="text-slate-500">Pending items:</span> <strong className="text-amber-600">{byStatus(requests, 'PENDING') + byStatus(loans, 'PENDING') + byStatus(cardApps, 'PENDING')}</strong></div>
          <div><span className="text-slate-500">Total loan value:</span> <strong>{formatCurrency(totalLoanValue)}</strong></div>
          <div><span className="text-slate-500">Disbursed value:</span> <strong className="text-emerald-600">{formatCurrency(disbursedValue)}</strong></div>
        </div>
      </div>
    </div>
  );
}
