const Incident = require('../models/Incident');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const populateIncidentPeople = (incident) =>
  incident.populate([
    { path: 'user', select: 'name email' },
    { path: 'assignedTo', select: 'name email' },
    { path: 'updatedBy', select: 'name email' },
  ]);

const serializeIncident = (incident) => {
  const data = incident.toObject();
  return { ...data, createdBy: data.user };
};

const normalizeAssignee = async (assignedTo) => {
  if (assignedTo === null || assignedTo === '') return null;

  if (typeof assignedTo !== 'string' || !/^[a-f\d]{24}$/i.test(assignedTo)) {
    const error = new Error('Assigned team member is invalid');
    error.statusCode = 400;
    throw error;
  }

  const memberExists = await User.exists({ _id: assignedTo, role: 'user' });
  if (!memberExists) {
    const error = new Error('Assigned engineer not found');
    error.statusCode = 400;
    throw error;
  }

  return assignedTo;
};

// @desc    Create new incident
// @route   POST /api/incidents
// @access  Team Lead
const createIncident = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { title, description, affectedService, severity } = req.body;
  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && Object.prototype.hasOwnProperty.call(req.body, 'assignedTo')) {
    return res.status(403).json({ message: 'Only Team Leads can assign incidents' });
  }

  const assignedTo = isAdmin && req.body.assignedTo !== undefined
    ? await normalizeAssignee(req.body.assignedTo)
    : null;

  const incident = await Incident.create({
    title,
    description,
    affectedService,
    severity,
    status: isAdmin ? req.body.status : undefined,
    resolutionNotes: isAdmin ? req.body.resolutionNotes : undefined,
    user: userId,
    assignedTo,
    updatedBy: userId,
  });

  await populateIncidentPeople(incident);
  res.status(201).json(serializeIncident(incident));
});

// @desc    Get all incidents (with search, filter, pagination)
// @route   GET /api/incidents
// @access  Private
const getIncidents = asyncHandler(async (req, res) => {
  const { title, severity, status } = req.query;
  const query = {};

  if (title) {
    query.title = { $regex: title, $options: 'i' };
  }

  if (severity) {
    query.severity = severity;
  }

  if (status) {
    query.status = status;
  }

  const incidents = await Incident.find(query)
    .populate('user', 'name email')
    .populate('assignedTo', 'name email')
    .populate('updatedBy', 'name email')
    .sort({ createdAt: -1 })
    .skip(req.query.skip || 0)
    .limit(req.query.limit || 10);

  res.json(incidents.map(serializeIncident));
});

// @desc    Get single incident
// @route   GET /api/incidents/:id
// @access  Private
const getIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    return res.status(404).json({ message: 'Incident not found' });
  }

  await populateIncidentPeople(incident);
  res.json(serializeIncident(incident));
});

// @desc    Update incident
// @route   PUT /api/incidents/:id
// @access  Private
const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    return res.status(404).json({ message: 'Incident not found' });
  }

  if (req.user.role !== 'admin') {
    const isAssignedEngineer = incident.assignedTo?.toString() === req.user.id;
    const allowedFields = ['status'];
    const hasForbiddenField = Object.keys(req.body).some(
      (field) => !allowedFields.includes(field)
    );
    if (!isAssignedEngineer || hasForbiddenField) {
      return res.status(403).json({
        message: 'Only the assigned engineer can update the incident status',
      });
    }
    if (Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Provide a status to update' });
    }
  }

  const fields = ['title', 'description', 'affectedService', 'severity', 'status', 'resolutionNotes'];
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      incident[field] = req.body[field];
    }
  }
  if (Object.prototype.hasOwnProperty.call(req.body, 'assignedTo')) {
    incident.assignedTo = await normalizeAssignee(req.body.assignedTo);
  }
  incident.updatedBy = req.user.id;

  await incident.save();
  await populateIncidentPeople(incident);
  res.json(serializeIncident(incident));
});

// @desc    Delete incident
// @route   DELETE /api/incidents/:id
// @access  Private
const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    return res.status(404).json({ message: 'Incident not found' });
  }

  await incident.deleteOne();
  res.status(200).json({ message: 'Incident deleted successfully' });
});

// @desc    Get incident statistics
// @route   GET /api/incidents/stats
// @access  Private
const getIncidentStats = asyncHandler(async (req, res) => {
  const total = await Incident.countDocuments();
  const open = await Incident.countDocuments({ status: 'Open' });
  const inProgress = await Incident.countDocuments({ status: 'In Progress' });
  const resolved = await Incident.countDocuments({ status: 'Resolved' });
  const critical = await Incident.countDocuments({ severity: 'Critical' });

  res.json({
    total,
    open,
    inProgress,
    resolved,
    critical,
  });
});

module.exports = {
  createIncident,
  getIncidents,
  getIncident,
  updateIncident,
  deleteIncident,
  getIncidentStats,
};
