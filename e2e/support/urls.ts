// `localhost`: a secure context, so service workers work without HTTPS.
export const APP_URL = 'http://localhost:4173';
export const UPDATE_APP_URL = 'http://localhost:4174';
/** The real API the stack tests start; not 3000, so `pnpm dev` can keep running. */
export const API_URL = 'http://localhost:3100';
