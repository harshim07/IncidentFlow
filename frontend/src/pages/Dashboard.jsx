import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Siren, FolderOpen, Loader, CheckCircle2, AlertOctagon, Plus } from 'lucide-react';
import { incidentService } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import Card from '../components/common/Card';
import Loading from '../components/common/Loading';
import ErrorState from '../components/common/ErrorState';

export default function Dashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await incidentService.stats();
      setStats(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <Loading message="Loading dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!stats) return null;

  const cards = [
    { label: 'Total Incidents', value: stats.total, icon: Siren, className: 'stat-total' },
    { label: 'Open', value: stats.open, icon: FolderOpen, className: 'stat-open' },
    { label: 'In Progress', value: stats.inProgress, icon: Loader, className: 'stat-progress' },
    { label: 'Resolved', value: stats.resolved, icon: CheckCircle2, className: 'stat-resolved' },
    { label: 'Critical', value: stats.critical, icon: AlertOctagon, className: 'stat-critical' },
  ];

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Live organization-wide incident statistics.</p>
        </div>
        {isAdmin && (
          <Link to="/incidents/new" className="btn btn-primary">
            <Plus size={18} aria-hidden="true" /> New incident
          </Link>
        )}
      </div>

      <div className="stats-grid">
        {cards.map(({ label, value, icon: Icon, className }) => (
          <Card key={label} className={`stat-card ${className}`}>
            <Icon size={28} aria-hidden="true" className="stat-icon" />
            <div>
              <div className="stat-value">{value}</div>
              <div className="stat-label">{label}</div>
            </div>
          </Card>
        ))}
      </div>

      {stats.total === 0 && (
        <p className="hint-text">
          {isAdmin
            ? 'No incidents yet. Create the first incident to see statistics here.'
            : 'No incidents yet. A Team Lead can create the first incident.'}
        </p>
      )}
    </section>
  );
}
