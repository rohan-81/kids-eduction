import { safeGetApiBaseUrl } from './apiConfig';

let backendWarmed = false;

/**
 * Lightweight, dependency-free startup ping so the backend connection warms up
 * without pulling apiService and ~1 MB of static curriculum data into the entry bundle.
 */
export function warmUpBackend(): void {
  if (backendWarmed) return;
  backendWarmed = true;
  if (typeof process !== 'undefined' && process.env?.JEST_WORKER_ID) return;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const timer = timeoutId as unknown as { unref?: () => void };
    if (typeof timer === 'object' && typeof timer.unref === 'function') {
      timer.unref();
    }
    fetch(`${safeGetApiBaseUrl()}/lessons/categories/`, {
      method: 'GET',
      signal: controller.signal,
    })
      .catch(() => {})
      .finally(() => clearTimeout(timeoutId));
  } catch {}
}

