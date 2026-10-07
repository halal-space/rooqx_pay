import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/database/schema/schema.ts', // Path to your schema
  out: './drizzle', // Folder where SQL migrations will be saved
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DB_URL!,
  },
  verbose: true, // Shows detailed SQL queries in the terminal
  strict: true, // Asks for confirmation before dangerous table changes
});
