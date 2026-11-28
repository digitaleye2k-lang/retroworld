// RETRO WORLD profile bridge: tells the arcade site when a mission starts / ends and which milestones were hit,
// so the site can award trophies. Does nothing when the game runs on its own (itch.io, direct link).
const GID = 'stick-ops.html', TITLE = 'STICK OPS: BLACKOUT';
export const RW = {
  send(type, extra) {
    try { if (window.parent && window.parent !== window) window.parent.postMessage(Object.assign({ source: 'retro-world-game', type, gameId: GID, title: TITLE }, extra || {}), '*'); } catch (e) { /* standalone */ }
  },
  ach(key) { if (key) this.send('achievement', { achievement: key }); },
};
