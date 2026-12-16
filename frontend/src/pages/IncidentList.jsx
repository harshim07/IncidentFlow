import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Eye, Pencil, Trash2 } from 'lucide-react';
import { incidentService } from '../services/api';
import { useIncidents } from '../hooks/useIncidents';
import { useAuth } from '../hooks/useAuth';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Loading from '../components/common/Loading';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';

const SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['Open', 'In Progress', 'Resolved'];
const PAGE_SIZE = 10;

export default function IncidentList() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { deleteIncident, loading: deleting } = useIncidents();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { limit: PAGE_SIZE, skip: page * PAGE_SIZE };
      if (search.trim()) params.title = search.trim();
      if (severity) params.severity = severity;
      if (status) params.status = status;
      const { data } = await incidentService.list(params);
      setIncidents(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load incidents.');
    } finally {
      setLoading(false);
    }
  }, [search, severity, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const resetPage = (fn) => (value) => {
    fn(value);
    setPage(0);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteIncident(deleteTarget._id);
      setDeleteTarget(null);
      load();
    } catch {
      setDeleteTarget(null);
      setError('Could not delete this incident.');
    }
  };

  const hasMore = incidents.length === PAGE_SIZE;

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Incidents</h1>
          <p className="page-subtitle">Shared incident queue for the whole team.</p>
        </div>
        {isAdmin && (
          <Link to="/incidents/new" className="btn btn-primary">
            <Plus size={18} aria-hidden="true" /> New incident
          </Link>
        )}
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <label className="sr-only" htmlFor="incident-search">Search by title</label>
          <input
            id="incident-search"
            type="search"
            placeholder="Search by title…"
            value={search}
            onChange={(e) => resetPage(setSearch)(e.target.value)}
          />
        </div>
        <div className="form-field filter-field">
          <label className="sr-only" htmlFor="severity-filter">Filter by severity</label>
          <select
            id="severity-filter"
            className="form-control"
            value={severity}
            onChange={(e) => resetPage(setSeverity)(e.target.value)}
          >
            <option value="">All severities</option>
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="form-field filter-field">
          <label className="sr-only" htmlFor="status-filter">Filter by status</label>
          <select
            id="status-filter"
            className="form-control"
            value={status}
            onChange={(e) => resetPage(setStatus)(e.target.value)}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <Loading message="Loading incidents…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : incidents.length === 0 ? (
        <EmptyState
          message="No incidents match your filters."
          actionLabel={isAdmin ? 'Create an incident' : undefined}
          onAction={isAdmin ? () => navigate('/incidents/new') : undefined}
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="incident-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Service</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Assigned to</th>
                  <th>Created by</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((incident) => (
                  <tr key={incident._id}>
                    <td data-label="Title">{incident.title}</td>
                    <td data-label="Service">{incident.affectedService}</td>
                    <td data-label="Severity"><Badge value={incident.severity} type="severity" /></td>
                    <td data-label="Status"><Badge value={incident.status} type="status" /></td>
                    <td data-label="Assigned to">{incident.assignedTo?.name || 'Unassigned'}</td>
                    <td data-label="Created by">{incident.createdBy?.name || incident.user?.name || 'Unknown'}</td>
                    <td data-label="Created">{new Date(incident.createdAt).toLocaleDateString()}</td>
                    <td data-label="Actions">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`View ${incident.title}`}
                          onClick={() => navigate(`/incidents/${incident._id}`)}
                        >
                          <Eye size={17} aria-hidden="true" />
                        </button>
                        {(isAdmin ||
                          String(incident.assignedTo?._id || incident.assignedTo) === String(user?.id)) && (
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={isAdmin ? `Edit ${incident.title}` : `Update ${incident.title}`}
                            onClick={() => navigate(`/incidents/${incident._id}/edit`)}
                          >
                            <Pencil size={17} aria-hidden="true" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            className="icon-btn icon-btn-danger"
                            aria-label={`Delete ${incident.title}`}
                            onClick={() => setDeleteTarget(incident)}
                          >
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <Button
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Previous
            </Button>
            <span className="page-label">Page {page + 1}</span>
            <Button
              variant="outline"
              disabled={!hasMore}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </>
      )}

      {deleteTarget && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-title">
          <div className="modal-card">
            <h2 id="delete-title">Delete incident?</h2>
            <p>
              “{deleteTarget.title}” will be permanently deleted. This cannot be undone.
            </p>
            <div className="modal-actions">
              <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDelete} loading={deleting} disabled={deleting}>
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
