import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFound(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', 'Route not found.'));
}

function publicError(error) {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) {
    const details = error.issues.map(({ path, code }) => ({ path, code }));
    return new ApiError(400, 'VALIDATION_ERROR', 'Invalid request.', details);
  }
  if (error.type === 'entity.parse.failed') {
    return new ApiError(400, 'INVALID_JSON', 'Malformed JSON body.');
  }
  if (error.type === 'entity.too.large') {
    return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large.');
  }
  if (error.status === 415) {
    return new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Unsupported request encoding.');
  }
  if (error.name === 'CastError' || error.name === 'ValidationError' || error instanceof URIError) {
    return new ApiError(400, 'VALIDATION_ERROR', 'Invalid request.');
  }
  if (error.name === 'MongooseServerSelectionError' || error.name === 'MongoServerSelectionError' || error.code === 'MISSING_MONGODB_URI') {
    return new ApiError(503, 'DB_UNAVAILABLE', 'Database connection failed. Verify MONGODB_URI and Atlas Network Access (0.0.0.0/0).');
  }
  if (error.code === 11000) {
    return new ApiError(409, 'CONFLICT', 'Record already exists.');
  }
  return new ApiError(500, 'INTERNAL_ERROR', 'Internal server error.');
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const { status, code, message, details } = publicError(error);
  res.set('Cache-Control', 'no-store').status(status).json({ ok: false, error: { code, message, details } });
}
