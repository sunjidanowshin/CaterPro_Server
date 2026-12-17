require('dotenv').config({ quiet: true });

const app = require('./app');
const { closeDb } = require('./db');

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
  console.log(`CaterPro API running on http://localhost:${PORT}`);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`${signal} received, shutting down`);

  server.close(async () => {
    try {
      await closeDb();
    } catch (error) {
      console.error('Failed to close MongoDB connection:', error.message);
    } finally {
      process.exit(0);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
