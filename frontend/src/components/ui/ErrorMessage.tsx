import type { ApolloError } from '@apollo/client';

interface Props {
  error?: ApolloError | Error | string | null;
  className?: string;
}

export default function ErrorMessage({ error, className = '' }: Props) {
  if (!error) return null;
  const message = typeof error === 'string' ? error : error.message;
  return (
    <div className={`rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700 ${className}`}>
      <p className="font-medium">Error</p>
      <p className="mt-1">{message}</p>
    </div>
  );
}
