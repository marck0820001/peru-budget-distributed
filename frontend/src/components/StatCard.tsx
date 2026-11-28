import type { ReactNode } from 'react';

export function StatCard({ title, value, detail, icon, accent = 'blue' }: {
  title: string; value: string; detail: string; icon: ReactNode; accent?: 'blue' | 'violet' | 'green' | 'amber';
}) {
  return <article className="stat-card">
    <div className="stat-head"><span className="stat-title">{title}</span><span className={`stat-icon icon-${accent}`}>{icon}</span></div>
    <div className="stat-value">{value}</div>
    <div className="stat-foot">{detail}</div>
  </article>;
}
