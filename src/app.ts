import express from 'express';
import passport from 'passport';

import { env } from '@/config/env';
import { prisma } from '@/config/prisma';
import { errorHandler } from '@/middleware/error.middleware';
import { configurePassport } from '@/modules/auth/auth.passport';
import authRouter from '@/modules/auth/auth.routes';
// import filepipeRouter from '@/modules/filepipe/filepipe.routes';
import homeRouter from '@/modules/home/home.routes';
import userRouter from '@/modules/users/user.routes';

const app = express();

// JSON and HTML forms can coexist; Passport-JWT needs no Express session.
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

configurePassport(); // Registers LocalStrategy and JwtStrategy once at startup.
app.use(passport.initialize());

app.use('/auth', authRouter);
app.use('/user', userRouter); // Original signup route, now Prisma-backed.
// app.use('/filepipe', filepipeRouter); // Unchanged module from main.
app.use('/', homeRouter); // Unchanged module from main.

app.use(errorHandler); // ALWAYS after routes.

const server = app.listen(env.PORT, env.HOST, () => {
    console.log(`Server running at http://${env.HOST}:${env.PORT}/`);
});

function shutdown(): void {
    server.close(async () => {
        await prisma.$disconnect();
        throw new Error('Server shutdown complete.'); // Exit with non-zero code to indicate shutdown.
    });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

export { app };
export default app;
