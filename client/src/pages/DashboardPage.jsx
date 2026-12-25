import { useCallback, useEffect, useRef, useState } from 'react';
import { applicationsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useDebounce from '../utils/useDebounce';
import StatsBar from '../components/StatsBar';
import ApplicationCard from '../components/ApplicationCard';
import ApplicationForm from '../components/ApplicationForm';
import ConfirmDialog from '../components/ConfirmDialog';
import Spinner from '../components/Spinner';

const PAGE_SIZE = 10;

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const [filters, setFilters] = useState({ status: '', search: '', sort: 'newest', page: 1 });
  const debouncedSearch = useDebounce(filters.search);
  // Typing is debounced, but clearing the search (✕ or "Clear filters") applies at once.
  const effectiveSearch = filters.search === '' ? '' : debouncedSearch;

  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | application
  const [deleting, setDeleting] = useState(null);
  // Ids whose status PATCH is in flight; their dropdown is disabled so rapid
  // changes can't reach the server out of order.
  const [statusPending, setStatusPending] = useState(() => new Set());

  // Each load gets an id; only the latest one may update state, so a slow
  // response for an old search term can't overwrite results for a newer one.
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++latestRequest.current;
    try {
      const [list, s] = await Promise.all([
        applicationsApi.list({
          status: filters.status,
          search: effectiveSearch,
          sort: filters.sort,
          page: filters.page,
          limit: PAGE_SIZE,
        }),
        applicationsApi.stats(),
      ]);
      if (requestId !== latestRequest.current) return;
      // If a delete emptied the last page, step back one page.
      if (list.items.length === 0 && filters.page > 1) {
        setFilters((f) => ({ ...f, page: f.page - 1 }));
        return;
      }
      setData(list);
      setStats(s);
      setError('');
    } catch (err) {
      if (requestId === latestRequest.current) setError(err.message);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [filters.status, filters.sort, filters.page, effectiveSearch]);

  // While a search debounce is pending, the page reset from typing would otherwise
  // fire a request with the old term; wait for the debounce to settle instead.
  const searchPending = filters.search !== effectiveSearch;

  useEffect(() => {
    if (searchPending) return;
    // load() only sets state after awaiting the API, so this doesn't cause a synchronous re-render.
    // oxlint-disable-next-line react/set-state-in-effect
    load();
  }, [load, searchPending]);

  const updateFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value, page: key === 'page' ? value : 1 }));

  async function handleSave(body) {
    if (editing === 'new') await applicationsApi.create(body);
    else await applicationsApi.update(editing._id, body);
    await load();
  }

  async function handleStatusChange(app, status) {
    const setStatus = (value) =>
      setData((d) => ({ ...d, items: d.items.map((a) => (a._id === app._id ? { ...a, status: value } : a)) }));
    // Optimistic update so the dropdown feels instant; reload to sync stats/order.
    setStatus(status);
    setStatusPending((s) => new Set(s).add(app._id));
    try {
      await applicationsApi.update(app._id, { status });
    } catch (err) {
      // Roll back locally and skip the reload: a successful load() clears the error,
      // so the user would never see why their change didn't stick.
      setStatus(app.status);
      setError(`Could not update status: ${err.message}`);
      return;
    } finally {
      setStatusPending((s) => {
        const next = new Set(s);
        next.delete(app._id);
        return next;
      });
    }
    await load();
  }

  async function handleDelete() {
    try {
      await applicationsApi.remove(deleting._id);
    } catch (err) {
      // 404 means it's already gone (e.g. deleted in another tab): treat as done.
      // Anything else is re-thrown so ConfirmDialog shows it.
      if (err.status !== 404) throw err;
    }
    await load();
  }

  const hasFilters = filters.status || effectiveSearch;

  return (
    <div className="layout">
      <header className="topbar">
        <span className="logo">Trackr</span>
        <div className="topbar-right">
          <span className="muted">Hi, {user.name.split(' ')[0]}</span>
          <button className="btn btn-ghost btn-sm" onClick={logout}>Log out</button>
        </div>
      </header>

      <main className="container">
        <div className="page-head">
          <div>
            <h1>Your applications</h1>
            <p className="muted">Click a stage to filter. Change a status straight from the list.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setEditing('new')}>+ Add application</button>
        </div>

        <StatsBar stats={stats} activeStatus={filters.status} onSelect={(s) => updateFilter('status', s)} />

        <div className="toolbar">
          <input
            type="search"
            className="search"
            placeholder="Search company, role or location…"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            aria-label="Search applications"
          />
          <select value={filters.sort} onChange={(e) => updateFilter('sort', e.target.value)} aria-label="Sort by">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="company">Company A–Z</option>
          </select>
        </div>

        {error && (
          <div className="banner-error" role="alert">
            {error} <button className="link-btn" onClick={load}>Retry</button>
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          // A failed load leaves items empty; the error banner explains it, so don't
          // also claim the account has no applications.
          error ? null : (
          <div className="empty">
            {hasFilters ? (
              <>
                <h3>No matches</h3>
                <p className="muted">Try a different search or clear the status filter.</p>
                <button className="btn btn-ghost" onClick={() => setFilters((f) => ({ ...f, status: '', search: '', page: 1 }))}>
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <h3>No applications yet</h3>
                <p className="muted">Add the jobs you're interested in or have applied to, and track them from wishlist to offer.</p>
                <button className="btn btn-primary" onClick={() => setEditing('new')}>Add your first application</button>
              </>
            )}
          </div>
          )
        ) : (
          <>
            <div className="list">
              {data.items.map((app) => (
                <ApplicationCard
                  key={app._id}
                  app={app}
                  onEdit={setEditing}
                  onDelete={setDeleting}
                  onStatusChange={handleStatusChange}
                  statusBusy={statusPending.has(app._id)}
                />
              ))}
            </div>
            {data.totalPages > 1 && (
              <nav className="pagination" aria-label="Pagination">
                <button className="btn btn-ghost btn-sm" disabled={filters.page <= 1} onClick={() => updateFilter('page', filters.page - 1)}>
                  ← Prev
                </button>
                <span className="muted">Page {filters.page} of {data.totalPages}</span>
                <button className="btn btn-ghost btn-sm" disabled={filters.page >= data.totalPages} onClick={() => updateFilter('page', filters.page + 1)}>
                  Next →
                </button>
              </nav>
            )}
          </>
        )}
      </main>

      {editing && (
        <ApplicationForm
          initial={editing === 'new' ? null : editing}
          onSubmit={handleSave}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete application?"
          message={`This permanently removes "${deleting.role}" at ${deleting.company}.`}
          onConfirm={handleDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
