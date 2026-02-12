import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import { APPLY_LOAN } from '../../graphql/loans';
import { GET_ACCOUNTS_BY_CUSTOMER } from '../../graphql/accounts';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import { formatCurrency } from '../../utils/formatters';

interface Account {
  id: string;
  accountNumber: string;
  accountType: string;
  status: string;
  balance: number;
  currency: string;
}

interface AccountsByCustomerData {
  accountsByCustomer: Account[];
}

interface ApplyLoanData {
  applyLoan: { id: string; loanNumber: string };
}

interface ApplyLoanVars {
  input: {
    customerId: string;
    accountId: string;
    loanType: string;
    principalAmount: number;
    interestRate: number;
    termMonths: number;
    purpose?: string;
  };
}

const LOAN_TYPES = ['PERSONAL', 'HOME', 'AUTO', 'BUSINESS', 'EDUCATION'] as const;

export default function ApplyLoan() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';

  const [loanType, setLoanType] = useState<string>(LOAN_TYPES[0]);
  const [principalAmount, setPrincipalAmount] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [termMonths, setTermMonths] = useState('');
  const [accountId, setAccountId] = useState('');
  const [purpose, setPurpose] = useState('');
  const [successLoanNumber, setSuccessLoanNumber] = useState<string | null>(null);

  const { data: accountsData, loading: accountsLoading, error: accountsError } = useQuery<
    AccountsByCustomerData
  >(GET_ACCOUNTS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const [applyLoan, { loading: applyLoading, error: applyError }] = useMutation<
    ApplyLoanData,
    ApplyLoanVars
  >(APPLY_LOAN);

  const accounts = accountsData?.accountsByCustomer ?? [];
  const activeAccounts = accounts.filter((a) => a.status === 'ACTIVE');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessLoanNumber(null);
    if (!customerId || !accountId) return;

    const principal = parseFloat(principalAmount);
    const rate = parseFloat(interestRate);
    const term = parseInt(termMonths, 10);

    if (isNaN(principal) || isNaN(rate) || isNaN(term) || principal <= 0 || rate <= 0 || term <= 0) {
      return;
    }

    const { data } = await applyLoan({
      variables: {
        input: {
          customerId,
          accountId,
          loanType: loanType as 'PERSONAL' | 'HOME' | 'AUTO' | 'BUSINESS' | 'EDUCATION',
          principalAmount: principal,
          interestRate: rate,
          termMonths: term,
          purpose: purpose || undefined,
        },
      },
    });

    if (data?.applyLoan?.loanNumber) {
      setSuccessLoanNumber(data.applyLoan.loanNumber);
      setPrincipalAmount('');
      setInterestRate('');
      setTermMonths('');
      setPurpose('');
    }
  };

  if (accountsLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-800">Apply for a Loan</h1>

      <ErrorMessage error={accountsError || applyError} />

      {successLoanNumber && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-emerald-800">
          <p className="font-medium">Application submitted successfully</p>
          <p className="mt-1">Your loan number is: <strong>{successLoanNumber}</strong></p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card max-w-xl space-y-4">
        <div>
          <label className="label">Loan Type</label>
          <select
            className="input"
            value={loanType}
            onChange={(e) => setLoanType(e.target.value)}
            required
          >
            {LOAN_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Principal Amount ($)</label>
          <input
            type="number"
            className="input"
            min="0.01"
            step="0.01"
            placeholder="e.g. 10000"
            value={principalAmount}
            onChange={(e) => setPrincipalAmount(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Annual Interest Rate (%)</label>
          <input
            type="number"
            className="input"
            min="0.01"
            max="100"
            step="0.01"
            placeholder="e.g. 5.5"
            value={interestRate}
            onChange={(e) => setInterestRate(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Term (months)</label>
          <input
            type="number"
            className="input"
            min="1"
            max="360"
            placeholder="e.g. 36"
            value={termMonths}
            onChange={(e) => setTermMonths(e.target.value)}
            required
          />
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
            <p className="mt-1 text-sm text-amber-600">No active accounts available. Open an account first.</p>
          )}
        </div>

        <div>
          <label className="label">Purpose (optional)</label>
          <textarea
            className="input min-h-[80px]"
            placeholder="e.g. Home renovation, education fees..."
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            maxLength={500}
          />
        </div>

        <button
          type="submit"
          disabled={applyLoading || activeAccounts.length === 0}
          className="btn-primary"
        >
          {applyLoading ? 'Submitting…' : 'Apply for Loan'}
        </button>
      </form>
    </div>
  );
}
