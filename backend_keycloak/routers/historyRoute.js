import { Router } from 'express';
import { query } from 'express-validator';
import { requireAnyRole } from '../Middleware/requireRole.js';
import { validate } from '../Middleware/validate.js';
import { handleGetHistory, handleGetTrajetById, handleDeleteTrajet } from '../controllers/historyController.js';

const router = Router();

// GET /api/history — admin + analyst
router.get(
  '/',
  requireAnyRole('admin', 'analyst'),
  [
    query('limit').optional().isInt({ min: 1, max: 100 }),
    query('page').optional().isInt({ min: 1 }),
    query('status').optional().isIn(['OPTIMAL', 'FEASIBLE', 'INFEASIBLE', 'ERROR']),
    query('date_from').optional().isISO8601(),
    query('date_to').optional().isISO8601(),
  ],
  validate,
  handleGetHistory
);

// GET /api/history/:id — admin + analyst
router.get('/:id', requireAnyRole('admin', 'analyst'), handleGetTrajetById);

// DELETE /api/history/:id — admin only
router.delete('/:id', requireAnyRole('admin'), handleDeleteTrajet);

export default router;
