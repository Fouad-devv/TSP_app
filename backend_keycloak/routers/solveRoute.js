import { Router } from 'express';
import { body } from 'express-validator';
import { requireRole } from '../Middleware/requireRole.js';
import { validate } from '../Middleware/validate.js';
import { handleSolve } from '../controllers/solveController.js';

const router = Router();

const solveValidation = [
  body('vehicles').isArray({ min: 1 }).withMessage('Au moins un véhicule requis.'),
  body('vehicles.*.vehicle_type')
    .isIn(['camion', '4x4', 'helicoptere'])
    .withMessage('Type de véhicule invalide.'),
  body('vehicles.*.capacity').isInt({ min: 1 }).withMessage('Capacité invalide.'),
  body('vehicles.*.shift_start').optional().isInt({ min: 0, max: 1439 }),
  body('vehicles.*.shift_end').optional().isInt({ min: 1, max: 1440 }),
  body('w1').optional().isFloat({ min: 0.1 }).withMessage('w1 doit être > 0.1.'),
  body('w2').optional().isFloat({ min: 0.1 }).withMessage('w2 doit être > 0.1.'),
];

// POST /api/solve — admin only
router.post('/', requireRole('admin'), solveValidation, validate, handleSolve);

export default router;
