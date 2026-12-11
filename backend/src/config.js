require('dotenv').config({ quiet: true });

const JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

module.exports = {
  JWT_SECRET,
  JWT_EXPIRES_IN,
};
