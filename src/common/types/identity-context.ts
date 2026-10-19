/**
 * @description Normalized tenant authentication context.
 * @summary Decouples auth providers (API Key, JWT, future Gateway) from billing domain logic.
 */
export interface IdentityContext {
  // Authenticated user ID (if request originated from dashboard/session).
  userId?: string;

  // Merchant tenant boundary; mandatory for every billing/payment operation.
  organizationId: string;

  // Specific project or application scope within the merchant organization.
  projectId?: string;

  // Permission scopes granted to this request (e.g., ['payments:read', 'payments:write']).
  scopes: string[];

  // Distributed trace ID propagated across services and logs.
  requestId: string;
}
