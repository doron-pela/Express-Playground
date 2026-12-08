import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '@/generated/prisma/client';

import { env } from './env';

// Reuse one client (and its connection pool) across requests.
const postgresAdapter = new PrismaPg({ connectionString: env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter: postgresAdapter });
