import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ImageStyle, StyleProp, StyleSheet, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { isRemoteImageSource, resolveOfflineMediaSource } from '../../utils/remoteAssets';
import { transparentRender } from '../../utils/transparentRenders';

export interface Remote3DImageProps {
  /** `{ uri }` from characterAsset(), a backend URL source, or a bundled require() number. */
  source: unknown;
  style: StyleProp<ImageStyle>;
  contentFit?: 'contain' | 'cover';
  /**
   * Shown instead of the image when it can't load (offline before the first download, 404...).
   * Pass the vector art / emoji the screen used before remote renders existed, so a child
   * never sees an empty box.
   */
  fallback?: React.ReactNode;
  accessibilityLabel?: string;
}

/** How long an image may take before its stand-in (fallback art or a spinner) appears. */
export const REMOTE_IMAGE_PLACEHOLDER_DELAY_MS = 250;

/** Images already shown once this session; they come from cache, so no stand-in is needed. */
const loadedImageKeys = new Set<string>();
export const markRemoteImageLoaded = (key: string) => {
  if (key) loadedImageKeys.add(key);
};
export const isRemoteImageLoaded = (key: string) => loadedImageKeys.has(key);

/** Network pictures not yet shown this session need a stand-in; bundled and on-device files do not. */
export function needsLoadingStandIn(source: unknown, key: string): boolean {
  return isRemoteImageSource(source) && /^https?:/i.test(source.uri) && !isRemoteImageLoaded(key);
}

/** Delays before each automatic re-download after a failed load (a weak 3G/4G blip). */
export const REMOTE_IMAGE_RETRY_DELAYS_MS = [2000, 8000];

/**
 * Schedules bounded retries after load errors. Each failure schedules the next attempt
 * (`onRetry(attemptNumber)`) until the delays run out; cancel() drops anything pending.
 * Kept free of React so the timing can be unit-tested with fake timers.
 */
export function createImageRetryScheduler(
  onRetry: (attempt: number) => void,
  delays: readonly number[] = REMOTE_IMAGE_RETRY_DELAYS_MS
) {
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return {
    /** Call on every load error. Returns false once retries are exhausted. */
    fail(): boolean {
      cancel();
      if (attempt >= delays.length) return false;
      const delay = delays[attempt];
      timer = setTimeout(() => {
        timer = null;
        attempt += 1;
        onRetry(attempt);
      }, delay);
      return true;
    },
    cancel,
    reset() {
      cancel();
      attempt = 0;
    },
  };
}

/**
 * Renders a 3D character image with expo-image: memory + disk cache (downloaded once, then
 * available offline), a short cross-fade, and a graceful fallback when the image fails.
 * After a failure the fallback shows immediately while the image is retried quietly behind
 * it a couple of times; the render replaces the fallback only once it has actually loaded.
 */
export const Remote3DImage: React.FC<Remote3DImageProps> = ({
  source,
  style,
  contentFit = 'contain',
  fallback = null,
  accessibilityLabel,
}) => {
  const resolvedSource = transparentRender(resolveOfflineMediaSource(source));
  const key = isRemoteImageSource(resolvedSource) ? resolvedSource.uri : String(resolvedSource ?? '');
  const [failed, setFailed] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  // Remote renders can take a while before the offline pack is installed: show a stand-in
  // instead of an empty circle until the picture arrives.
  const needsStandIn = needsLoadingStandIn(resolvedSource, key);
  const [loaded, setLoaded] = useState(!needsStandIn);
  const [showStandIn, setShowStandIn] = useState(false);
  const schedulerRef = useRef<ReturnType<typeof createImageRetryScheduler> | null>(null);
  if (!schedulerRef.current) {
    schedulerRef.current = createImageRetryScheduler((attempt) => setRetryAttempt(attempt));
  }

  // A recycled list cell may receive a new source: give it a fresh attempt and retry budget.
  useEffect(() => {
    setFailed(false);
    setRetryAttempt(0);
    schedulerRef.current?.reset();
    setLoaded(!needsLoadingStandIn(resolvedSource, key));
    setShowStandIn(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (loaded || failed) return;
    const timer = setTimeout(() => setShowStandIn(true), REMOTE_IMAGE_PLACEHOLDER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [loaded, failed, key]);

  const handleLoad = () => {
    markRemoteImageLoaded(key);
    setLoaded(true);
  };

  useEffect(() => () => schedulerRef.current?.cancel(), []);

  const handleError = () => {
    setFailed(true);
    schedulerRef.current?.fail();
  };

  if (!resolvedSource) {
    return <View style={[style, styles.center]}>{fallback}</View>;
  }

  if (failed) {
    return (
      <View style={[style, styles.center]}>
        {fallback}
        {retryAttempt > 0 ? (
          // Invisible until loaded: onLoad swaps back to the normal image path (now cached).
          <ExpoImage
            key={`${key}#retry${retryAttempt}`}
            source={resolvedSource as never}
            style={[StyleSheet.absoluteFill, styles.hidden]}
            contentFit={contentFit}
            cachePolicy="memory-disk"
            allowDownscaling={true}
            onLoad={() => {
              markRemoteImageLoaded(key);
              setLoaded(true);
              setFailed(false);
            }}
            onError={handleError}
          />
        ) : null}
      </View>
    );
  }

  if (!loaded) {
    return (
      <View style={[style, styles.center, styles.clip]} testID="remote-image-loading">
        {showStandIn ? fallback ?? <ActivityIndicator size="small" color="#A88BFF" /> : null}
        <ExpoImage
          source={resolvedSource as never}
          style={StyleSheet.absoluteFill}
          contentFit={contentFit}
          cachePolicy="memory-disk"
          allowDownscaling={true}
          transition={0}
          accessibilityLabel={accessibilityLabel}
          onLoad={handleLoad}
          onError={handleError}
        />
      </View>
    );
  }

  return (
    <ExpoImage
      source={resolvedSource as never}
      style={style}
      contentFit={contentFit}
      cachePolicy="memory-disk"
      allowDownscaling={true}
      transition={0}
      recyclingKey={key}
      accessibilityLabel={accessibilityLabel}
      onError={handleError}
    />
  );
};

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  hidden: {
    opacity: 0,
  },
  clip: {
    overflow: 'hidden',
  },
});
