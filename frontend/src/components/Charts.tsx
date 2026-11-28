import type { TrainingReport } from '../types/api';
import { integer, percent, quantity } from '../lib/format';

const palette = ['#5959d8', '#28b58e', '#f2a957', '#de76a8', '#4a96d8', '#b0b6d9'];

export function ClusterChart({ sizes, unit = 'líneas presupuestarias' }: { sizes?: number[]; unit?: string }) {
  if (!sizes?.length) return <div className="empty-chart">No hay clústeres disponibles. Selecciona un entrenamiento completado.</div>;
  const total = sizes.reduce((sum, size) => sum + size, 0);
  if (total <= 0) return <div className="empty-chart">Todavía no hay registros asignados.</div>;
  return <div className="cluster-chart">
    <div className="stacked-bar" role="img" aria-label={`Distribución de ${integer(total)} ${unit} en ${sizes.length} clústeres`}>
      {sizes.map((size, i) => <div key={i} style={{ width: `${size / total * 100}%`, backgroundColor: palette[i % palette.length] }}/>) }
    </div>
    <div className="cluster-items">
      {sizes.map((size, i) => <div className="cluster-item" key={i}>
        <span className="cluster-symbol" style={{ background: palette[i % palette.length] }}/>
        <div className="cluster-item-copy"><span>Clúster {i}</span><strong>{integer(size)}</strong><small>{percent(size / total)} de {unit}</small></div>
      </div>)}
    </div>
  </div>;
}

export function InertiaChart({ report }: { report: TrainingReport | null }) {
  const history = report?.history ?? [];
  const valid = history.filter(x => Number.isFinite(x.inertia_before_update));
  if (!valid.length) return <div className="empty-chart">El historial de convergencia estará disponible al finalizar el entrenamiento.</div>;

  const width = 640, height = 220, padLeft = 58, padRight = 22, padTop = 18, padBottom = 42;
  const xs = valid.map((_, i) => padLeft + i * ((width - padLeft - padRight) / Math.max(1, valid.length - 1)));
  const values = valid.map(x => x.inertia_before_update);
  const max = Math.max(...values), min = Math.min(...values);
  const range = Math.max(1, max - min);
  const ys = values.map(v => padTop + (max - v) / range * (height - padTop - padBottom));
  const points = valid.map((_, i) => `${xs[i]},${ys[i]}`).join(' ');
  const label = (v: number) => v >= 1e6 ? `${(v / 1e6).toFixed(1)} M` : quantity(v);
  return <div className="plot-wrap">
    <svg role="img" aria-label={`Convergencia de inercia en ${valid.length} iteraciones`} viewBox={`0 0 ${width} ${height}`}>
      {[0, 0.5, 1].map(f => {
        const y = padTop + f * (height - padTop - padBottom);
        const value = max - f * range;
        return <g key={f}><line x1={padLeft} x2={width - padRight} y1={y} y2={y} stroke="#e6e9f3" strokeDasharray="5 5"/>
          <text x={padLeft - 11} y={y + 4} fill="#9299ac" fontSize="12" textAnchor="end">{label(value)}</text></g>;
      })}
      <polyline points={points} fill="none" stroke="#5959d8" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
      {valid.map((entry, i) => <g key={i}>
        <circle cx={xs[i]} cy={ys[i]} r="5" fill="#5959d8" stroke="white" strokeWidth="2"/>
        {(i === 0 || i === valid.length - 1 || valid.length < 10) && <text x={xs[i]} y={height - 14} fill="#7d859d" fontSize="12" textAnchor="middle">{entry.iteration}</text>}
      </g>)}
      <text x={width - padRight} y={height - 14} textAnchor="end" fill="#9aa2b2" fontSize="11">Iteración</text>
    </svg>
    <div className="chart-foot">La gráfica muestra la inercia calculada <strong>antes</strong> de actualizar los centroides en cada iteración.</div>
  </div>;
}
