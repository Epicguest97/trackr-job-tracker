import { STATUSES } from '../utils/status';

/** Pipeline overview: one tile per status (clickable to filter) plus the response rate. */
export default function StatsBar({ stats, activeStatus, onSelect }) {
  if (!stats) return null;
  return (
    <section className="stats" aria-label="Application pipeline">
      <button
        className={`stat stat-total ${activeStatus === '' ? 'active' : ''}`}
        onClick={() => onSelect('')}
      >
        <span className="stat-value">{stats.total}</span>
        <span className="stat-label">All</span>
      </button>
      {STATUSES.map(({ value, label }) => (
        <button
          key={value}
          className={`stat stat-${value} ${activeStatus === value ? 'active' : ''}`}
          onClick={() => onSelect(activeStatus === value ? '' : value)}
          aria-pressed={activeStatus === value}
        >
          <span className="stat-value">{stats.byStatus[value]}</span>
          <span className="stat-label">{label}</span>
        </button>
      ))}
      <div className="stat stat-rate" title="Share of sent applications that got any reply (interview, offer or rejection)">
        <span className="stat-value">{stats.responseRate}%</span>
        <span className="stat-label">Response rate</span>
      </div>
    </section>
  );
}
