import type { AudioPlayer, AudioStatus, AudioSubscription } from './nativeModules';

export function playbackFailed(status: AudioStatus): boolean {
  return Boolean((status as AudioStatus & { error?: string }).error)
    || /^(error|failed)$/i.test(status.playbackState);
}

/** Resolve only after the player confirms playback. A call to play() can simply queue loading. */
export function startNativePlayback(player: AudioPlayer, signal: AbortSignal, timeoutMs = 5000): Promise<boolean> {
  if (signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    let subscription: AudioSubscription | undefined;
    let settled = false;
    const finish = (started: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      try { subscription?.remove(); } catch {}
      resolve(started);
    };
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, timeoutMs);
    const inspect = (status: AudioStatus | undefined) => {
      if (!status) return;
      if (playbackFailed(status)) finish(false);
      else if (status.playing && status.isLoaded && !status.isBuffering) finish(true);
    };
    signal.addEventListener('abort', cancel, { once: true });
    try {
      subscription = player.addListener('playbackStatusUpdate', inspect);
      if (settled) {
        subscription.remove();
        return;
      }
      player.play();
      inspect(player.currentStatus);
    } catch {
      finish(false);
    }
  });
}
