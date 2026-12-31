import { defineEventHandler } from 'h3';
import { assertSameOrigin } from '../lib/same-origin';

/**
 * Runs before every route, so a new route that changes data is covered without
 * remembering to ask for it. See ../lib/same-origin.ts.
 */
export default defineEventHandler((event) => assertSameOrigin(event));
