// Shared helpers for turning axios errors into user-facing messages.

export function isThrottled(err) {
  return err?.response?.status === 429;
}

// Seconds to wait, from the Retry-After header (CORS-exposed), else the DRF detail text.
export function getRetryAfterSeconds(err) {
  const header = err?.response?.headers?.['retry-after'];
  let seconds = Number.parseInt(header, 10);
  if (!Number.isFinite(seconds)) {
    const detail = err?.response?.data?.detail;
    const match = typeof detail === 'string' && detail.match(/available in (\d+) seconds?/i);
    seconds = match ? Number.parseInt(match[1], 10) : NaN;
  }
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

// "Too many attempts. Please wait about N seconds/minutes and try again." (seconds < 60, else minutes rounded up)
export function waitMessage(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (seconds < 60) {
    return `Too many attempts. Please wait about ${seconds} ${seconds === 1 ? 'second' : 'seconds'} and try again.`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `Too many attempts. Please wait about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} and try again.`;
}

function throttleMessage(err) {
  return waitMessage(getRetryAfterSeconds(err));
}

const FIELD_KEYS = ['email', 'password', 'uid', 'submission'];

// 429 -> friendly wait message (never the raw DRF text); otherwise `detail`, then the
// first field error, then `fallback`.
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (isThrottled(err)) return throttleMessage(err);
  const data = err?.response?.data;
  if (data && typeof data === 'object') {
    if (typeof data.detail === 'string' && data.detail) return data.detail;
    for (const key of FIELD_KEYS) {
      const value = data[key];
      if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
    }
  }
  return fallback;
}
