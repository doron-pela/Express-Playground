// Passport attaches req.user at runtime; declaration merging gives it a TS shape.
// This declaration does NOT create or authenticate a user.
declare global {
    namespace Express {
        interface User {
            id: number;
            username: string;
        }
    }
}
export {};
