import { Router } from 'express';
import { requireAnyRole, requireRole } from '../Middleware/requireRole.js';
import { handleList, handleCreate, handleUpdate, handleDelete } from '../controllers/blockedRoutesController.js';

const router = Router();

// GET — visible to admin + analyst
router.get('/', requireAnyRole('admin', 'analyst'), handleList);

// Write operations — admin only
router.post('/',        requireRole('admin'), handleCreate);
router.patch('/:id',   requireRole('admin'), handleUpdate);
router.delete('/:id',  requireRole('admin'), handleDelete);

export default router;
