import type { JobStatus } from '../types/api';

type Status = JobStatus | 'online' | 'offline' | 'pending';
const translations: Record<Status, string> = {
  running: 'En proceso', succeeded: 'Completado', failed: 'Fallido',
  online: 'Operativo', offline: 'No disponible', pending: 'Sin datos'
};
export function StatusPill({ status }: { status: Status }) {
  return <span className={`pill pill-${status}`}><span className="pill-dot"/>{translations[status]}</span>;
}
