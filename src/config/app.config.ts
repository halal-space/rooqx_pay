import { registerAs } from '@nestjs/config';

import type { EnvConfig } from './env.config';

export  interface Appconfig{
  env: EnvConfig['NODE_ENV']
  port: EnvConfig['PORT']
}

//Nothice i did not add return, this is intention cuz i did an implicit return 
//i.e i did => ({...}) instead of => {return {...}} 
//adding parenthesis means implict return
export const appConfig = registerAs(
  'app',
  (): Appconfig => ({
    env: (process.env.NODE_ENV ?? 'development') as EnvConfig['NODE_ENV'],
    port: Number(process.env.PORT ?? 6000),
  }),
);
