// Thornwick Sigil — synthesized WebAudio effects, no audio files.
let ctx = null;
export function sfx(kind, muted) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const notes = {
      select: [660, 0.06, 'sine'], move: [392, 0.08, 'triangle'], strike: [180, 0.14, 'sawtooth'],
      hit: [120, 0.18, 'square'], heal: [523, 0.16, 'sine'], nova: [90, 0.35, 'sawtooth'],
      turn: [440, 0.12, 'triangle'], enemy: [233, 0.2, 'triangle'], win: [784, 0.3, 'sine'],
      lose: [147, 0.4, 'sine'], deny: [160, 0.09, 'square'],
    }[kind] || [440, 0.08, 'sine'];
    const [freq, dur, type] = notes;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (kind === 'heal' || kind === 'win') o.frequency.exponentialRampToValueAtTime(freq * 1.5, ctx.currentTime + dur);
    if (kind === 'nova' || kind === 'strike') o.frequency.exponentialRampToValueAtTime(freq * 0.5, ctx.currentTime + dur);
    g.gain.setValueAtTime(0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  } catch { /* audio is optional */ }
}
