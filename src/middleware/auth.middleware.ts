import type { RequestHandler } from 'express';
import passport from 'passport';

// Always return JSON on missing/invalid/expired access JWTs.
export const requireAuth: RequestHandler = (req, res, next) => {
    passport.authenticate('jwt', { session: false }, (
        error: unknown,
        authenticatedUser: Express.User | false | null,
    ) => {
        if (error) return next(error);
        if (!authenticatedUser) {
            res.status(401).json({
                error: 'UNAUTHORIZED',
                message: 'Invalid or expired access token',
            });
            return;
        }
        req.user = authenticatedUser;
        next();
    })(req, res, next);
};
