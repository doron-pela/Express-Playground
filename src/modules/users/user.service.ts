import bcrypt from 'bcryptjs';

import { Prisma } from '@/generated/prisma/client';
import type { Result } from '@/types/result';

import userRepository from './user.repository';

export type RegistrationError =
    | { code: 'PASSWORD_TOO_LONG'; message: string }
    | { code: 'USERNAME_TAKEN'; message: string };

async function registerUser(
    username: string,
    password: string,
): Promise<Result<RegistrationError, { id: number; username: string }>> {
    // bcrypt processes a maximum of 72 UTF-8 BYTES, not 72 characters.
    if (Buffer.byteLength(password, 'utf8') > 72) {
        return [{ code: 'PASSWORD_TOO_LONG', message: 'Password exceeds 72 UTF-8 bytes' }, null];
    }

    const passwordHash = await bcrypt.hash(password, 12);

    try {
        const registeredUser = await userRepository.createUser(username, passwordHash);
        return [null, registeredUser];
    } catch (error) {
        // A unique-username conflict is an expected business error.
        if (error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002') {
            return [{ code: 'USERNAME_TAKEN', message: 'Username already registered' }, null];
        }
        // A database outage is NOT an expected username-validation failure.
        throw error;
    }
}

export default { registerUser };
