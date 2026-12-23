import { connectDb } from '../config/db.js';

export async function connectForRequest(res) {
  const start = performance.now();
  await connectDb();
  res.locals.connectMs = performance.now() - start;
}

export async function database(req, res, next) {
  await connectForRequest(res);
  next();
}
