/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Prefills the server address on the enrolment screen. */
  readonly VITE_API_URL?: string;
  /** Sends unexpected errors to Sentry; off while unset. */
  readonly VITE_SENTRY_DSN?: string;
}
