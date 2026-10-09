/**
 * this is the paystack provider file for initiallizing transation etc
 */

import { PaymentProvider } from '../../common/provider/provider.interface';
import {
  InitializePaymentDto,
  VerifyPaymentDto,
  RefundPaymentDto,
  HandleWebhookDto,
} from '../../common/provider/provider.dto';
import { Header, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import { paystackConfig } from './shared/config/paystack.config';
import axios, { AxiosError } from 'axios';
import { PaymentProviderError } from '../../common/provider/provider.errors';
import { generateTransactionReference } from '../../common/helpers/gen-random-ref-no';
import { success } from 'zod';

@Injectable()
export class PaystackService<T> implements PaymentProvider<T> {
  private readonly logger = new Logger(PaystackService.name);

  constructor(
    // i used the inject function to inject the paystack config only in
    // instead of using private readonly configService: ConfigService<EnvConfig, true>,
    //and injectiong the entier env vars
    @Inject(paystackConfig.KEY)
    private readonly config: ConfigType<typeof paystackConfig>,
  ) {}
  /**
   * @description this is to initialize transation
   * @param dto
   * @returns tODO WRITE THE PAYMAENT RESPONSE IN TERFACE IN THE PROVIER
   */
  async initializeTransaction(dto: InitializePaymentDto): Promise<T> {
    try {
      const initTransactionUrl = `${this.config.base_url}/transaction/initialize`;
      this.logger.log('initTransactionUrl', initTransactionUrl);
      const secretKey = this.config.test_secret_key;
      this.logger.log('secretkey', secretKey);

      // Generating the transaction reference
      const transactionReference = generateTransactionReference();
      const payload = { ...dto, reference: transactionReference };

      const resp = await axios.post(initTransactionUrl, payload, {
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/json',
        },

        timeout: 50000,
      });

      console.log('initTranscreponse:', resp);
      this.logger.log('transactionReference', transactionReference);
      return {
        success: true,
        reference: transactionReference,
        data: resp.data,
      } as T;
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        console.log('initTranscreponse:', err.response?.data);
        console.log('Status:', err.response?.status);

        // Saving status, code and type of  so we can track the error type
        let statusCode = err.response?.status;
        let code = err.response?.data.code;
        let type = err.response?.data.type;
        let message = err.response?.data.message || err.message;

        if (err.code === 'ECONNABORTED') {
          throw new PaymentProviderError(message, code, type, true);
        }
        if (err.response?.status === 500) {
          throw new PaymentProviderError(message, code, type, true);
        }
        // Handle other HTTP errors (4xx, etc.)
        throw new PaymentProviderError(message, type, code, false);
      }
      // Rethrow any unexpected non-Axios error or generic fallback
      if (err instanceof PaymentProviderError) {
        throw err;
      }
      throw new PaymentProviderError(
        'Failed to initialize transaction',
        'UNEXPECTED_ERROR',
        'NETWORK',
        false,
      );
    }
  }

  /**
   * @description this is to verify transation
   * @param dto
   * @returns TODO_WRITE_THE_VERIFY_TRANSACTION_RESPONSE_IN_TERFACE_IN_THE_PROVIER
   */
  async verifyTransaction(reference: string): Promise<T> {
    console.log(`url: ${this.config.base_url}/transaction/verify/${reference}`);
    try {
      const resp = await axios.get(
        `${this.config.base_url}/transaction/verify/${reference}`,
        {
          headers: {
            Authorization: `Bearer ${this.config.test_secret_key}`,
            'Content-Type': 'application/json',
          },

          timeout: 50000,
        },
      );
      console.log('resp', resp.data);
      return {
        success: true,
        message: resp.data.message,
        data: resp.data,
      } as T;
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        console.log('resp', err?.response?.data);
        if (err.code === 'ECONNABORTED') {
          throw new PaymentProviderError(
            'Paystack verification timed out',
            'TIMEOUT',
            'NETWORK',
            true,
          );
        }
        let data = err.response?.data;
        let message = data.message || err.message;
        let code = data.code;
        let type = data.type;
        console.log('data', data);
        console.log('message', message);
        console.log('code', code);
        console.log('type', type);

        throw new PaymentProviderError(message, type, code, false);
      }
      throw new PaymentProviderError(
        'Failed to verify transaction',
        'UNEXPECTED_ERROR',
        'NETWORK',
        false,
      );
    }
  }

  /**
   * @description this is to refund transation
   * @param dto
   */
  refundTransaction(dto: RefundPaymentDto): Promise<T> {
    throw new Error('Method not implemented.');
  }
  handleWebhook(dto: HandleWebhookDto): Promise<T> {
    throw new Error('Method not implemented.');
  }
}
