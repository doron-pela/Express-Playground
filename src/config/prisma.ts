import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '@/generated/prisma/client';
import { env } from '@/config/env';

// Create the PostgreSQL driver adapter using our validated DATABASE_URL.
const postgresAdapter = new PrismaPg({connectionString: env.DATABASE_URL,});

// Create one shared Prisma Client for all repositories.
export const prisma = new PrismaClient({adapter: postgresAdapter,});
