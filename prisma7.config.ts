import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

// Prisma CLI runs independently of the Express application.
// Load the correct environment before Prisma reads DATABASE_URL.
config({
    path: process.env.NODE_ENV === 'production' ? '.env' : '.env.local',
});

export default defineConfig({
    schema: 'prisma/schema.prisma',

    migrations: {
        path: 'prisma/migrations',
        seed: 'tsx src/scripts/seed.ts',
    },

    datasource: {
        url: env('DATABASE_URL'),
    },
});
