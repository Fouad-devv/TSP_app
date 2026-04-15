import { Router } from 'express';
import { requireRole, requireAnyRole } from '../Middleware/requireRole.js';
import {
  handleListMissions,
  handleGetMission,
  handleUpdateRouteStatus,
  handleUpdateCompletedStops,
} from '../controllers/missionsController.js';

const router = Router();

// Admin views
router.get('/',    requireRole('admin'), handleListMissions);
router.get('/:id', requireRole('admin'), handleGetMission);

// Status + stop updates — admin or assigned chauffeur
router.patch('/:id/routes/:vehicleId/status', requireAnyRole('admin', 'chauffeur'), handleUpdateRouteStatus);
router.patch('/:id/routes/:vehicleId/stops',  requireAnyRole('admin', 'chauffeur'), handleUpdateCompletedStops);

export default router;
