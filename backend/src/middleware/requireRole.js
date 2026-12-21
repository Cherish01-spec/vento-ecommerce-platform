import { roles } from '../models/User.js';
import { ApiError } from './errorHandler.js';

// roles is ordered by inheritance. Admin includes staff, staff includes customer.
export function requireRole(...allowed) {
  if (!allowed.length || allowed.some(role => !roles.includes(role))) {
    throw new TypeError('A valid Vento role is required.');
  }
  const minimum = Math.min(...allowed.map(role => roles.indexOf(role)));
  return (req, res, next) => {
    if (!req.user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    if (roles.indexOf(req.user.role) < minimum) {
      throw new ApiError(403, 'FORBIDDEN', 'Insufficient permissions.');
    }
    next();
  };
}
