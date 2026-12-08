import type { Request, Response } from 'express';

import authService from './auth.service';
import { refreshTokenRequestSchema } from './auth.schema';

async function login(req: Request, res: Response): Promise<void> {
    // auth.routes.ts validated the body and ran Passport LocalStrategy first.
    if (!req.user) {
        res.status(401).json({
            error: 'INVALID_CREDENTIALS',
            message: 'Invalid username or password',
        });
        return;
    }

    const [error, tokenPair] = await authService.startLoginSession(req.user.id);
    if (error) {
        res.status(401).json({ error: error.code, message: error.message });
        return;
    }

    // JSON ONLY. TanStack Start can set its own cookies from this response.
    res.status(200).json(tokenPair);
}

async function refresh(req: Request, res: Response): Promise<void> {
    const validation = refreshTokenRequestSchema.safeParse(req.body);
    if (!validation.success) {
        res.status(400).json({ error: 'INVALID_INPUT', message: 'refreshToken is required' });
        return;
    }

    const [error, refreshedTokenPair] =
        await authService.refreshTokenPair(validation.data.refreshToken);

    if (error) {
        res.status(401).json({ error: error.code, message: error.message });
        return;
    }

    res.status(200).json(refreshedTokenPair);
}

async function logout(req: Request, res: Response): Promise<void> {
    const validation = refreshTokenRequestSchema.safeParse(req.body);
    if (!validation.success) {
        res.status(400).json({ error: 'INVALID_INPUT', message: 'refreshToken is required' });
        return;
    }

    const [error, logoutData] =
        await authService.logoutLoginSession(validation.data.refreshToken);

    if (error) {
        res.status(401).json({ error: error.code, message: error.message });
        return;
    }

    // Express has no browser cookies to clear. The TanStack server owns those.
    res.status(200).json(logoutData);
}

function getCurrentUser(req: Request, res: Response): void {
    // JWT middleware has set req.user after verifying the access JWT.
    res.status(200).json({ user: req.user });
}

export default { login, refresh, logout, getCurrentUser };
