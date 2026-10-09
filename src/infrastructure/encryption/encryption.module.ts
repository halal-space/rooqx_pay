import { Global, Module } from '@nestjs/common';
import { EncryptionService } from './encryption.service';

/**
 * @description Global encryption module making EncryptionService available throughout the application.
 */
@Global()
@Module({
  providers: [EncryptionService],
  exports: [EncryptionService],
})
export class EncryptionModule {}
