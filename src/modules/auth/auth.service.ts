import { randomUUID } from 'node:crypto';

import type { Result } from '@/types/result';

import authRepository, { type NewRefreshTokenRecord } from './auth.repository';
import {
    LOGIN_FAMILY_LIFETIME_SECONDS,
    signNewAccessToken,
    signNewRefreshToken,
    verifyRefreshToken,
} from './auth.tokens';

export type TokenPair = { accessToken: string; refreshToken: string };

// `code` discriminates the specific expected authentication failure.
export type AuthServiceError =
    | { code: 'INVALID_REFRESH_TOKEN'; message: string }
    | { code: 'REFRESH_TOKEN_REUSED'; message: string }
    | { code: 'REFRESH_TOKEN_EXPIRED'; message: string }
    | { code: 'LOGIN_SESSION_EXPIRED'; message: string };

// Both login and refresh use the exact same token-pair creation logic.
// Signing produces candidates; ONLY the repository decides whether they're usable.
function produceAccessAndRefreshTokenPair(
    userId: number,
    familyId: string,
    familyExpiresAt: number,
): { tokenPair: TokenPair; refreshTokenRecord: NewRefreshTokenRecord } {
    const signedRefreshToken = signNewRefreshToken(userId, familyId, familyExpiresAt);
    const accessToken = signNewAccessToken(userId, familyId);

    return {
        tokenPair: {
            accessToken,
            refreshToken: signedRefreshToken.refreshToken,
        },
        refreshTokenRecord: {
            jti: signedRefreshToken.refreshTokenId,
            userId,
            familyId,
            expiresAt: signedRefreshToken.expiresAt,
            familyExpiresAt: new Date(familyExpiresAt * 1000),
        },
    };
}

// Called after Passport LocalStrategy successfully verifies the password.
async function startLoginSession(
    authenticatedUserId: number,
): Promise<Result<AuthServiceError, TokenPair>> {
    const familyId = randomUUID(); // A different login gets a different family.
    const familyExpiresAt = Math.floor(Date.now() / 1000) + LOGIN_FAMILY_LIFETIME_SECONDS;
    const issuedTokens = produceAccessAndRefreshTokenPair(
        authenticatedUserId, familyId, familyExpiresAt,
    );

    // Save the first ACTIVE refresh record BEFORE returning either JWT to the client.
    await authRepository.createInitialRefreshToken(issuedTokens.refreshTokenRecord);
    return [null, issuedTokens.tokenPair];
}

async function refreshTokenPair(
    refreshToken: string,
): Promise<Result<AuthServiceError, TokenPair>> {
    // Verify signature, token kind, issuer, audience and required JWT claims.
    const verifiedRefreshToken = verifyRefreshToken(refreshToken);
    if (!verifiedRefreshToken) {
        return [{ code: 'INVALID_REFRESH_TOKEN', message: 'Invalid refresh token' }, null];
    }

    if (verifiedRefreshToken.familyExpiresAt <= Math.floor(Date.now() / 1000)) {
        return [{ code: 'LOGIN_SESSION_EXPIRED', message: 'Please sign in again' }, null];
    }

    // Produce a CANDIDATE pair, not yet delivered to the client.
    const replacement = produceAccessAndRefreshTokenPair(
        verifiedRefreshToken.userId,
        verifiedRefreshToken.familyId,
        verifiedRefreshToken.familyExpiresAt,
    );

    // Atomic DB work: consume old ACTIVE token and insert one replacement ACTIVE token.
    const rotationOutcome = await authRepository.rotateRefreshToken(
        verifiedRefreshToken,
        replacement.refreshTokenRecord,
    );

    switch (rotationOutcome) {
        case 'ROTATED':
            return [null, replacement.tokenPair];
        case 'REUSED':
            return [{ code: 'REFRESH_TOKEN_REUSED', message: 'Please sign in again' }, null];
        case 'EXPIRED':
            return [{ code: 'REFRESH_TOKEN_EXPIRED', message: 'Please sign in again' }, null];
        case 'INVALID':
            return [{ code: 'INVALID_REFRESH_TOKEN', message: 'Invalid refresh token' }, null];
    }
}

async function logoutLoginSession(
    refreshToken: string,
): Promise<Result<AuthServiceError, { loggedOut: true }>> {
    // Logout is idempotent: invalid/already-expired credentials are safe no-ops.
    const verifiedRefreshToken = verifyRefreshToken(refreshToken);
    if (verifiedRefreshToken) {
        await authRepository.revokeRefreshTokenFamily(verifiedRefreshToken);
    }
    return [null, { loggedOut: true }];
}

export default { startLoginSession, refreshTokenPair, logoutLoginSession };
