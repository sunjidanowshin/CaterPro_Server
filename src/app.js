const express = require('express');
const cors = require('cors');
const { pingDb } = require('./db');
const meRouter = require('./routes/me');
const categoriesRouter = require('./routes/categories');
const packagesRouter = require('./routes/packages');
const bookingsRouter = require('./routes/bookings');
const managerRouter = require('./routes/manager');
const adminRouter = require('./routes/admin');
const reviewsRouter = require('./routes/reviews');
const contactRouter = require('./routes/contact');
const partnerRequestsRouter = require('./routes/partnerRequests');
const aiRouter = require('./routes/ai');
const paymentsRouter = require('./routes/payments');
const statsRouter = require('./routes/stats');
const notificationsRouter = require('./routes/notifications');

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
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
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

app.use('/me', meRouter);
app.use('/categories', categoriesRouter);
app.use('/packages', packagesRouter);
app.use('/bookings', bookingsRouter);
app.use('/manager', managerRouter);
app.use('/admin', adminRouter);
app.use('/reviews', reviewsRouter);
app.use('/partner-requests', partnerRequestsRouter);
app.use('/ai', aiRouter);
app.use('/payments', paymentsRouter);
app.use('/stats', statsRouter);
app.use('/notifications', notificationsRouter);
app.use('/', contactRouter);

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

  if (err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate value already exists' });
  }

  const status = err.status || err.statusCode || 500;

  if (status >= 500) {
    console.error(err);
  }

  const message = status >= 500 ? 'Internal server error' : err.message;

  return res.status(status).json({ error: message });
});

module.exports = app;
