import { Router } from 'express';
import { requireRole } from '../Middleware/requireRole.js';
import {
  handleListUsers,
  handleCreateUser,
  handleUpdateUser,
  handleDeleteUser,
  handleToggleStatus,
  handleResetPassword,
} from '../controllers/usersAdminController.js';

const router = Router();

// All routes in this file require admin role
router.use(requireRole('admin'));

router.get   ('/',                 handleListUsers);
router.post  ('/',                 handleCreateUser);
router.put   ('/:id',             handleUpdateUser);
router.delete('/:id',             handleDeleteUser);
router.patch ('/:id/status',      handleToggleStatus);
router.post  ('/:id/reset-password', handleResetPassword);

export default router;
