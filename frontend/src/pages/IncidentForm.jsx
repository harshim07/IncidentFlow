import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { authService, incidentService } from '../services/api';
import { useIncidents } from '../hooks/useIncidents';
import { useAuth } from '../hooks/useAuth';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import Loading from '../components/common/Loading';
import ErrorState from '../components/common/ErrorState';

const SEVERITY_OPTIONS = ['Critical', 'High', 'Medium', 'Low'].map((v) => ({ value: v, label: v }));
const STATUS_OPTIONS = ['Open', 'In Progress', 'Resolved'].map((v) => ({ value: v, label: v }));

export default function IncidentForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { createIncident, updateIncident } = useIncidents();

  const [form, setForm] = useState({
    title: '',
    description: '',
    affectedService: '',
    severity: 'Medium',
    status: 'Open',
    resolutionNotes: '',
    assignedTo: '',
  });
  const [members, setMembers] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const lowestActiveLoad = members.length
    ? Math.min(...members.map((member) => member.activeIncidentCount || 0))
    : null;

  useEffect(() => {
    let active = true;
    const loadFormData = async () => {
      try {
        const [membersResponse, incidentResponse] = await Promise.all([
          isAdmin ? authService.members() : Promise.resolve({ data: [] }),
          isEdit ? incidentService.get(id) : Promise.resolve(null),
        ]);
        if (!active) return;

        setMembers(membersResponse.data);
        if (isAdmin && !incidentResponse && membersResponse.data.length > 0) {
          setForm((current) => ({
            ...current,
            assignedTo: current.assignedTo || membersResponse.data[0]._id,
          }));
        }
        if (incidentResponse) {
          const data = incidentResponse.data;
          const assignedTo = data.assignedTo?._id || data.assignedTo || '';
          if (!isAdmin && assignedTo !== user?.id) {
            setLoadError('Only Team Leads or the assigned engineer can update this incident.');
            return;
          }
          setForm({
            title: data.title || '',
            description: data.description || '',
            affectedService: data.affectedService || '',
            severity: data.severity || 'Medium',
            status: data.status || 'Open',
            resolutionNotes: data.resolutionNotes || '',
            assignedTo,
          });
        }
      } catch (err) {
        if (active) {
          setLoadError(err.response?.data?.message || 'Could not load the team or incident details.');
        }
      } finally {
        if (active) setLoadingExisting(false);
      }
    };
    loadFormData();
    return () => {
      active = false;
    };
  }, [id, isEdit, isAdmin, user?.id]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setFieldErrors((prev) => ({ ...prev, [e.target.name]: undefined }));
    setSubmitError(null);
  };

  const validate = () => {
    const errors = {};
    if (!isEdit || isAdmin) {
      if (!form.title.trim()) errors.title = 'Title is required';
      if (!form.description.trim()) errors.description = 'Description is required';
      if (!form.affectedService.trim()) errors.affectedService = 'Affected service is required';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      if (isEdit) {
        const update = isAdmin
          ? form
          : { status: form.status };
        await updateIncident(id, update);
      } else {
        const incident = {
          title: form.title,
          description: form.description,
          affectedService: form.affectedService,
          severity: form.severity,
        };
        await createIncident(isAdmin ? { ...incident, ...form } : incident);
      }
      navigate('/incidents');
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Could not save this incident.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingExisting) return <Loading message="Loading incident…" />;
  if (!isAdmin && !isEdit) {
    return (
      <ErrorState
        message="Only Team Leads can create incidents."
        onRetry={() => navigate('/incidents')}
      />
    );
  }
  if (loadError) return <ErrorState message={loadError} onRetry={() => navigate('/incidents')} />;

  return (
    <section>
      <h1 className="page-title">{isEdit ? 'Edit incident' : 'New incident'}</h1>
      <p className="page-subtitle">
        {isEdit && !isAdmin
          ? 'Update the status of your assigned incident.'
          : isEdit
            ? 'Manage this incident in the shared team workspace.'
            : 'Describe the issue for the shared team workspace.'}
      </p>

      {submitError && (
        <p className="alert alert-error" role="alert">
          {submitError}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate className="incident-form">
        {(!isEdit || isAdmin) && (
          <>
            <Input
              label="Title"
              id="title"
              name="title"
              type="text"
              required
              value={form.title}
              onChange={handleChange}
              error={fieldErrors.title}
              placeholder="e.g. Database connection pool exhausted"
            />
            <Input
              label="Description"
              id="description"
              name="description"
              as="textarea"
              rows={5}
              required
              value={form.description}
              onChange={handleChange}
              error={fieldErrors.description}
              placeholder="What happened, when, and what is the impact?"
            />
            <Input
              label="Affected service"
              id="affectedService"
              name="affectedService"
              type="text"
              required
              value={form.affectedService}
              onChange={handleChange}
              error={fieldErrors.affectedService}
              placeholder="e.g. Auth API, PostgreSQL, CDN"
            />
          </>
        )}
        {(!isEdit || isAdmin) && (
          <Input
            label="Severity"
            id="severity"
            name="severity"
            as="select"
            options={SEVERITY_OPTIONS}
            value={form.severity}
            onChange={handleChange}
          />
        )}
        {(isAdmin || isEdit) && (
          <Input
            label="Status"
            id="status"
            name="status"
            as="select"
            options={STATUS_OPTIONS}
            value={form.status}
            onChange={handleChange}
          />
        )}
        {isAdmin && (
          <>
            <Input
              label="Assigned engineer"
              id="assignedTo"
              name="assignedTo"
              as="select"
              options={[
                { value: '', label: 'Unassigned' },
                ...members.map((member) => {
                  const activeCount = member.activeIncidentCount || 0;
                  const workload = `${activeCount} active ${activeCount === 1 ? 'incident' : 'incidents'}`;
                  const recommendation = activeCount === lowestActiveLoad ? ' (Recommended)' : '';
                  return {
                    value: member._id,
                    label: `${member.name} (${member.email}) - ${workload}${recommendation}`,
                  };
                }),
              ]}
              value={form.assignedTo}
              onChange={handleChange}
            />
            <p className="form-hint">
              {members.length
                ? 'Engineers are ranked by Open and In Progress incidents. The lowest workload is recommended and preselected; consider expertise and urgency when choosing.'
                : 'No Engineer accounts are registered yet. Register an Engineer to assign incidents.'}
            </p>
          </>
        )}
        {isAdmin && (
          <Input
            label="Resolution notes"
            id="resolutionNotes"
            name="resolutionNotes"
            as="textarea"
            rows={4}
            value={form.resolutionNotes}
            onChange={handleChange}
            placeholder="How was this resolved? (once resolved)"
          />
        )}
        <div className="form-actions">
          <Button variant="outline" onClick={() => navigate('/incidents')} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} disabled={submitting}>
            {isEdit ? 'Save changes' : 'Create incident'}
          </Button>
        </div>
      </form>
    </section>
  );
}
