import {
  Global,
  Module,
  OnApplicationShutdown,
  Inject,
  Logger,
} from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { databaseConfig } from './database.config';
import { DRIZZLE, PG_POOL } from './database.constant';
import * as schema from './schema';
import { DatabaseService } from './database.service';

// Type alias representing the fully-typed Drizzle database instance.
export type DrizzleDB = NodePgDatabase<typeof schema>;

@Global()
@Module({
  imports: [ConfigModule.forFeature(databaseConfig)],
  providers: [
    {
      // Provides the pg.Pool instance via dependency injection.
      provide: PG_POOL,
      inject: [databaseConfig.KEY],
      useFactory: (config: ConfigType<typeof databaseConfig>) => {
        const logger = new Logger('DatabasePool');

        const pool = new Pool({
          connectionString: config.url,
          max: config.maxConnections,
          idleTimeoutMillis: 30_000,
          connectionTimeoutMillis: 5_000,
          ssl: config.ssl ? { rejectUnauthorized: true } : false,
        });

        // Prevents idle client socket disconnects from crashing the Node.js process.
        pool.on('error', (err) => {
          logger.error('Unexpected idle PostgreSQL client error', err);
        });

        return pool;
      },
    },
    {
      // Provides the Drizzle ORM client using the injected connection pool.
      provide: DRIZZLE,
      inject: [PG_POOL],
      useFactory: (pool: Pool) => {
        return drizzle(pool, { schema });
      },
    },
    DatabaseService,
  ],
  // Exports providers so any module in the application can use Drizzle or DatabaseService.
  exports: [DRIZZLE, DatabaseService],
})
export class DatabaseModule implements OnApplicationShutdown {
  // Injects the pool directly so NestJS manages its lifecycle cleanly.
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  // Closes all pool connections cleanly when the application receives SIGTERM / SIGINT.
  async onApplicationShutdown() {
    await this.pool.end();
  }
}
