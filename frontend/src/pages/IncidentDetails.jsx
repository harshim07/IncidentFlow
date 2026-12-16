import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { incidentService } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Card from '../components/common/Card';
import Loading from '../components/common/Loading';
import ErrorState from '../components/common/ErrorState';

export default function IncidentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await incidentService.get(id);
        setIncident(data);
      } catch (err) {
        setError(err.response?.data?.message || 'Could not load this incident.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <Loading message="Loading incident…" />;
  if (error) return <ErrorState message={error} onRetry={() => navigate('/incidents')} />;
  if (!incident) return null;
  const isAdmin = user?.role === 'admin';
  const isAssignedEngineer =
    String(incident.assignedTo?._id || incident.assignedTo) === String(user?.id);

  const rows = [
    ['Affected service', incident.affectedService],
    ['Severity', incident.severity],
    ['Status', incident.status],
    ['Assigned to', incident.assignedTo?.name || 'Unassigned'],
    ['Created by', incident.createdBy?.name || incident.user?.name || 'Unknown'],
    ['Created', new Date(incident.createdAt).toLocaleString()],
    ['Last updated', new Date(incident.updatedAt).toLocaleString()],
    ['Last updated by', incident.updatedBy?.name || 'Not recorded'],
  ];

  return (
    <section>
      <div className="page-header">
        <div>
          <h1 className="page-title">{incident.title}</h1>
          <p className="page-subtitle">Shared team incident details</p>
        </div>
        <div className="header-actions">
          <Button variant="outline" onClick={() => navigate('/incidents')}>
            Back to list
          </Button>
          {(isAdmin || isAssignedEngineer) && (
            <Button onClick={() => navigate(`/incidents/${incident._id}/edit`)}>
              {isAdmin ? 'Edit' : 'Update status'}
            </Button>
          )}
        </div>
      </div>

      <Card className="details-card">
        <div className="details-badges">
          <Badge value={incident.severity} type="severity" />
          <Badge value={incident.status} type="status" />
        </div>

        <h2 className="details-heading">Description</h2>
        <p className="details-text">{incident.description}</p>

        <h2 className="details-heading">Resolution notes</h2>
        <p className="details-text">
          {incident.resolutionNotes || 'No resolution notes yet.'}
        </p>

        <dl className="details-grid">
          {rows.map(([label, value]) => (
            <div key={label} className="details-item">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </section>
  );
}
