require('./config');
const app = require('./app');
const { ready } = require('./db');

const PORT = Number(process.env.PORT) || 5000;

ready
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
