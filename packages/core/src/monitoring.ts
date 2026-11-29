/**
 * What error monitoring may send to its provider (ARCH §8.1, §11), shared by the till and the API.
 * It is an allow-list: anything not named here stays behind, including whatever a later SDK
 * version starts to collect.
 */

/** `https://<key>@<host>/<project number>`. */
const DSN = /^https:\/\/[A-Za-z0-9]+@[A-Za-z0-9.-]+(?::\d+)?(?:\/[\w-]+)*\/\d+$/;

export function isMonitoringDsn(value: string): boolean {
  return DSN.test(value);
}

type Fields = Record<string, unknown>;

/** Stable codes such as `P2002`, `23505` or `SEQ_GAP`; never free text. */
const ERROR_CODE = /^[A-Z0-9_]{2,40}$/;
/** A class name such as `TypeError`; a name made of free text could say anything. */
const ERROR_TYPE = /^[A-Za-z_$][\w$.]{0,99}$/;

const EVENT_FIELDS = ['event_id', 'timestamp', 'platform', 'level', 'environment', 'release'];
const FRAME_FIELDS = ['filename', 'function', 'lineno', 'colno', 'in_app'];

function fields(value: unknown): Fields {
  return typeof value === 'object' && value !== null ? (value as Fields) : {};
}

function pick(source: Fields, names: readonly string[]): Fields {
  return Object.fromEntries(
    names.filter((name) => source[name] !== undefined).map((name) => [name, source[name]]),
  );
}

function scrubFrame(frame: unknown): Fields {
  const kept = pick(fields(frame), FRAME_FIELDS);
  // A script address can carry a query string.
  if (typeof kept.filename === 'string') kept.filename = kept.filename.split(/[?#]/)[0];
  return kept;
}

/** The message is left out: database, parser and browser errors quote the data they failed on. */
function scrubException(value: unknown): Fields {
  const { type, mechanism, stacktrace } = fields(value);
  const { frames } = fields(stacktrace);
  return {
    type: typeof type === 'string' && ERROR_TYPE.test(type) ? type : 'Error',
    ...(mechanism === undefined ? {} : { mechanism: pick(fields(mechanism), ['type', 'handled']) }),
    ...(Array.isArray(frames) ? { stacktrace: { frames: frames.map(scrubFrame) } } : {}),
  };
}

/**
 * Rebuilds an error event from the fields that are safe to send: error types, code locations and
 * the stable error code of `originalError`. Anything that is not an error report is dropped.
 */
export function scrubErrorReport<E extends object>(event: E, originalError?: unknown): E | null {
  const source = event as Fields;
  const { values } = fields(source.exception);
  if (source.type !== undefined || !Array.isArray(values) || values.length === 0) return null;

  const sdk = fields(source.sdk);
  const { code } = fields(originalError);
  return {
    ...pick(source, EVENT_FIELDS),
    // The provider must not work out the sender's IP address.
    sdk: { ...sdk, settings: { ...fields(sdk.settings), infer_ip: 'never' } },
    exception: { values: values.map(scrubException) },
    ...(typeof code === 'string' && ERROR_CODE.test(code) ? { tags: { error_code: code } } : {}),
  } as E;
}
