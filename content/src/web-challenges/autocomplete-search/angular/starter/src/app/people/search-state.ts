import type { Person } from './person';

/**
 * What the search shows (provided):
 * - `idle`: no search (the query is shorter than 2 characters);
 * - `loading`: a request for `query` is in flight;
 * - `done`: `results` are the people matching `query` (possibly none);
 * - `error`: the request for `query` failed.
 */
export type SearchState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading'; readonly query: string }
  | { readonly status: 'done'; readonly query: string; readonly results: readonly Person[] }
  | { readonly status: 'error'; readonly query: string };

/** The state before (and between) searches. */
export const IDLE: SearchState = { status: 'idle' };

/** Queries shorter than this are not searched. */
export const MIN_QUERY_LENGTH = 2;
