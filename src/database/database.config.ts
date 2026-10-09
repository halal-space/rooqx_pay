import { registerAs } from '@nestjs/config';

export const databaseConfig = registerAs('database', () => ({
  url: process.env.DB_URL!,
  ssl: process.env.NODE_ENV === 'production',
  maxConnections: Number(process.env.MAX_DB_CONNECTIONS) || 20,
}));
