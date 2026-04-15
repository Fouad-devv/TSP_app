import { Router } from 'express';
import { requireAnyRole } from '../Middleware/requireRole.js';
import { handleGetMyRoute, handleGetDirections } from '../controllers/chauffeurController.js';

const router = Router();

router.get('/my-route',   requireAnyRole('chauffeur', 'admin', 'analyst'), handleGetMyRoute);
router.get('/directions', requireAnyRole('chauffeur', 'admin', 'analyst'), handleGetDirections);

export default router;
