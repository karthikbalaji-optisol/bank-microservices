export const GATEWAY_URL = '/graphql';

export const ROLES = { BANKER: 'BANKER', CUSTOMER: 'CUSTOMER' } as const;
export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ACCOUNT_TYPES = ['SAVINGS', 'CHECKING', 'FIXED_DEPOSIT', 'CURRENT'] as const;
export const LOAN_TYPES = ['PERSONAL', 'HOME', 'AUTO', 'BUSINESS', 'EDUCATION'] as const;
export const CARD_TYPES = ['DEBIT', 'CREDIT', 'PREPAID'] as const;

export const TOKEN_KEY = 'bank_access_token';
export const USER_KEY = 'bank_user';
