import { gql } from '@apollo/client';

// ── Queries ──

export const GET_ACCOUNTS_BY_CUSTOMER = gql`
  query AccountsByCustomer($customerId: ID!) {
    accountsByCustomer(customerId: $customerId) {
      id accountNumber accountType status balance currency createdAt
    }
  }
`;

export const GET_ACCOUNT = gql`
  query Account($id: ID!) {
    account(id: $id) {
      id accountNumber accountType status balance currency customerId createdAt updatedAt
    }
  }
`;

export const GET_ACCOUNT_BALANCE = gql`
  query AccountBalance($accountId: ID!) {
    accountBalance(accountId: $accountId) {
      accountId accountNumber balance currency availableBalance lastTransactionDate
    }
  }
`;

export const GET_ACCOUNT_REQUESTS_BY_CUSTOMER = gql`
  query AccountRequestsByCustomer($customerId: ID!) {
    accountRequestsByCustomer(customerId: $customerId) {
      id requestNumber accountType initialDeposit status reviewNotes createdAt
    }
  }
`;

export const GET_ALL_ACCOUNT_REQUESTS = gql`
  query AccountRequests {
    accountRequests {
      id requestNumber accountType customerId initialDeposit status reviewNotes reviewedBy createdAt
    }
  }
`;

export const GET_ACCOUNT_TRANSACTIONS = gql`
  query AccountTransactions($accountId: ID!) {
    accountTransactions(accountId: $accountId) {
      id accountId amount type balanceBefore balanceAfter description createdAt
    }
  }
`;

// ── Mutations ──

export const REQUEST_ACCOUNT = gql`
  mutation RequestAccount($input: RequestAccountInput!) {
    requestAccount(input: $input) {
      id requestNumber accountType initialDeposit status createdAt
    }
  }
`;

export const APPROVE_ACCOUNT = gql`
  mutation ApproveAccount($input: ApproveAccountInput!) {
    approveAccount(input: $input) {
      id requestNumber status reviewNotes accountId
    }
  }
`;

export const DEPOSIT = gql`
  mutation Deposit($input: DepositInput!) {
    deposit(input: $input) {
      id accountNumber balance
    }
  }
`;

export const WITHDRAW = gql`
  mutation Withdraw($input: WithdrawInput!) {
    withdraw(input: $input) {
      id accountNumber balance
    }
  }
`;
