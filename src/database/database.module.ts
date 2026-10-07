import { Global, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigModule, ConfigType } from '@nestjs/config';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { databaseConfig } from './database.confg';
import { DRIZZLE } from './database.constant';
import * as schema from './schema/schema';
import { DatabaseService } from './database.service';

export type DrizzleDB = NodePgDatabase<typeof schema>;

let pool: Pool; // Stored so shutdown hook can close it

@Global()
@Module({
  imports: [ConfigModule.forFeature(databaseConfig)],
  providers: [
    {
      provide: DRIZZLE,
      inject: [databaseConfig.KEY],
      useFactory: (config: ConfigType<typeof databaseConfig>) => {
        pool = new Pool({
          connectionString: config.url,
          max: config.maxConnections,
          idleTimeoutMillis: 30_000,
          connectionTimeoutMillis: 5_000,
          ssl: config.ssl ? { rejectUnauthorized: true } : false,
        });

        return drizzle(pool, { schema });
      },
    },
    DatabaseService,
  ],
  exports: [DRIZZLE, DatabaseService],
})
export class DatabaseModule implements OnApplicationShutdown {
  async onApplicationShutdown() {
    if (pool) await pool.end();
  }
}
