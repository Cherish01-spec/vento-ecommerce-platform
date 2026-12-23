// Explicit deployment step. Never drop indexes or reseed data on a cold start.
import mongoose from 'mongoose';
import '../app.js';
import { connectDb, disconnectDb } from '../config/db.js';

try {
  const connection = await connectDb();
  if (!connection) throw new Error('MongoDB is required to create indexes.');
  for (const model of Object.values(mongoose.models)) {
    await model.createIndexes();
    console.info('Ensured indexes for', model.modelName);
  }
} finally {
  await disconnectDb();
}
