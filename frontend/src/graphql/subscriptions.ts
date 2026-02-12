import { gql } from '@apollo/client';

// ── Account Service ──────────────────────────────────────────────────
export const ACCOUNT_REQUEST_UPDATED = gql`
  subscription AccountRequestUpdated($customerId: ID!) {
    accountRequestUpdated(customerId: $customerId) {
      id
      requestNumber
      accountType
      currency
      initialDeposit
      customerId
      status
      reviewedBy
      reviewNotes
      reviewedAt
      accountId
      createdAt
      updatedAt
    }
  }
`;

// ── Loan Service ─────────────────────────────────────────────────────
export const LOAN_STATUS_UPDATED = gql`
  subscription LoanStatusUpdated($customerId: ID!) {
    loanStatusUpdated(customerId: $customerId) {
      id
      loanNumber
      loanType
      principalAmount
      interestRate
      termMonths
      disbursedAmount
      outstandingAmount
      totalRepaid
      monthlyPayment
      status
      accountId
      customerId
      purpose
      reviewedBy
      reviewNotes
      disbursementDate
      createdAt
      updatedAt
    }
  }
`;

// ── Card Service ─────────────────────────────────────────────────────
export const CARD_APPLICATION_UPDATED = gql`
  subscription CardApplicationUpdated($customerId: ID!) {
    cardApplicationUpdated(customerId: $customerId) {
      id
      applicationNumber
      cardType
      accountId
      customerId
      requestedCreditLimit
      status
      reviewedBy
      reviewNotes
      cardId
      createdAt
      updatedAt
    }
  }
`;

// ═════════════════════════════════════════════════════════════════════
//  BANKER-FACING SUBSCRIPTIONS (new requests from customers)
// ═════════════════════════════════════════════════════════════════════

export const NEW_ACCOUNT_REQUEST = gql`
  subscription NewAccountRequest {
    newAccountRequest {
      id
      requestNumber
      accountType
      currency
      initialDeposit
      customerId
      status
      createdAt
    }
  }
`;

export const NEW_LOAN_APPLICATION = gql`
  subscription NewLoanApplication {
    newLoanApplication {
      id
      loanNumber
      loanType
      principalAmount
      interestRate
      termMonths
      monthlyPayment
      status
      accountId
      customerId
      purpose
      createdAt
    }
  }
`;

export const NEW_CARD_APPLICATION = gql`
  subscription NewCardApplication {
    newCardApplication {
      id
      applicationNumber
      cardType
      accountId
      customerId
      requestedCreditLimit
      status
      createdAt
    }
  }
`;
