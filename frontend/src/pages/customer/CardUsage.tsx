import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import {
  GET_CARDS_BY_CUSTOMER,
  GET_CARD_TRANSACTIONS,
  CARD_USAGE,
} from '../../graphql/cards';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import { formatCurrency, formatDate, maskCardNumber } from '../../utils/formatters';

interface Card {
  id: string;
  cardNumber: string;
  cardType: string;
  expiryDate: string;
  status: string;
  creditLimit?: number;
  availableLimit?: number;
  totalSpent?: number;
  totalRepaid?: number;
  dailyLimit?: number;
  isContactless?: boolean;
  accountId: string;
  createdAt: string;
}

interface CardTransaction {
  id: string;
  cardId: string;
  amount: number;
  merchantName: string;
  transactionType: string;
  status: string;
  balanceBefore?: number;
  balanceAfter?: number;
  transactionDate: string;
  description?: string;
}

interface CardsByCustomerData {
  cardsByCustomer: Card[];
}

interface CardTransactionsData {
  cardTransactions: CardTransaction[];
}

interface CardUsageData {
  cardUsage: { id: string; cardId: string; amount: number; merchantName: string; transactionType: string };
}

interface CardUsageVars {
  input: {
    cardId: string;
    amount: number;
    merchantName: string;
    transactionType: 'PURCHASE' | 'WITHDRAWAL';
  };
}

const TRANSACTION_TYPES = ['PURCHASE', 'WITHDRAWAL'] as const;

export default function CardUsage() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';

  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [usageAmount, setUsageAmount] = useState('');
  const [merchantName, setMerchantName] = useState('');
  const [transactionType, setTransactionType] = useState<string>(TRANSACTION_TYPES[0]);

  const { data: cardsData, loading: cardsLoading, error: cardsError, refetch } = useQuery<
    CardsByCustomerData
  >(GET_CARDS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const { data: txData, loading: txLoading } = useQuery<CardTransactionsData>(
    GET_CARD_TRANSACTIONS,
    { variables: { cardId: selectedCardId }, skip: !selectedCardId }
  );

  const [cardUsage, { loading: usageLoading, error: usageError }] = useMutation<
    CardUsageData,
    CardUsageVars
  >(CARD_USAGE, {
    onCompleted: () => refetch(),
  });

  const cards = cardsData?.cardsByCustomer ?? [];
  const activeCards = cards.filter((c) => c.status === 'ACTIVE');
  const transactions = txData?.cardTransactions ?? [];
  const selectedCard = cards.find((c) => c.id === selectedCardId);

  const handleUsageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(usageAmount);
    if (!selectedCardId || isNaN(amount) || amount <= 0 || !merchantName.trim()) return;

    cardUsage({
      variables: {
        input: {
          cardId: selectedCardId,
          amount,
          merchantName: merchantName.trim(),
          transactionType: transactionType as 'PURCHASE' | 'WITHDRAWAL',
        },
      },
    });
    setUsageAmount('');
    setMerchantName('');
  };

  if (cardsLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-800">Card Usage</h1>

      <ErrorMessage error={cardsError || usageError} />

      {activeCards.length === 0 ? (
        <div className="card text-center text-slate-500 py-12">
          No active cards found. Apply for a card first.
        </div>
      ) : (
        <>
          <div className="card">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Your Cards</h2>
            <div className="space-y-3">
              {activeCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setSelectedCardId(selectedCardId === card.id ? '' : card.id)}
                  className={`w-full text-left p-4 rounded-lg border transition-colors ${
                    selectedCardId === card.id
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono font-medium">{maskCardNumber(card.cardNumber)}</span>
                      <span className="ml-2 text-slate-500 text-sm">{card.cardType}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge status={card.status} />
                      <span className="text-sm">
                        Available: {formatCurrency(card.availableLimit ?? card.creditLimit ?? 0)}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {selectedCard && (
            <>
              <div className="card">
                <h3 className="font-semibold text-slate-800 mb-4">Record Usage</h3>
                <form onSubmit={handleUsageSubmit} className="space-y-4 max-w-md">
                  <div>
                    <label className="label">Amount</label>
                    <input
                      type="number"
                      className="input"
                      min="0.01"
                      step="0.01"
                      placeholder="e.g. 50.00"
                      value={usageAmount}
                      onChange={(e) => setUsageAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Merchant Name</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="e.g. Amazon, Walmart"
                      value={merchantName}
                      onChange={(e) => setMerchantName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="label">Transaction Type</label>
                    <select
                      className="input"
                      value={transactionType}
                      onChange={(e) => setTransactionType(e.target.value)}
                    >
                      {TRANSACTION_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" disabled={usageLoading} className="btn-primary">
                    {usageLoading ? 'Recording…' : 'Record Usage'}
                  </button>
                </form>
              </div>

              <div className="card">
                <h3 className="font-semibold text-slate-800 mb-4">Transactions for {maskCardNumber(selectedCard.cardNumber)}</h3>
                {txLoading ? (
                  <LoadingSpinner className="py-8" />
                ) : transactions.length === 0 ? (
                  <p className="text-slate-500 text-sm">No transactions yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-2">Date</th>
                          <th className="text-left py-2">Merchant</th>
                          <th className="text-left py-2">Type</th>
                          <th className="text-right py-2">Amount</th>
                          <th className="text-left py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.map((tx) => (
                          <tr key={tx.id} className="border-b border-slate-100">
                            <td className="py-2">{formatDate(tx.transactionDate)}</td>
                            <td className="py-2">{tx.merchantName}</td>
                            <td className="py-2">{tx.transactionType}</td>
                            <td className="text-right py-2">{formatCurrency(tx.amount)}</td>
                            <td className="py-2"><Badge status={tx.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
