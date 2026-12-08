import type { Request, Response } from 'express';

import userService from './user.service';
import { registerUserSchema } from './user.schema';
import { signupPage } from './user.view'; // Unchanged file from main.

function showSignup(_req: Request, res: Response): void {
    res.type('html').send(signupPage);
}

async function register(req: Request, res: Response): Promise<void> {
    const validation = registerUserSchema.safeParse(req.body);
    if (!validation.success) {
        res.status(400).json({ error: 'INVALID_INPUT', message: 'Invalid registration' });
        return;
    }

    const [error, registeredUser] = await userService.registerUser(
        validation.data.username,
        validation.data.password,
    );

    if (error) {
        const httpStatus = error.code === 'USERNAME_TAKEN' ? 409 : 400;
        res.status(httpStatus).json({
            error: error.code,
            message: error.message,
        });
        return;
    }

    res.status(201).json({ user: registeredUser });
}

export default { showSignup, register };
