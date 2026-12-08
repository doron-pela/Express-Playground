// Expected application failures use a typed result; unexpected failures throw.
export type ServiceError = { code: string; message: string };

// Exactly one of the two tuple positions contains a value.
// The discriminant for a concrete error union is its `code` property.
export type Result<ErrorType extends ServiceError, SuccessType> =
    | [error: ErrorType, data: null]
    | [error: null, data: SuccessType];
