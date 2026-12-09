import { startNativePlayback } from '../src/services/nativePlayback';
import type { AudioPlayer, AudioStatus } from '../src/services/nativeModules';
import { synthesizeLocalWebSpeech } from '../src/services/localWebSpeech';

function nativePlayer() {
  let listener: ((status: AudioStatus) => void) | undefined;
  const remove = jest.fn();
  const player = {
    play: jest.fn(),
    addListener: jest.fn((_event: string, callback: (status: AudioStatus) => void) => {
      listener = callback;
      return { remove };
    }),
  };
  return {
    player: player as unknown as AudioPlayer,
    remove,
    update: (status: Partial<AudioStatus>) => listener?.(status as AudioStatus),
  };
}

test('native playback does not succeed during buffering and does succeed once audio starts', async () => {
  const { player, update, remove } = nativePlayer();
  const result = startNativePlayback(player, new AbortController().signal);
  update({ playing: true, isLoaded: false, isBuffering: true });
  expect(remove).not.toHaveBeenCalled();
  update({ playing: true, isLoaded: true, isBuffering: false });
  await expect(result).resolves.toBe(true);
  expect(remove).toHaveBeenCalledTimes(1);
});

test('native error and cancellation both release the startup listener', async () => {
  const failing = nativePlayer();
  const result = startNativePlayback(failing.player, new AbortController().signal);
  failing.update({ playbackState: 'failed' });
  await expect(result).resolves.toBe(false);
  expect(failing.remove).toHaveBeenCalledTimes(1);

  const waiting = nativePlayer();
  const controller = new AbortController();
  const cancelled = startNativePlayback(waiting.player, controller.signal);
  controller.abort();
  await expect(cancelled).resolves.toBe(false);
  expect(waiting.remove).toHaveBeenCalledTimes(1);
});

test('a stalled web speech worker times out and the next tap can restart it', async () => {
  const savedWorker = global.Worker;
  const first = { postMessage: jest.fn(), terminate: jest.fn(), onmessage: undefined };
  const second = { postMessage: jest.fn(), terminate: jest.fn(), onmessage: undefined as ((event: { data: unknown }) => void) | undefined };
  const workerFactory = jest.fn().mockReturnValueOnce(first).mockReturnValueOnce(second);
  global.Worker = workerFactory as unknown as typeof Worker;
  jest.useFakeTimers();
  try {
    const stalled = synthesizeLocalWebSpeech('ગુજરાતી', 'gu', 'female', 1);
    const timedOut = expect(stalled).rejects.toThrow('timed out');
    jest.advanceTimersByTime(20000);
    await timedOut;
    expect(first.terminate).toHaveBeenCalledTimes(1);

    const retry = synthesizeLocalWebSpeech('ગુજરાતી', 'gu', 'female', 1);
    const id = second.postMessage.mock.calls[0][0].id;
    second.onmessage?.({ data: { id, wav: new ArrayBuffer(4) } });
    await expect(retry).resolves.toBeInstanceOf(Blob);
    expect(workerFactory).toHaveBeenCalledTimes(2);
  } finally {
    global.Worker = savedWorker;
    jest.useRealTimers();
  }
});
