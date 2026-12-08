import { z } from 'zod';

export const loginRequestSchema = z.object({
    username: z.string().trim().min(1).max(255),
    password: z.string().min(1),
});

// Express accepts the refresh JWT in JSON, never in a cookie.
export const refreshTokenRequestSchema = z.object({
    refreshToken: z.string().min(1),
});
