import { once } from 'node:events';
import { app } from './app.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';

try {
  await connectDb();
  const server = app.listen(env.PORT);
  await once(server, 'listening');
  console.info('Vento API listening on port ' + server.address().port);

  function shutdown() {
    server.close(async () => {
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
