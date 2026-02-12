export function formatCurrency(amount: number | string, currency = 'USD'): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(num);
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(new Date(date));
}

export function formatShortDate(date: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  }).format(new Date(date));
}

export function maskCardNumber(num: string): string {
  return `•••• •••• •••• ${num.slice(-4)}`;
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    ACTIVE: 'bg-emerald-100 text-emerald-800',
    APPROVED: 'bg-emerald-100 text-emerald-800',
    COMPLETED: 'bg-emerald-100 text-emerald-800',
    CLOSED: 'bg-slate-100 text-slate-800',
    PENDING: 'bg-amber-100 text-amber-800',
    REJECTED: 'bg-red-100 text-red-800',
    DISBURSED: 'bg-blue-100 text-blue-800',
    BLOCKED: 'bg-red-100 text-red-800',
    CANCELLED: 'bg-slate-100 text-slate-800',
    DEFAULTED: 'bg-red-100 text-red-800',
    INACTIVE: 'bg-slate-100 text-slate-800',
  };
  return map[status] || 'bg-slate-100 text-slate-800';
}
