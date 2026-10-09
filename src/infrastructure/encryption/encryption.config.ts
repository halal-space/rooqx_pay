import { registerAs } from '@nestjs/config';
import z from 'zod';

export interface EncryptionIntface {
  key: string;
}

export const encryptionConfig = registerAs(
  'encryption',
  (): EncryptionIntface => {
    // I used the "!" here cuz since the zod runs the evn validation on app start up
    // So the secret key , public key , base url , timeout and mode is guaranteed to be there
    return {
      key: process.env.ENCRYPTION_KEY!,
    };
  },
);
