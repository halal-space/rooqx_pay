import { Module } from '@nestjs/common';
import { EncryptionModule } from '../../encryption/encryption.module';
import { MerchantAccountsService } from './merchant-accounts.service';
import { MerchantAccountQueries } from './repository/queries';

@Module({
  imports: [EncryptionModule],
  providers: [MerchantAccountsService, MerchantAccountQueries],
  exports: [MerchantAccountsService],
})
export class MerchantAccountsModule {}
