import { Router } from 'express';
import { body } from 'express-validator';
import { requireRole, requireAnyRole } from '../Middleware/requireRole.js';
import { validate } from '../Middleware/validate.js';
import {
  handleGetVilles,
  handleGetVilleById,
  handleCreateVille,
  handleUpdateVille,
  handleDeleteVille,
  handleBulkImport,
} from '../controllers/villesController.js';

const router = Router();

const villeBodyValidation = [
  body('nom').notEmpty().withMessage('nom est requis.').trim(),
  body('lat').isFloat({ min: -90, max: 90 }).withMessage('lat invalide.'),
  body('lng').isFloat({ min: -180, max: 180 }).withMessage('lng invalide.'),
  body('demand').optional().isInt({ min: 0 }),
  body('priority').optional().isInt({ min: 1, max: 10 }),
  body('accessibility').optional().isFloat({ min: 0, max: 1 }),
  body('aidType').optional().isIn(['medical','food','shelter','search_rescue','general']),
  body('destructionLevel').optional().isInt({ min: 0, max: 5 }),
  body('requiresHelicopter').optional().isBoolean(),
];

// GET /api/villes — admin + analyst
router.get('/', requireAnyRole('admin', 'analyst'), handleGetVilles);

// GET /api/villes/:id — admin + analyst
router.get('/:id', requireAnyRole('admin', 'analyst'), handleGetVilleById);

// POST /api/villes — admin only
router.post('/', requireRole('admin'), villeBodyValidation, validate, handleCreateVille);

// PUT /api/villes/:id — admin only
router.put('/:id', requireRole('admin'), validate, handleUpdateVille);

// DELETE /api/villes/:id — admin only
router.delete('/:id', requireRole('admin'), handleDeleteVille);

// POST /api/villes/bulk-import — admin only
// Body: { villes: [...], replace: bool }
router.post('/bulk-import', requireRole('admin'), handleBulkImport);

export default router;
