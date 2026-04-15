import { Router } from 'express';
import { requireAnyRole } from '../Middleware/requireRole.js';
import { handleGetMe, handleGetStats } from '../controllers/usersController.js';

const router = Router();

// GET /api/users/me — admin + analyst
router.get('/me', requireAnyRole('admin', 'analyst'), handleGetMe);

// GET /api/users/stats — admin + analyst
router.get('/stats', requireAnyRole('admin', 'analyst'), handleGetStats);

export default router;
