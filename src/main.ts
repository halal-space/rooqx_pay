import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';

import { AppModule } from './app.module';
import type { Environment } from './config/environment.types';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService<Environment, true>);

  app.enableShutdownHooks();
  app.setGlobalPrefix('api');
  const port = config.get('app.port', { infer: true });
  await app.listen(port);
  Logger.log(`Rooqx Pay listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
