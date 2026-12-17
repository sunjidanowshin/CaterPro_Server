require('dotenv').config({ quiet: true });

const app = require('./app');

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`CaterPro API running on http://localhost:${PORT}`);
});
