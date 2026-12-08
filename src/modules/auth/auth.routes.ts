import { Router } from 'express';

import { requireAuth } from '@/middleware/auth.middleware';

import authController from './auth.controller';
import { authenticateUsernameAndPassword } from './auth.passport';
import { loginRequestSchema } from './auth.schema';

const router = Router();

// Token-pair JSON must not be cached by proxies or browsers.
router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
});

router.post('/login', (req, res, next) => {
    const validation = loginRequestSchema.safeParse(req.body);
    if (!validation.success) {
        res.status(400).json({ error: 'INVALID_INPUT', message: 'Invalid login request' });
        return;
    }
    req.body = validation.data;
    next();
}, authenticateUsernameAndPassword, authController.login);

// The backend receives a refresh JWT in JSON, not an Express session/cookie.
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

// Only the access JWT in Authorization: Bearer ... can access this endpoint.
router.get('/me', requireAuth, authController.getCurrentUser);

export default router;
