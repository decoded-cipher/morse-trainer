let shared: AudioContext | undefined;

/** One AudioContext for the whole app, resumed if the browser paused it. */
export async function audioContext(): Promise<AudioContext> {
  shared ??= new AudioContext();
  if (shared.state === 'suspended') await shared.resume();
  return shared;
}
