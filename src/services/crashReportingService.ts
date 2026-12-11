import { Platform } from 'react-native';

export interface ParsedSentryDsn {
  endpoint: string;
  publicKey: string;
  projectId: string;
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const TOKEN_RE = /\b(?:Token|Bearer)\s+[A-Za-z0-9._-]{12,}/gi;
const HEX_SECRET_RE = /\b[a-f0-9]{32,64}\b/gi;
const SENSITIVE_KV_RE = /\b(password|passcode|otp|childName|child_name|nickname|id_token|secret)\b\s*[:=]\s*(['"]?)[^,\s}&"']+\2/gi;

export function scrubSensitiveText(input: string): string {
  return String(input || '')
    .replace(EMAIL_RE, '[redacted-email]')
    .replace(TOKEN_RE, '[redacted-token]')
    .replace(HEX_SECRET_RE, '[redacted-hex]')
    .replace(SENSITIVE_KV_RE, '$1=[redacted]')
    .slice(0, 1200);
}

export function parseSentryDsn(dsn: string): ParsedSentryDsn | null {
  const trimmed = (dsn || '').trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+|\/+$/g, '');
    if (!publicKey || !projectId || !url.host) return null;
    const portPart = url.port ? `:${url.port}` : '';
    const endpoint = `${url.protocol}//${url.host}${portPart}/api/${projectId}/store/`;
    return { endpoint, publicKey, projectId };
  } catch {
    return null;
  }
}

class CrashReportingService {
  private initialized = false;
  private readonly sendDefaultPii = false;

  isPiiDisabled(): boolean {
    return this.sendDefaultPii === false;
  }

  getConfiguredDsn(): string {
    return (process.env.EXPO_PUBLIC_SENTRY_DSN || '').trim();
  }

  init(): void {
    if (this.initialized) return;
    this.initialized = true;

    // Hook React Native global JS error handler when available
    const g = globalThis as {
      ErrorUtils?: {
        getGlobalHandler?: () => ((err: unknown, isFatal?: boolean) => void) | undefined;
        setGlobalHandler?: (handler: (err: unknown, isFatal?: boolean) => void) => void;
      };
    };
    if (g.ErrorUtils?.setGlobalHandler) {
      const prev = g.ErrorUtils.getGlobalHandler?.();
      g.ErrorUtils.setGlobalHandler((err: unknown, isFatal?: boolean) => {
        void this.captureException(err, { screen: 'global', isFatal: Boolean(isFatal) });
        if (typeof prev === 'function') {
          prev(err, isFatal);
        }
      });
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('error', (event) => {
        void this.captureException(event.error || event.message, { screen: 'web-window' });
      });
      window.addEventListener('unhandledrejection', (event) => {
        void this.captureException(event.reason, { screen: 'web-promise' });
      });
    }
  }

  async captureException(
    error: unknown,
    context?: { screen?: string; isFatal?: boolean }
  ): Promise<boolean> {
    const parsed = parseSentryDsn(this.getConfiguredDsn());
    if (!parsed) return false;

    const errObj = error instanceof Error ? error : new Error(String(error || 'Unknown error'));
    const message = scrubSensitiveText(errObj.message || 'Unknown error');
    const stack = scrubSensitiveText(errObj.stack || '');

    const payload = {
      platform: Platform.OS === 'web' ? 'javascript' : 'other',
      level: context?.isFatal ? 'fatal' : 'error',
      release: 'kidszone@1.0.0',
      environment: typeof __DEV__ !== 'undefined' && __DEV__ ? 'development' : 'production',
      exception: {
        values: [
          {
            type: scrubSensitiveText(errObj.name || 'Error'),
            value: message,
            ...(stack ? { stacktrace: { frames: [{ filename: context?.screen || 'app', function: stack.slice(0, 300) }] } } : {}),
          },
        ],
      },
      tags: {
        os: Platform.OS,
        screen: scrubSensitiveText(context?.screen || 'unknown'),
        send_default_pii: 'false',
      },
    };

    try {
      const res = await fetch(parsed.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=kidszone/1.0.0`,
        },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export const crashReportingService = new CrashReportingService();

