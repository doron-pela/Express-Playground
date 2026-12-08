import bcrypt from 'bcryptjs';
import type { RequestHandler } from 'express';
import passport from 'passport';
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt';
import { Strategy as LocalStrategy } from 'passport-local';

import { env } from '@/config/env';
import userRepository from '@/modules/users/user.repository';

import { isValidAccessTokenClaims } from './auth.tokens';

export function configurePassport(): void {
    // LocalStrategy ONLY checks username/password during login.
    passport.use('local', new LocalStrategy(async (username, password, done) => {
        try {
            const user = await userRepository.findByUsername(username);
            // bcrypt compares up to 72 UTF-8 bytes, so reject longer inputs.
            if (
                !user ||
                Buffer.byteLength(password, 'utf8') > 72 ||
                !(await bcrypt.compare(password, user.passwordHash))
            ) return done(null, false);
            return done(null, { id: user.id, username: user.username });
        } catch (error) {
            return done(error);
        }
    }));

    // JwtStrategy ONLY verifies short-lived access JWTs on protected routes.
    passport.use('jwt', new JwtStrategy({
        jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
        secretOrKey: env.JWT_ACCESS_SECRET,
        algorithms: ['HS256'],
        issuer: 'blog-api',
        audience: 'blog-api-access',
    }, async (jwtClaims, done) => {
        try {
            if (!isValidAccessTokenClaims(jwtClaims)) return done(null, false);

            const authenticatedUserId = Number(jwtClaims.sub);
            const authenticatedUser = await userRepository.findPublicById(authenticatedUserId);
            return done(null, authenticatedUser ?? false);
        } catch (error) {
            return done(error);
        }
    }));
}

// Passport's default failed-login response is not our JSON error format.
// This adapter lets the controller handle missing req.user as an expected 401.
export const authenticateUsernameAndPassword: RequestHandler = (req, res, next) => {
    passport.authenticate('local', { session: false }, (
        error: unknown,
        authenticatedUser: Express.User | false | null,
    ) => {
        if (error) return next(error);
        if (authenticatedUser) req.user = authenticatedUser;
        next();
    })(req, res, next);
};
