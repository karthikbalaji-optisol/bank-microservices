import { useState, useEffect } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import {
  GET_LOANS_BY_CUSTOMER,
  GET_LOAN_OUTSTANDING,
  GET_LOAN_PAYMENTS,
  REPAY_LOAN,
} from '../../graphql/loans';
import { LOAN_STATUS_UPDATED } from '../../graphql/subscriptions';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import Toast from '../../components/ui/Toast';
import { formatCurrency, formatDate } from '../../utils/formatters';

interface Loan {
  id: string;
  loanNumber: string;
  loanType: string;
  principalAmount: number;
  interestRate: number;
  termMonths: number;
  disbursedAmount?: number;
  outstandingAmount?: number;
  totalRepaid?: number;
  monthlyPayment?: number;
  status: string;
  purpose?: string;
  createdAt: string;
}

interface LoanOutstanding {
  loanId: string;
  loanNumber: string;
  principalAmount: number;
  disbursedAmount: number;
  outstandingAmount: number;
  totalRepaid: number;
  interestRate: number;
  monthlyPayment: number;
  termMonths: number;
  remainingPayments: number;
  status: string;
  asOf: string;
}

interface LoanPayment {
  id: string;
  loanId: string;
  amount: number;
  principalPortion: number;
  interestPortion: number;
  paymentDate: string;
  status: string;
  createdAt: string;
}

interface LoansByCustomerData {
  loansByCustomer: Loan[];
}

interface LoanOutstandingData {
  loanOutstanding: LoanOutstanding | null;
}

interface LoanPaymentsData {
  loanPayments: LoanPayment[];
}

interface RepayLoanData {
  repayLoan: { id: string; loanId: string; amount: number };
}

interface RepayLoanVars {
  input: { loanId: string; amount: number };
}

function LoanCard({
  loan,
  onRepaySuccess,
}: {
  loan: Loan;
  onRepaySuccess: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [repayAmount, setRepayAmount] = useState('');

  const { data: outstandingData, loading: outstandingLoading } = useQuery<LoanOutstandingData>(
    GET_LOAN_OUTSTANDING,
    { variables: { loanId: loan.id }, skip: !expanded }
  );

  const { data: paymentsData, loading: paymentsLoading } = useQuery<LoanPaymentsData>(
    GET_LOAN_PAYMENTS,
    { variables: { loanId: loan.id }, skip: !expanded }
  );

  const [repayLoan, { loading: repayLoading }] = useMutation<RepayLoanData, RepayLoanVars>(
    REPAY_LOAN,
    {
      onCompleted: () => {
        setRepayAmount('');
        onRepaySuccess();
      },
    }
  );

  const handleRepay = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(repayAmount);
    if (isNaN(amount) || amount <= 0) return;
    repayLoan({ variables: { input: { loanId: loan.id, amount } } });
  };

  const canRepay = loan.status === 'DISBURSED' && (loan.outstandingAmount ?? 0) > 0;
  const outstanding = outstandingData?.loanOutstanding;
  const payments = paymentsData?.loanPayments ?? [];

  return (
    <div className="card">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left flex items-start justify-between gap-4"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-slate-800">{loan.loanNumber}</span>
            <Badge status={loan.status} />
            <span className="text-slate-500 text-sm">{loan.loanType}</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-sm">
            <span>Principal: {formatCurrency(loan.principalAmount)}</span>
            <span>Outstanding: {formatCurrency(loan.outstandingAmount ?? 0)}</span>
          </div>
        </div>
        <span className="text-slate-400 shrink-0">{expanded ? '▼' : '▶'}</span>
      </button>

      {expanded && (
        <div className="mt-6 pt-6 border-t border-slate-200 space-y-6">
          {outstandingLoading || paymentsLoading ? (
            <LoadingSpinner className="py-8" />
          ) : (
            <>
              {outstanding && (
                <div className="rounded-lg bg-slate-50 p-4 text-sm">
                  <h4 className="font-medium text-slate-700 mb-2">Outstanding Breakdown</h4>
                  <dl className="grid grid-cols-2 gap-2">
                    <dt>Principal:</dt>
                    <dd>{formatCurrency(outstanding.principalAmount)}</dd>
                    <dt>Disbursed:</dt>
                    <dd>{formatCurrency(outstanding.disbursedAmount)}</dd>
                    <dt>Outstanding:</dt>
                    <dd>{formatCurrency(outstanding.outstandingAmount)}</dd>
                    <dt>Total Repaid:</dt>
                    <dd>{formatCurrency(outstanding.totalRepaid)}</dd>
                    <dt>Monthly Payment:</dt>
                    <dd>{formatCurrency(outstanding.monthlyPayment)}</dd>
                    <dt>Remaining Payments:</dt>
                    <dd>{outstanding.remainingPayments}</dd>
                    <dt>As of:</dt>
                    <dd>{formatDate(outstanding.asOf)}</dd>
                  </dl>
                </div>
              )}

              {payments.length > 0 && (
                <div>
                  <h4 className="font-medium text-slate-700 mb-2">Payment History</h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-2">Date</th>
                          <th className="text-right py-2">Amount</th>
                          <th className="text-right py-2">Principal</th>
                          <th className="text-right py-2">Interest</th>
                          <th className="text-left py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((p) => (
                          <tr key={p.id} className="border-b border-slate-100">
                            <td className="py-2">{formatDate(p.paymentDate)}</td>
                            <td className="text-right py-2">{formatCurrency(p.amount)}</td>
                            <td className="text-right py-2">{formatCurrency(p.principalPortion)}</td>
                            <td className="text-right py-2">{formatCurrency(p.interestPortion)}</td>
                            <td className="py-2"><Badge status={p.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {canRepay && (
                <form onSubmit={handleRepay} className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[140px]">
                    <label className="label">Amount</label>
                    <input
                      type="number"
                      className="input"
                      min="0.01"
                      step="0.01"
                      placeholder="e.g. 500"
                      value={repayAmount}
                      onChange={(e) => setRepayAmount(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" disabled={repayLoading} className="btn-primary">
                    {repayLoading ? 'Processing…' : 'Make Payment'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function LoanStatus() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning' } | null>(null);

  const { data, loading, error, refetch } = useQuery<LoansByCustomerData>(GET_LOANS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  // ── Real-time loan status subscription ──
  const { data: subData } = useSubscription(LOAN_STATUS_UPDATED, {
    variables: { customerId },
    skip: !customerId,
  });

  useEffect(() => {
    if (subData?.loanStatusUpdated) {
      const loan = subData.loanStatusUpdated;
      const type = loan.status === 'REJECTED' ? 'warning' : 'success';
      setToast({
        message: `Loan ${loan.loanNumber} status updated to ${loan.status}!`,
        type,
      });
      refetch();
    }
  }, [subData]);

  const loans = data?.loansByCustomer ?? [];

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}
      <h1 className="text-2xl font-semibold text-slate-800">My Loans</h1>

      <ErrorMessage error={error} />

      {loans.length === 0 ? (
        <div className="card text-center text-slate-500 py-12">
          No loans found. Apply for a loan to get started.
        </div>
      ) : (
        <div className="space-y-4">
          {loans.map((loan) => (
            <LoanCard
              key={loan.id}
              loan={loan}
              onRepaySuccess={() => refetch()}
            />
          ))}
        </div>
      )}
    </div>
  );
}
