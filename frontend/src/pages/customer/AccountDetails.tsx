import { useState } from 'react';
import { useQuery } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { GET_ACCOUNTS_BY_CUSTOMER, GET_ACCOUNT_TRANSACTIONS } from '../../graphql/accounts';

interface Account {
  id: string;
  accountNumber: string;
  accountType: string;
  status: string;
  balance: number;
  currency: string;
}

interface Transaction {
  id: string;
  accountId: string;
  amount: number;
  type: string;
  balanceBefore: number;
  balanceAfter: number;
  description?: string;
  createdAt: string;
}

export default function AccountDetails() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  const { data: accountsData, loading: accountsLoading, error: accountsError } = useQuery(GET_ACCOUNTS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const { data: transactionsData, loading: transactionsLoading } = useQuery(GET_ACCOUNT_TRANSACTIONS, {
    variables: { accountId: selectedAccountId ?? '' },
    skip: !selectedAccountId,
  });

  if (accountsLoading) return <LoadingSpinner />;
  if (accountsError) return <ErrorMessage error={accountsError} />;

  const accounts: Account[] = accountsData?.accountsByCustomer ?? [];
  const transactions: Transaction[] = transactionsData?.accountTransactions ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Account Details</h1>

      {accounts.length === 0 ? (
        <p className="text-slate-500 text-sm">No accounts yet.</p>
      ) : (
        <div className="space-y-4">
          {accounts.map((account) => (
            <div key={account.id} className="card">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => setSelectedAccountId(selectedAccountId === account.id ? null : account.id)}
              >
                <div>
                  <p className="font-medium text-slate-900">{account.accountNumber}</p>
                  <p className="text-sm text-slate-500">{account.accountType}</p>
                </div>
                <div className="flex items-center gap-4">
                  <Badge status={account.status} />
                  <span className="font-semibold text-slate-900">{formatCurrency(account.balance, account.currency)}</span>
                  <span className="text-slate-400">{selectedAccountId === account.id ? '▼' : '▶'}</span>
                </div>
              </div>

              {selectedAccountId === account.id && (
                <div className="mt-4 pt-4 border-t border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-700 mb-3">Transactions</h3>
                  {transactionsLoading ? (
                    <LoadingSpinner className="py-6" />
                  ) : transactions.length === 0 ? (
                    <p className="text-slate-500 text-sm">No transactions yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200">
                        <thead>
                          <tr>
                            <th className="px-2 py-1 text-left text-xs font-medium text-slate-500">Date</th>
                            <th className="px-2 py-1 text-left text-xs font-medium text-slate-500">Type</th>
                            <th className="px-2 py-1 text-left text-xs font-medium text-slate-500">Amount</th>
                            <th className="px-2 py-1 text-left text-xs font-medium text-slate-500">Balance After</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {transactions.map((tx) => (
                            <tr key={tx.id}>
                              <td className="px-2 py-2 text-sm text-slate-600">{formatDate(tx.createdAt)}</td>
                              <td className="px-2 py-2 text-sm text-slate-600">{tx.type}</td>
                              <td className={`px-2 py-2 text-sm ${tx.amount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                {tx.amount >= 0 ? '+' : ''}{formatCurrency(tx.amount)}
                              </td>
                              <td className="px-2 py-2 text-sm text-slate-600">{formatCurrency(tx.balanceAfter)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
