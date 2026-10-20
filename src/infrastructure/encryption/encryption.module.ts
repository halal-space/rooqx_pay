import { Global, Module } from '@nestjs/common';
import { EncryptionService } from './encryption.service';
import { ConfigModule } from '@nestjs/config';
import { encryptionConfig } from './encryption.config';

/**
 * @description Global encryption module making EncryptionService available throughout the application.
 */
@Global()
@Module({
  imports: [ConfigModule.forFeature(encryptionConfig)],
  providers: [EncryptionService],
  exports: [EncryptionService],
})
export class EncryptionModule {}
