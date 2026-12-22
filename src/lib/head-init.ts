// src/lib/head-init.ts — the inline <head> script every page runs before its first paint: it marks JavaScript (html.js)
// and resolves the motion preference (the site's own switch, else the device's) into html[data-motion]. No page has a
// start-up intro. The string is self-contained: no imports, and the storage key is the literal 'sb:motion'
// (tests/react/head-init.test.ts checks it equals STORAGE_KEYS.motion).
export const HEAD_INIT_SCRIPT = `(function () {
  var d = document.documentElement;
  d.classList.add('js');
  var off = false;
  try { off = window.localStorage.getItem('sb:motion') === 'off'; } catch (e) { off = false; }
  var os = false;
  try { os = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { os = false; }
  d.setAttribute('data-motion', off || os ? 'reduce' : 'full');
})();`;
