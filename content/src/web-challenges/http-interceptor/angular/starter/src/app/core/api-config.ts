/** Every URL of the application's API starts with this prefix. */
export const API_PREFIX = '/api/';

/**
 * API endpoints anyone may call: requests to these paths never carry the
 * access token (the token must not leak to endpoints that do not need it).
 */
export const PUBLIC_API_PATHS: readonly string[] = ['/api/health', '/api/announcements'];
