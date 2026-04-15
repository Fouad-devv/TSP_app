import { Router } from 'express';
import { requireAnyRole } from '../Middleware/requireRole.js';
import {
  getVehicles,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} from '../controllers/vehicleController.js';

const router = Router();

// Read — admin + analyst
router.get('/',     requireAnyRole('admin', 'analyst'), getVehicles);

// Write — admin only
router.post('/',    requireAnyRole('admin'), createVehicle);
router.put('/:id',  requireAnyRole('admin'), updateVehicle);
router.delete('/:id', requireAnyRole('admin'), deleteVehicle);

export default router;
