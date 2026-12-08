import { randomUUID } from 'node:crypto';

import jwt, { type JwtPayload } from 'jsonwebtoken';

import { env } from '@/config/env';

const JWT_ISSUER = 'blog-api';
const ACCESS_TOKEN_AUDIENCE = 'blog-api-access';
const REFRESH_TOKEN_AUDIENCE = 'blog-api-refresh';

const ACCESS_TOKEN_LIFETIME_SECONDS = 10 * 60;
const REFRESH_TOKEN_LIFETIME_SECONDS = 7 * 24 * 60 * 60;
export const LOGIN_FAMILY_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

// These interfaces describe the actual decoded payloads: no implied claims.
export type AccessTokenClaims = {
    tokenUse: 'access';
    sub: string; // User ID, as required by the JWT `sub` claim.
    familyId: string; // Shared with the paired refresh token.
    iss: string;
    aud: string;
    iat: number; // Unix seconds.
    exp: number; // Unix seconds.
};

export type RefreshTokenClaims = {
    tokenUse: 'refresh';
    sub: string;
    jti: string; // Unique refresh JWT ID; primary key in PostgreSQL.
    familyId: string;
    familyExpiresAt: number; // Absolute login expiration in Unix seconds.
    iss: string;
    aud: string;
    iat: number;
    exp: number;
};

export type VerifiedRefreshToken = RefreshTokenClaims & { userId: number };

export type SignedRefreshToken = {
    refreshToken: string;
    refreshTokenId: string;
    expiresAt: Date;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function currentUnixTimeSeconds(): number {
    return Math.floor(Date.now() / 1000);
}

export function signNewAccessToken(userId: number, familyId: string): string {
    const issuedAt = currentUnixTimeSeconds();

    const accessTokenClaims: AccessTokenClaims = {
        tokenUse: 'access',
        sub: String(userId),
        familyId,
        iss: JWT_ISSUER,
        aud: ACCESS_TOKEN_AUDIENCE,
        iat: issuedAt,
        exp: issuedAt + ACCESS_TOKEN_LIFETIME_SECONDS,
    };

    // Only the signing algorithm belongs in options; ALL payload claims are above.
    return jwt.sign(accessTokenClaims, env.JWT_ACCESS_SECRET, {
        algorithm: 'HS256',
    });
}

export function signNewRefreshToken(
    userId: number,
    familyId: string,
    familyExpiresAt: number,
): SignedRefreshToken {
    const issuedAt = currentUnixTimeSeconds();
    const refreshTokenId = randomUUID();
    const refreshTokenExpiration = Math.min(
        issuedAt + REFRESH_TOKEN_LIFETIME_SECONDS,
        familyExpiresAt,
    );

    const refreshTokenClaims: RefreshTokenClaims = {
        tokenUse: 'refresh',
        sub: String(userId),
        jti: refreshTokenId,
        familyId,
        familyExpiresAt,
        iss: JWT_ISSUER,
        aud: REFRESH_TOKEN_AUDIENCE,
        iat: issuedAt,
        exp: refreshTokenExpiration,
    };

    const refreshToken = jwt.sign(refreshTokenClaims, env.JWT_REFRESH_SECRET, {
        algorithm: 'HS256',
    });

    return {
        refreshToken,
        refreshTokenId,
        expiresAt: new Date(refreshTokenExpiration * 1000),
    };
}

export function isValidAccessTokenClaims(
    jwtPayload: JwtPayload,
): jwtPayload is JwtPayload & AccessTokenClaims {
    const userId = Number(jwtPayload.sub);
    return jwtPayload.tokenUse === 'access' &&
        typeof jwtPayload.sub === 'string' &&
        Number.isSafeInteger(userId) && userId > 0 &&
        typeof jwtPayload.familyId === 'string' &&
        UUID_PATTERN.test(jwtPayload.familyId) &&
        jwtPayload.iss === JWT_ISSUER &&
        jwtPayload.aud === ACCESS_TOKEN_AUDIENCE &&
        typeof jwtPayload.iat === 'number' &&
        typeof jwtPayload.exp === 'number';
}

export function verifyRefreshToken(refreshToken: string): VerifiedRefreshToken | null {
    try {
        const decodedClaims = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET, {
            algorithms: ['HS256'],
            issuer: JWT_ISSUER,
            audience: REFRESH_TOKEN_AUDIENCE,
            // Intentionally recognize old USED tokens even after JWT expiration;
            // PostgreSQL still rejects expired ACTIVE tokens below.
            ignoreExpiration: true,
        });

        if (typeof decodedClaims === 'string') return null;
        const userId = Number(decodedClaims.sub);

        if (
            decodedClaims.tokenUse !== 'refresh' ||
            typeof decodedClaims.sub !== 'string' ||
            !Number.isSafeInteger(userId) || userId <= 0 ||
            typeof decodedClaims.jti !== 'string' ||
            !UUID_PATTERN.test(decodedClaims.jti) ||
            typeof decodedClaims.familyId !== 'string' ||
            !UUID_PATTERN.test(decodedClaims.familyId) ||
            decodedClaims.iss !== JWT_ISSUER ||
            decodedClaims.aud !== REFRESH_TOKEN_AUDIENCE ||
            typeof decodedClaims.iat !== 'number' ||
            typeof decodedClaims.exp !== 'number' ||
            typeof decodedClaims.familyExpiresAt !== 'number' ||
            decodedClaims.exp > decodedClaims.familyExpiresAt ||
            decodedClaims.iat >= decodedClaims.exp
        ) {
            return null;
        }

        return { ...(decodedClaims as RefreshTokenClaims), userId };
    } catch {
        // Invalid signatures or claims are expected authentication failures.
        return null;
    }
}
