import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import { useAuth } from '../../auth/AuthContext';
import {
  GET_CARDS_BY_CUSTOMER,
  CARD_REPAYMENT,
} from '../../graphql/cards';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorMessage from '../../components/ui/ErrorMessage';
import Badge from '../../components/ui/Badge';
import { formatCurrency, maskCardNumber } from '../../utils/formatters';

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
  accountId: string;
  createdAt: string;
}

interface CardsByCustomerData {
  cardsByCustomer: Card[];
}

interface CardRepaymentData {
  cardRepayment: {
    id: string;
    cardId: string;
    amount: number;
    balanceBefore: number;
    balanceAfter: number;
  };
}

interface CardRepaymentVars {
  input: { cardId: string; amount: number };
}

export default function CardRepayment() {
  const { user } = useAuth();
  const customerId = user?.customerId ?? '';

  const [selectedCardId, setSelectedCardId] = useState('');
  const [repayAmount, setRepayAmount] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const { data: cardsData, loading: cardsLoading, error: cardsError, refetch } = useQuery<
    CardsByCustomerData
  >(GET_CARDS_BY_CUSTOMER, {
    variables: { customerId },
    skip: !customerId,
  });

  const [cardRepayment, { loading: repayLoading, error: repayError }] = useMutation<
    CardRepaymentData,
    CardRepaymentVars
  >(CARD_REPAYMENT, {
    onCompleted: (data) => {
      setRepayAmount('');
      refetch();
      if (data?.cardRepayment) {
        setSuccessMessage(
          `Repayment successful. Updated available limit: ${formatCurrency(data.cardRepayment.balanceAfter)}`
        );
        setTimeout(() => setSuccessMessage(null), 5000);
      }
    },
  });

  const creditCards = (cardsData?.cardsByCustomer ?? []).filter(
    (c) => c.cardType === 'CREDIT' && c.status === 'ACTIVE'
  );

  const selectedCard = creditCards.find((c) => c.id === selectedCardId);
  const outstandingBalance =
    selectedCard && selectedCard.creditLimit != null && selectedCard.availableLimit != null
      ? selectedCard.creditLimit - selectedCard.availableLimit
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(repayAmount);
    if (!selectedCardId || isNaN(amount) || amount <= 0) return;

    cardRepayment({
      variables: {
        input: { cardId: selectedCardId, amount },
      },
    });
  };

  if (cardsLoading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-800">Card Repayment</h1>

      <ErrorMessage error={cardsError || repayError} />

      {successMessage && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-emerald-800">
          <p className="font-medium">{successMessage}</p>
        </div>
      )}

      {creditCards.length === 0 ? (
        <div className="card text-center text-slate-500 py-12">
          No active credit cards found. Apply for a credit card first.
        </div>
      ) : (
        <>
          <div className="card">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Your Credit Cards</h2>
            <div className="space-y-3">
              {creditCards.map((card) => {
                const balance =
                  (card.creditLimit ?? 0) - (card.availableLimit ?? 0);
                return (
                  <div
                    key={card.id}
                    className={`p-4 rounded-lg border ${
                      selectedCardId === card.id
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono font-medium">{maskCardNumber(card.cardNumber)}</span>
                        <span className="ml-2"><Badge status={card.status} /></span>
                      </div>
                      <div className="text-sm">
                        <span>Outstanding: {formatCurrency(balance)}</span>
                        <span className="ml-3 text-slate-500">
                          Limit: {formatCurrency(card.creditLimit ?? 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="card max-w-md space-y-4">
            <h3 className="font-semibold text-slate-800">Make a Repayment</h3>

            <div>
              <label className="label">Select Card</label>
              <select
                className="input"
                value={selectedCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
                required
              >
                <option value="">Select a credit card</option>
                {creditCards.map((card) => {
                  const balance = (card.creditLimit ?? 0) - (card.availableLimit ?? 0);
                  return (
                    <option key={card.id} value={card.id}>
                      {maskCardNumber(card.cardNumber)} – Outstanding: {formatCurrency(balance)}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedCard && outstandingBalance > 0 && (
              <>
                <p className="text-sm text-slate-600">
                  Outstanding balance: {formatCurrency(outstandingBalance)}
                </p>
                <div>
                  <label className="label">Amount</label>
                  <input
                    type="number"
                    className="input"
                    min="0.01"
                    step="0.01"
                    placeholder="e.g. 200"
                    value={repayAmount}
                    onChange={(e) => setRepayAmount(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" disabled={repayLoading} className="btn-primary">
                  {repayLoading ? 'Processing…' : 'Make Repayment'}
                </button>
              </>
            )}

            {selectedCard && outstandingBalance <= 0 && (
              <p className="text-emerald-600 text-sm">No outstanding balance on this card.</p>
            )}
          </form>
        </>
      )}
    </div>
  );
}
