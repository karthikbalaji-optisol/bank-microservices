import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@apollo/client';
import { CUSTOMER_APPLY } from '../../graphql/auth';

type AccountType = 'SAVINGS' | 'CHECKING' | 'FIXED_DEPOSIT' | 'CURRENT';

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: string;
  phone: string;
  identificationNumber: string;
  accountType: AccountType;
  currency: string;
  initialDeposit: number;
}

const initialForm: FormState = {
  firstName: '',
  lastName: '',
  email: '',
  dateOfBirth: '',
  phone: '',
  identificationNumber: '',
  accountType: 'SAVINGS',
  currency: 'USD',
  initialDeposit: 0,
};

export default function ApplyAccountPublic() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [error, setError] = useState('');
  const [customerApply, { loading, data }] = useMutation(CUSTOMER_APPLY);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Client-side format check
    if (!/^\d{2}-\d{2}-\d{4}$/.test(form.dateOfBirth)) {
      setError('Date of birth must be in dd-mm-yyyy format');
      return;
    }

    try {
      await customerApply({
        variables: {
          input: {
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email,
            dateOfBirth: form.dateOfBirth,
            phone: form.phone || undefined,
            identificationNumber: form.identificationNumber,
            accountType: form.accountType,
            currency: form.currency,
            initialDeposit: form.initialDeposit,
          },
        },
      });
    } catch (err: any) {
      setError(
        err?.graphQLErrors?.[0]?.message ||
          err?.message ||
          'Application failed. Please try again.',
      );
    }
  };

  const successData = data?.customerApply;

  const set = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-600 to-primary-900 py-12 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <span className="text-5xl">🏛</span>
          <h1 className="text-3xl font-bold text-white mt-4">Open an Account</h1>
          <p className="text-primary-200 mt-1">Fill in your details to apply for a bank account</p>
        </div>

        {successData ? (
          <div className="card bg-emerald-50 border-emerald-200 text-center">
            <span className="text-4xl">✅</span>
            <h2 className="text-lg font-semibold text-emerald-800 mt-4 mb-2">
              Application Submitted!
            </h2>
            <p className="text-emerald-700 text-sm">
              Your request number is <strong>{successData.requestNumber}</strong>.
            </p>
            <p className="text-emerald-600 text-xs mt-1">
              Status: <strong>{successData.status}</strong>
            </p>
            <p className="text-slate-500 text-xs mt-4">
              A banker will review your application. Once approved, you can{' '}
              <Link to="/login" className="text-primary-600 font-medium hover:underline">
                log in
              </Link>{' '}
              using your email and date of birth.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card space-y-4">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <h2 className="text-lg font-semibold text-slate-800">Personal Information</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">First Name</label>
                <input type="text" className="input" value={form.firstName} onChange={set('firstName')} required />
              </div>
              <div>
                <label className="label">Last Name</label>
                <input type="text" className="input" value={form.lastName} onChange={set('lastName')} required />
              </div>
            </div>

            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={form.email} onChange={set('email')} required />
            </div>

            <div>
              <label className="label">Date of Birth</label>
              <input
                type="text"
                className="input"
                placeholder="dd-mm-yyyy"
                value={form.dateOfBirth}
                onChange={set('dateOfBirth')}
                required
                maxLength={10}
              />
              <p className="text-xs text-slate-400 mt-1">Strict format: dd-mm-yyyy — this is your login credential</p>
            </div>

            <div>
              <label className="label">Phone (optional)</label>
              <input type="text" className="input" value={form.phone} onChange={set('phone')} />
            </div>

            <div>
              <label className="label">Identification Number</label>
              <input
                type="text"
                className="input"
                value={form.identificationNumber}
                onChange={set('identificationNumber')}
                required
              />
            </div>

            <hr className="border-slate-200" />

            <h2 className="text-lg font-semibold text-slate-800">Account Details</h2>

            <div>
              <label className="label">Account Type</label>
              <select className="input" value={form.accountType} onChange={set('accountType') as any}>
                <option value="SAVINGS">Savings</option>
                <option value="CHECKING">Checking</option>
                <option value="FIXED_DEPOSIT">Fixed Deposit</option>
                <option value="CURRENT">Current</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Currency</label>
                <input type="text" className="input" value={form.currency} onChange={set('currency')} maxLength={3} />
              </div>
              <div>
                <label className="label">Initial Deposit</label>
                <input
                  type="number"
                  className="input"
                  min={0}
                  step={0.01}
                  value={form.initialDeposit}
                  onChange={(e) => setForm((f) => ({ ...f, initialDeposit: parseFloat(e.target.value) || 0 }))}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Submitting…' : 'Submit Application'}
            </button>

            <p className="text-center text-sm text-slate-400">
              Already have an account?{' '}
              <Link to="/login" className="text-primary-600 font-medium hover:underline">
                Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
