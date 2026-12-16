const express = require('express');
const {
  createIncident,
  getIncidents,
  getIncident,
  updateIncident,
  deleteIncident,
  getIncidentStats,
} = require('../controllers/incidentController');
const { validateIncident } = require('../validators/incidentValidator');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Stats route must be before /:id route
router.get('/stats', protect, getIncidentStats);

router.post('/', protect, requireAdmin, validateIncident, createIncident);
router.get('/', protect, getIncidents);
router.get('/:id', protect, getIncident);
router.put('/:id', protect, validateIncident, updateIncident);
router.delete('/:id', protect, requireAdmin, deleteIncident);

module.exports = router;
