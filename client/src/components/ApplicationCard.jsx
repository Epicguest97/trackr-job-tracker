import { STATUSES, formatDate } from '../utils/status';

export default function ApplicationCard({ app, onEdit, onDelete, onStatusChange, statusBusy = false }) {
  return (
    <article className={`card status-${app.status}`}>
      <div className="card-main">
        <div className="card-title">
          <h3>{app.role}</h3>
          <p className="company">
            {app.company}
            {app.location && <span className="muted"> · {app.location}</span>}
          </p>
        </div>
        <div className="card-meta">
          <span>{app.appliedDate ? `Applied ${formatDate(app.appliedDate)}` : 'Not applied yet'}</span>
          {app.followUpDate && <span>Follow up {formatDate(app.followUpDate)}</span>}
          {app.salary && <span>{app.salary}</span>}
          {app.jobUrl && (
            <a href={app.jobUrl} target="_blank" rel="noopener noreferrer">Posting ↗</a>
          )}
        </div>
        {app.notes && <p className="card-notes">{app.notes}</p>}
      </div>
      <div className="card-actions">
        <select
          className={`status-select status-${app.status}`}
          value={app.status}
          onChange={(e) => onStatusChange(app, e.target.value)}
          disabled={statusBusy}
          aria-label={`Status for ${app.role} at ${app.company}`}
        >
          {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <div className="card-buttons">
          <button className="btn btn-ghost btn-sm" onClick={() => onEdit(app)}>Edit</button>
          <button className="btn btn-ghost btn-sm danger-text" onClick={() => onDelete(app)}>Delete</button>
        </div>
      </div>
    </article>
  );
}
