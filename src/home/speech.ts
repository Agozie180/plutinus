export type SpeechCue = { shape: string; strength: number };
export type Speech = ReturnType<typeof readLine>;

// The dialogue UI is text-only. Group common English letter sounds and give
// punctuation a pause so the mouth can close between phrases.
export function readLine(text: string) {
  const steps = text.toLowerCase().match(/th|sh|ch|ng|oo|ee|[a-z]|[,.!?;—]|\s+/g) ?? [];
  let duration = 0;
  const cues = steps.map(token => {
    const shape = /^\s|^[,.!?;—]$/.test(token) ? ''
      : /^[bmp]$/.test(token) ? 'pp'
      : /^[fv]$/.test(token) ? 'ff'
      : token === 'th' ? 'th'
      : /^(sh|ch|[jx])$/.test(token) ? 'ch'
      : /^[tdln]$/.test(token) ? 'dd'
      : /^(ng|[kgcq])$/.test(token) ? 'kk'
      : /^[sz]$/.test(token) ? 'ss'
      : /^r$/.test(token) ? 'rr'
      : /^(ee|[iy])$/.test(token) ? 'ih'
      : /^(oo|[uw])$/.test(token) ? 'ou'
      : token === 'o' ? 'oh'
      : token === 'e' ? 'e' : 'aa';
    const length = /^[,.!?;—]$/.test(token) ? .22 : /^\s/.test(token) ? .037 : .083;
    const from = duration;
    duration += length;
    return { shape, from, to: duration, length };
  });
  return {
    duration,
    at(elapsed: number): SpeechCue | undefined {
      const cue = cues.find(({ to }) => elapsed < to);
      if (!cue?.shape || elapsed < 0) return;
      const progress = (elapsed - cue.from) / cue.length;
      return { shape: cue.shape, strength: Math.sin(progress * Math.PI) * .78 };
    },
  };
}
