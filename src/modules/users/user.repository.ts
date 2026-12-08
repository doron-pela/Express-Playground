import { prisma } from '@/config/prisma';

// Database operations for users live in their feature's repository.
function findByUsername(username: string) {
    // Password hash is needed here ONLY for login verification.
    return prisma.user.findUnique({ where: { username } });
}

function findPublicById(userId: number) {
    return prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, username: true }, // Never expose passwordHash.
    });
}

function createUser(username: string, passwordHash: string) {
    return prisma.user.create({
        data: { username, passwordHash },
        select: { id: true, username: true },
    });
}

export default { findByUsername, findPublicById, createUser };
