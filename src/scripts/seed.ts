import bcrypt from 'bcryptjs';

import { prisma } from '../config/prisma';

async function seed(): Promise<void> {
    // Only insert example accounts into development databases.
    if (process.env.NODE_ENV === 'production') {
        throw new Error('Development seed cannot run in production');
    }

    const testPassword = process.env.SEED_PASSWORD;

    if (!testPassword || testPassword.length < 12) {
        throw new Error('SEED_PASSWORD must contain at least 12 characters');
    }

    // bcrypt checks the first 72 BYTES, not the first 72 characters.
    if (Buffer.byteLength(testPassword, 'utf8') > 72) {
        throw new Error('SEED_PASSWORD cannot exceed 72 UTF-8 bytes');
    }

    const passwordHash = await bcrypt.hash(testPassword, 12);

    for (const username of ['Bryan', 'Odin', 'Damon']) {
        await prisma.user.upsert({
            where: { username },

            // Preserve existing users and their password hashes.
            update: {},

            // Create the user only if the username doesn't already exist.
            create: { username, passwordHash },
        });
    }

    console.log('Development users seeded.');
}

try {
    await seed();
} catch (error) {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
