import { once } from 'node:events';
import { app } from './app.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { startCleanup } from './jobs/cleanupReservations.js';

export default app;

async function startServer() {
  try {
    await connectDb();
    const server = app.listen(env.PORT);
    await once(server, 'listening');
    const stopCleanup = env.MONGODB_URI ? startCleanup() : null;
    console.info('Vento API listening on port ' + server.address().port);

    function shutdown() {
      server.close(async () => {
        await stopCleanup?.();
        await disconnectDb();
      });
    }

    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    console.error('Vento startup failed:', error.code ?? error.name);
    await disconnectDb();
    process.exitCode = 1;
  }
}

if (!process.env.VERCEL) {
  startServer();
}
