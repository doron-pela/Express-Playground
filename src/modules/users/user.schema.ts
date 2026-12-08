import { z } from 'zod';

export const registerUserSchema = z.object({
    username: z.string().trim().min(3).max(255),
    password: z.string().min(8),
});
