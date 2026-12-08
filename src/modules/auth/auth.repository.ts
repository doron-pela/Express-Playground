import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/config/prisma';

import type { VerifiedRefreshToken } from './auth.tokens';

// These are exactly the fields that must be saved for each signed refresh JWT.
export type NewRefreshTokenRecord = {
    jti: string;
    familyId: string;
    userId: number;
    expiresAt: Date;
    familyExpiresAt: Date;
};

// Internal database outcomes. The service translates them into Result tuples.
export type RefreshTokenRotationOutcome =
    | 'ROTATED'
    | 'REUSED'
    | 'EXPIRED'
    | 'INVALID';

function createInitialRefreshToken(refreshTokenRecord: NewRefreshTokenRecord) {
    // status becomes ACTIVE automatically through the Prisma schema default.
    return prisma.refreshToken.create({ data: refreshTokenRecord });
}

// Serializable isolation ensures competing refresh and revocation transactions
// have an equivalent serial ordering. PostgreSQL may abort one; retry the WHOLE work.
async function runSerializableTransaction<SuccessType>(
    operation: (transaction: Prisma.TransactionClient) => Promise<SuccessType>,
): Promise<SuccessType> {
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            return await prisma.$transaction(operation, {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
            });
        } catch (error) {
            const isWriteConflict = error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2034';
            if (isWriteConflict && attempt < 3) continue;
            throw error; // Unexpected failures are handled by Express's error middleware.
        }
    }
    throw new Error('Unreachable transaction retry state');
}

function rotateRefreshToken(
    verifiedRefreshToken: VerifiedRefreshToken,
    replacementRefreshTokenRecord: NewRefreshTokenRecord,
): Promise<RefreshTokenRotationOutcome> {
    return runSerializableTransaction<RefreshTokenRotationOutcome>(async (transaction) => {
        // Match the JWT ID, user and login family in ONE database query.
        const storedRefreshToken = await transaction.refreshToken.findFirst({
            where: {
                jti: verifiedRefreshToken.jti,
                userId: verifiedRefreshToken.userId,
                familyId: verifiedRefreshToken.familyId,
            },
        });

        if (!storedRefreshToken) return 'INVALID';

        if (storedRefreshToken.status === 'USED') {
            // Reuse suggests theft (or a duplicate legitimate request).
            // Revoke the current ACTIVE successor(s) in the same family.
            await transaction.refreshToken.updateMany({
                where: {
                    familyId: storedRefreshToken.familyId,
                    userId: storedRefreshToken.userId,
                    status: 'ACTIVE',
                },
                data: { status: 'REVOKED' },
            });
            // Return rather than throw, so PostgreSQL COMMITS the revocation.
            return 'REUSED';
        }

        if (storedRefreshToken.status !== 'ACTIVE') return 'INVALID';

        // The signed JWT's dates must match the corresponding DB record.
        if (
            storedRefreshToken.expiresAt.getTime() !== verifiedRefreshToken.exp * 1000 ||
            storedRefreshToken.familyExpiresAt.getTime() !== verifiedRefreshToken.familyExpiresAt * 1000
        ) return 'INVALID';

        const currentTime = new Date();
        if (
            storedRefreshToken.expiresAt <= currentTime ||
            storedRefreshToken.familyExpiresAt <= currentTime
        ) return 'EXPIRED';

        // A conditional UPDATE is our one-time-use rule: only ACTIVE → USED.
        const consumption = await transaction.refreshToken.updateMany({
            where: { jti: storedRefreshToken.jti, status: 'ACTIVE' },
            data: { status: 'USED', usedAt: currentTime },
        });

        if (consumption.count !== 1) return 'INVALID';

        // The replacement is inserted ONLY inside the SAME transaction.
        // A failed insertion rolls back the old token's USED state as well.
        await transaction.refreshToken.create({ data: replacementRefreshTokenRecord });
        return 'ROTATED';
    });
}

function revokeRefreshTokenFamily(
    verifiedRefreshToken: VerifiedRefreshToken,
): Promise<void> {
    return runSerializableTransaction(async (transaction) => {
        // Verify that the supplied, signed refresh token belongs to a stored login.
        const matchingRefreshToken = await transaction.refreshToken.findFirst({
            where: {
                jti: verifiedRefreshToken.jti,
                userId: verifiedRefreshToken.userId,
                familyId: verifiedRefreshToken.familyId,
            },
            select: { jti: true },
        });
        if (!matchingRefreshToken) return;

        // Logging out revokes whichever refresh token is currently ACTIVE.
        await transaction.refreshToken.updateMany({
            where: {
                familyId: verifiedRefreshToken.familyId,
                userId: verifiedRefreshToken.userId,
                status: 'ACTIVE',
            },
            data: { status: 'REVOKED' },
        });
    });
}

export default {
    createInitialRefreshToken,
    rotateRefreshToken,
    revokeRefreshTokenFamily,
};
