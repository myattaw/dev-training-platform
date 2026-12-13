import type { WebChallengeSource } from '@pracstack/content-model';
import type { Mutant } from './helpers';
import * as consistentErrorHandling from './consistent-error-handling/challenge';
import * as dependencyInjection from './dependency-injection-troubleshooting/challenge';
import * as employeeRestApi from './employee-rest-api/challenge';
import * as fixBrokenTaskApi from './fix-broken-task-api/challenge';
import * as orderService from './order-service/challenge';
import * as paginationSorting from './pagination-sorting/challenge';
import * as productSearchApi from './product-search-api/challenge';
import * as roleBasedAccessControl from './role-based-access-control/challenge';
import * as autocompleteSearch from './autocomplete-search/challenge';
import * as employeeRegistrationForm from './employee-registration-form/challenge';
import * as reusableDataTable from './reusable-data-table/challenge';
import * as employeeDirectory from './employee-directory/challenge';
import * as expenseTracker from './expense-tracker/challenge';
import * as taskManager from './task-manager/challenge';
import * as employeeManagementPortal from './employee-management-portal/challenge';
import * as httpInterceptor from './http-interceptor/challenge';
import * as productCatalog from './product-catalog/challenge';
import * as shoppingCart from './shopping-cart/challenge';
import * as userRegistration from './user-registration/challenge';
import * as fixNPlusOneQueries from './fix-n-plus-one-queries/challenge';
import * as paginateWithFetchJoins from './paginate-with-fetch-joins/challenge';
import * as lazyLoadingAfterTransaction from './lazy-loading-after-transaction/challenge';
import * as bulkImportPerformance from './bulk-import-performance/challenge';
import * as lostUpdateOptimisticLocking from './lost-update-optimistic-locking/challenge';
import * as transactionalPitfalls from './transactional-pitfalls/challenge';
import * as sendEmailAfterCommit from './send-email-after-commit/challenge';
import * as idempotentPayments from './idempotent-payments/challenge';
import * as connectionPoolExhaustion from './connection-pool-exhaustion/challenge';
import * as deadlockInTransfers from './deadlock-in-transfers/challenge';
import * as moneyAndTimeBugs from './money-and-time-bugs/challenge';
import * as idorOrderAccess from './idor-order-access/challenge';
import * as massAssignment from './mass-assignment/challenge';
import * as sqlInjectionSearch from './sql-injection-search/challenge';
import * as jwtValidation from './jwt-validation/challenge';
import * as missingTimeouts from './missing-timeouts/challenge';
import * as retryStormCircuitBreaker from './retry-storm-circuit-breaker/challenge';
import * as staleCacheInvalidation from './stale-cache-invalidation/challenge';
import * as cacheStampede from './cache-stampede/challenge';
import * as zeroDowntimeColumnRename from './zero-downtime-column-rename/challenge';
import * as traceWithCorrelationIds from './trace-with-correlation-ids/challenge';

export interface WebChallengeEntry {
  readonly source: WebChallengeSource;
  /** Deliberately wrong solutions the hidden tests must reject (checked with the real runners). */
  readonly mutants: readonly Mutant[];
}

/** All Web Development Challenges, in catalog order. */
export const WEB_CHALLENGES: readonly WebChallengeEntry[] = [
  employeeRestApi,
  userRegistration,
  productSearchApi,
  paginationSorting,
  orderService,
  fixBrokenTaskApi,
  consistentErrorHandling,
  dependencyInjection,
  roleBasedAccessControl,
  // Enterprise incidents: data access, transactions, concurrency (Spring Boot, Django)
  fixNPlusOneQueries,
  paginateWithFetchJoins,
  lazyLoadingAfterTransaction,
  bulkImportPerformance,
  lostUpdateOptimisticLocking,
  transactionalPitfalls,
  sendEmailAfterCommit,
  idempotentPayments,
  connectionPoolExhaustion,
  deadlockInTransfers,
  moneyAndTimeBugs,
  // Enterprise incidents: security, resilience, caching, schema changes, observability
  idorOrderAccess,
  massAssignment,
  sqlInjectionSearch,
  jwtValidation,
  missingTimeouts,
  retryStormCircuitBreaker,
  staleCacheInvalidation,
  cacheStampede,
  zeroDowntimeColumnRename,
  traceWithCorrelationIds,
  // Frontend (Angular)
  shoppingCart,
  employeeDirectory,
  taskManager,
  expenseTracker,
  employeeRegistrationForm,
  reusableDataTable,
  productCatalog,
  autocompleteSearch,
  employeeManagementPortal,
  httpInterceptor,
];
