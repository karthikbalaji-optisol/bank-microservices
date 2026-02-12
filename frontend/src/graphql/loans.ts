import { gql } from '@apollo/client';

// ── Queries ──

export const GET_LOANS_BY_CUSTOMER = gql`
  query LoansByCustomer($customerId: ID!) {
    loansByCustomer(customerId: $customerId) {
      id loanNumber loanType principalAmount interestRate termMonths
      disbursedAmount outstandingAmount totalRepaid monthlyPayment
      status purpose createdAt
    }
  }
`;

export const GET_LOAN = gql`
  query Loan($id: ID!) {
    loan(id: $id) {
      id loanNumber loanType principalAmount interestRate termMonths
      disbursedAmount outstandingAmount totalRepaid monthlyPayment
      status accountId customerId purpose reviewNotes disbursementDate createdAt
    }
  }
`;

export const GET_LOAN_OUTSTANDING = gql`
  query LoanOutstanding($loanId: ID!) {
    loanOutstanding(loanId: $loanId) {
      loanId loanNumber principalAmount disbursedAmount outstandingAmount
      totalRepaid interestRate monthlyPayment termMonths remainingPayments status asOf
    }
  }
`;

export const GET_ALL_LOANS = gql`
  query Loans {
    loans {
      id loanNumber loanType principalAmount interestRate termMonths
      status customerId accountId purpose createdAt reviewedBy
    }
  }
`;

export const GET_LOAN_PAYMENTS = gql`
  query LoanPayments($loanId: ID!) {
    loanPayments(loanId: $loanId) {
      id loanId amount principalPortion interestPortion paymentDate status createdAt
    }
  }
`;

// ── Mutations ──

export const APPLY_LOAN = gql`
  mutation ApplyLoan($input: ApplyLoanInput!) {
    applyLoan(input: $input) {
      id loanNumber loanType principalAmount interestRate termMonths status
    }
  }
`;

export const APPROVE_LOAN = gql`
  mutation ApproveLoan($input: ApproveLoanInput!) {
    approveLoan(input: $input) {
      id loanNumber status disbursedAmount disbursementDate reviewNotes
    }
  }
`;

export const REPAY_LOAN = gql`
  mutation RepayLoan($input: RepayLoanInput!) {
    repayLoan(input: $input) {
      id loanId amount principalPortion interestPortion paymentDate status
    }
  }
`;
