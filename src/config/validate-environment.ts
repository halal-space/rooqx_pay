import { EnvConfig, envSchema } from "./env.config";

/**
 * @function Validation of enviroment varibale jus to make sure the env load up correctly with real values
 * 
 */
export const validateEnvVar = (config: Record<string, unknown>): EnvConfig => {
  try {
    //used safe parse instead of parse() because safe parse does not throw error 
    // on faild validation it return the parsed value 
    const result = envSchema.safeParse(config);
    // using zod schema to validate env varibles
    
    if(!result.success){
      throw new Error(`Invalid environment variables\n Error: ${result.error.message}`);
    }
    return result.data;
  } catch (error: unknown) {
    // throw the error 
    throw error;
  }
}




/*import Joi from 'joi';

const keyForMode = (mode: 'test' | 'live', kind: 'PUBLIC' | 'SECRET'): Joi.StringSchema =>
  Joi.string()
    .trim()
    .pattern(new RegExp(`^${kind === 'PUBLIC' ? 'pk' : 'sk'}_${mode}_[A-Za-z0-9]+$`))
    .required()
    .messages({
      'string.pattern.base': `PAYSTACK_${mode.toUpperCase()}_${kind}_KEY must be a ${mode} ${kind.toLowerCase()} key`,
    });

const environmentSchema = Joi.object<NodeJS.ProcessEnv>({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().integer().min(1).max(65_535).default(3000),
  PAYSTACK_MODE: Joi.string().valid('test', 'live').default('test'),
  PAYSTACK_BASE_URL: Joi.string().uri({ scheme: ['https'] }).default('https://api.paystack.co'),
  PAYSTACK_TIMEOUT_MS: Joi.number().integer().min(1_000).max(30_000).default(10_000),
  PAYSTACK_TEST_SECRET_KEY: Joi.when('PAYSTACK_MODE', {
    is: 'test',
    then: keyForMode('test', 'SECRET'),
    otherwise: Joi.string().allow('').optional(),
  }),
  PAYSTACK_TEST_PUBLIC_KEY: Joi.when('PAYSTACK_MODE', {
    is: 'test',
    then: keyForMode('test', 'PUBLIC'),
    otherwise: Joi.string().allow('').optional(),
  }),
  PAYSTACK_LIVE_SECRET_KEY: Joi.when('PAYSTACK_MODE', {
    is: 'live',
    then: keyForMode('live', 'SECRET'),
    otherwise: Joi.string().allow('').optional(),
  }),
  PAYSTACK_LIVE_PUBLIC_KEY: Joi.when('PAYSTACK_MODE', {
    is: 'live',
    then: keyForMode('live', 'PUBLIC'),
    otherwise: Joi.string().allow('').optional(),
  }),
}).unknown(true);

export function validateEnvironment(environment: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const result: Joi.ValidationResult<NodeJS.ProcessEnv> = environmentSchema.validate(environment, {
    abortEarly: false,
    convert: true,
  });

  if (result.error) {
    throw new Error(`Environment validation failed: ${result.error.message}`);
  }

  if (result.value.NODE_ENV === 'production' && result.value.PAYSTACK_MODE !== 'live') {
    throw new Error('Environment validation failed: production requires PAYSTACK_MODE=live');
  }

  return result.value;
}
*/