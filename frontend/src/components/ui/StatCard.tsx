interface Props {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: string;
  color?: 'blue' | 'green' | 'amber' | 'red' | 'slate';
}

const bgMap = {
  blue: 'bg-blue-50 text-blue-600',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  red: 'bg-red-50 text-red-600',
  slate: 'bg-slate-100 text-slate-600',
};

export default function StatCard({ title, value, subtitle, icon, color = 'blue' }: Props) {
  return (
    <div className="card flex items-start gap-4">
      {icon && (
        <div className={`flex h-12 w-12 items-center justify-center rounded-lg text-xl ${bgMap[color]}`}>
          {icon}
        </div>
      )}
      <div>
        <p className="text-sm text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}
