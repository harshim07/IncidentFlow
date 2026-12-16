import { useState } from 'react';
import { incidentService } from '../services/api';

export function useIncidents() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const withError = async (fn) => {
    setLoading(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const createIncident = (data) => withError(async () => (await incidentService.create(data)).data);
  const updateIncident = (id, data) =>
    withError(async () => (await incidentService.update(id, data)).data);
  const deleteIncident = (id) => withError(async () => (await incidentService.remove(id)).data);
  const getIncident = (id) => withError(async () => (await incidentService.get(id)).data);

  return { loading, error, setError, createIncident, updateIncident, deleteIncident, getIncident };
}
