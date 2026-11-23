import { Router } from 'express';

import { requireCsrf } from '@/middleware/csrf.middleware';
import userController from './user.controller';

const router = Router();
router.get('/', userController.showSignup);
router.post('/', requireCsrf, userController.register);

export default router;
