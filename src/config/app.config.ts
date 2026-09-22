import { registerAs } from '@nestjs/config';

import type { Environment } from './environment.types';

export const appConfig = registerAs(
  'app',
  (): Environment['app'] => ({
    environment: (process.env.NODE_ENV ?? 'development') as Environment['app']['environment'],
    port: Number(process.env.PORT ?? 3000),
  }),
);
