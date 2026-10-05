import { Logger } from 'nestjs-pino';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module';
import type { EnvConfig } from './config/env.config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService<EnvConfig, true>);

   const logger = app.get(Logger);
     app.useLogger(logger);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  const port = config.get('PORT', { infer: true });
  await app.listen(port);
   logger.log(`Rooqx Pay listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
