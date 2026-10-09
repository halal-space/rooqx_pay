import { uuid } from 'drizzle-orm/pg-core';

/**
 * @description Shared foreign key columns enforcing tenant isolation.
 * @summary Every merchant/developer resource must belong to an organization and optional project.
 */
export const tenantColumns = {
  // Required parent organization ID; isolates data boundaries between distinct merchants.
  organizationId: uuid('organization_id').notNull(),

  // Optional project/application ID; allows merchants to partition data per app/environment.
  projectId: uuid('project_id'),
};
