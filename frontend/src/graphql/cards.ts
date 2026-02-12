import { gql } from '@apollo/client';

// ── Queries ──

export const GET_CARDS_BY_CUSTOMER = gql`
  query CardsByCustomer($customerId: ID!) {
    cardsByCustomer(customerId: $customerId) {
      id cardNumber cardType expiryDate status creditLimit availableLimit
      totalSpent totalRepaid dailyLimit isContactless accountId createdAt
    }
  }
`;

export const GET_CARD = gql`
  query Card($id: ID!) {
    card(id: $id) {
      id cardNumber cardType expiryDate status creditLimit availableLimit
      totalSpent totalRepaid dailyLimit isContactless accountId customerId createdAt
    }
  }
`;

export const GET_CARD_TRANSACTIONS = gql`
  query CardTransactions($cardId: ID!) {
    cardTransactions(cardId: $cardId) {
      id cardId amount merchantName transactionType status
      balanceBefore balanceAfter transactionDate description
    }
  }
`;

export const GET_CARD_APPLICATIONS_BY_CUSTOMER = gql`
  query CardApplicationsByCustomer($customerId: ID!) {
    cardApplicationsByCustomer(customerId: $customerId) {
      id applicationNumber cardType accountId requestedCreditLimit status
      reviewNotes cardId createdAt
    }
  }
`;

export const GET_ALL_CARD_APPLICATIONS = gql`
  query CardApplications {
    cardApplications {
      id applicationNumber cardType accountId customerId requestedCreditLimit
      status reviewNotes reviewedBy cardId createdAt
    }
  }
`;

// ── Mutations ──

export const APPLY_CARD = gql`
  mutation ApplyCard($input: ApplyCardInput!) {
    applyCard(input: $input) {
      id applicationNumber cardType status createdAt
    }
  }
`;

export const APPROVE_CARD = gql`
  mutation ApproveCard($input: ApproveCardInput!) {
    approveCard(input: $input) {
      id applicationNumber status cardId reviewNotes
    }
  }
`;

export const CARD_USAGE = gql`
  mutation CardUsage($input: CardUsageInput!) {
    cardUsage(input: $input) {
      id cardId amount merchantName transactionType status transactionDate
    }
  }
`;

export const CARD_REPAYMENT = gql`
  mutation CardRepayment($input: CardRepaymentInput!) {
    cardRepayment(input: $input) {
      id cardId amount transactionType status balanceBefore balanceAfter
    }
  }
`;
