import { gql } from '@apollo/client';

// ── Customer ──

export const CUSTOMER_APPLY = gql`
  mutation CustomerApply($input: CustomerApplyInput!) {
    customerApply(input: $input) {
      id
      requestNumber
      accountType
      initialDeposit
      status
      createdAt
    }
  }
`;

export const CUSTOMER_LOGIN = gql`
  mutation CustomerLogin($input: CustomerLoginInput!) {
    customerLogin(input: $input) {
      token
      role
      id
      email
      name
      customerId
    }
  }
`;

// ── Banker ──

export const BANKER_REGISTER = gql`
  mutation BankerRegister($input: BankerRegisterInput!) {
    bankerRegister(input: $input) {
      token
      role
      id
      name
    }
  }
`;

export const BANKER_LOGIN = gql`
  mutation BankerLogin($input: BankerLoginInput!) {
    bankerLogin(input: $input) {
      token
      role
      id
      name
    }
  }
`;
