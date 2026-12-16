const validateIncident = (req, res, next) => {
  const { title, description, affectedService, severity, status, resolutionNotes, assignedTo } = req.body;
  const errors = [];
  // POST requires the core fields; PUT allows partial updates, validating only
  // the fields that were actually sent.
  const isCreate = req.method === 'POST';

  if (isCreate || title !== undefined) {
    if (typeof title !== 'string' || title.trim().length === 0) {
      errors.push('Title is required');
    } else if (title.trim().length > 100) {
      errors.push('Title cannot exceed 100 characters');
    }
  }

  if (isCreate || description !== undefined) {
    if (typeof description !== 'string' || description.trim().length === 0) {
      errors.push('Description is required');
    } else if (description.trim().length > 2000) {
      errors.push('Description cannot exceed 2000 characters');
    }
  }

  if (affectedService !== undefined) {
    if (typeof affectedService !== 'string' || !affectedService.trim()) {
      errors.push('Affected service is required');
    } else if (affectedService.trim().length > 100) {
      errors.push('Affected service cannot exceed 100 characters');
    }
  } else if (isCreate) {
    errors.push('Affected service is required');
  }

  const validSeverities = ['Critical', 'High', 'Medium', 'Low'];
  if (severity !== undefined && !validSeverities.includes(severity)) {
    errors.push('Severity must be Critical, High, Medium, or Low');
  }

  const validStatuses = ['Open', 'In Progress', 'Resolved'];
  if (status !== undefined && !validStatuses.includes(status)) {
    errors.push('Status must be Open, In Progress, or Resolved');
  }

  if (
    resolutionNotes !== undefined &&
    (typeof resolutionNotes !== 'string' || resolutionNotes.length > 2000)
  ) {
    errors.push('Resolution notes cannot exceed 2000 characters');
  }

  if (
    assignedTo !== undefined &&
    assignedTo !== null &&
    assignedTo !== '' &&
    (typeof assignedTo !== 'string' || !/^[a-f\d]{24}$/i.test(assignedTo))
  ) {
    errors.push('Assigned team member is invalid');
  }

  if (errors.length > 0) {
    return res.status(400).json({ message: errors.join(', ') });
  }

  next();
};

module.exports = { validateIncident };