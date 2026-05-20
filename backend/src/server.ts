import app from './app';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db } from './db';
import * as dotenv from 'dotenv';
dotenv.config();

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    console.log('Verifying connection and performing migrations...');
    // Programmatically runs migrations in the './drizzle' folder
    await migrate(db, { migrationsFolder: './drizzle' });
    console.log('Database schema is up to date.');

    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
    });
  } catch (error) {
    console.error('CRITICAL: Server startup failed:', error);
    process.exit(1);
  }
}

startServer();
