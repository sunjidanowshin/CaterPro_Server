const express = require('express');
const cors = require('cors');
const { pingDb } = require('./db');
const { verifyToken } = require('./middleware/auth');
const categoriesRouter = require('./routes/categories');

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.disable('x-powered-by');
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/+$/, '');
      return callback(null, allowedOrigins.includes(normalizedOrigin));
    },
    credentials: true,
  }),
);
app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).json({
    name: 'CaterPro API',
    message: 'CaterPro API is running',
  });
});

app.get('/health', async (req, res) => {
  try {
    await pingDb();
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error) {
    console.error('Health check failed:', error.message);
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.get('/me', verifyToken, (req, res) => {
  res.status(200).json({ user: req.user });
});

app.use('/categories', categoriesRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  console.error(err);

  const status = err.status || err.statusCode || 500;
  const message = status >= 500 ? 'Internal server error' : err.message;

  return res.status(status).json({ error: message });
});

module.exports = app;
