/** Reports play and score to the Retro World site when the game runs inside it. */
const ID = 'neon-runner.html';
const TITLE = 'NEON//RUNNER';
let best = 0;
let lastSent = 0;
function send(type: string, extra: Record<string, unknown> = {}) {
  try {
    if (window.parent !== window) window.parent.postMessage({ source: 'retro-world-game', type, gameId: ID, title: TITLE, ...extra }, '*');
  } catch { /* not embedded */ }
}
export const rwBridge = {
  start() { send('start'); },
  score(s: number) {
    if (s <= best) return;
    best = s;
    const now = performance.now();
    if (now - lastSent < 1500) return;
    lastSent = now;
    send('progress', { metric: 'score', value: best, higherBetter: true });
  },
  finish(s: number, won: boolean) {
    best = Math.max(best, s);
    send('progress', { metric: 'score', value: best, higherBetter: true });
    send('finish', { score: s, won });
    if (won) send('achievement', { achievement: 'neon_district_clear' });
  },
};
