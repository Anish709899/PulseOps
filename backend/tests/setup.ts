process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-min-16-chars';
process.env.DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://pulseops:pulseops@localhost:5432/pulseops_test?schema=public';
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
process.env.APP_URL = 'http://localhost:5173';
process.env.API_URL = 'http://localhost:4000';
