import { Injectable, OnModuleInit } from '@nestjs/common';
import { PaymentProvider } from './contracts/payment-provider';
import { ProviderAuthError } from './contracts/provider-errors';
import { PaystackService } from '../paystack/paystack.service';

/**
 * @description Registry/Factory holding all registered payment provider adapters.
 * @summary Allows PaymentService to dynamically resolve Paystack, Flutterwave, Stripe, etc. at runtime.
 */
@Injectable()
export class PaymentProviderRegistry implements OnModuleInit {
  private readonly providers = new Map<string, PaymentProvider>();

  constructor(private readonly paystackService: PaystackService) {}

  /**
   * Automatically registers active provider adapters on startup.
   */
  onModuleInit() {
    this.register('paystack', this.paystackService);
    //this.register('flutterwave', this.flutterwaveService)
  }

  /**
   * Registers a provider adapter under a normalized lowercase rail name.
   */
  register(name: string, provider: PaymentProvider) {
    this.providers.set(name.toLowerCase(), provider);
  }

  /**
   * Resolves the provider adapter for the requested payment rail.
   */
  get(name: string): PaymentProvider {
    const provider = this.providers.get(name.toLowerCase());
    if (!provider) {
      throw new ProviderAuthError(
        `Payment provider [${name}] is not supported or active`,
      );
    }
    return provider;
  }
}
