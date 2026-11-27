let audio: AudioContext | undefined;

export function cue(enabled: boolean, kind: 'move' | 'success' | 'wrong' | 'finish') {
  if (!enabled) return;
  try {
    audio ??= new AudioContext();
    const context = audio;
    if (context.state === 'suspended') void context.resume().catch(() => {});
    const notes = { move: [523.25], wrong: [311.13, 261.63], success: [659.25, 783.99], finish: [523.25, 659.25, 783.99, 1046.50] }[kind];
    notes.forEach((frequency, i) => {
      const at = context.currentTime + i * .095;
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(.001, at);
      gain.gain.exponentialRampToValueAtTime(.065, at + .02);
      gain.gain.exponentialRampToValueAtTime(.001, at + .24);
      tone.connect(gain).connect(context.destination);
      tone.start(at);
      tone.stop(at + .25);
    });
  } catch {
    // The game also gives visual and text feedback.
  }
}
