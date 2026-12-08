import dotenv from 'dotenv';
import { z } from 'zod';

// Match main's existing .env.local for development and .env for production.
dotenv.config({
    path: process.env.NODE_ENV === 'production' ? '.env' : '.env.local',
});

const environmentSchema = z.object({
    DATABASE_URL: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    HOST: z.string().default('127.0.0.1'),
});

export const env = environmentSchema.parse(process.env);
if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT access and refresh signing secrets must differ');
}
