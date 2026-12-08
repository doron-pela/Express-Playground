import type { ErrorRequestHandler } from 'express';

// Only UNEXPECTED errors reach this handler in our Result-tuple architecture.
// Express 5 forwards rejected/throwing async route handlers automatically.
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) return next(error);

    console.error('Unexpected request failure:', error);
    res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected server error occurred',
    });
};
