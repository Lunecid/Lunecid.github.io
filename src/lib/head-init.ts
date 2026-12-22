// src/lib/head-init.ts — the inline <head> script every page runs before its first paint: it marks JavaScript (html.js)
// and resolves the motion preference (the site's own switch, else the device's) into html[data-motion]. A page that comes
// back from the back/forward cache is not loaded again, so it resolves the preference anew: the visitor may have used the
// switch on the page between. No page has a start-up intro. The string is self-contained: no imports, and the storage key
// and the event's name are literals (tests/react/head-init.test.ts checks they equal STORAGE_KEYS.motion and MOTION_EVENT).
export const HEAD_INIT_SCRIPT = `(function () {
  var d = document.documentElement;
  d.classList.add('js');
  function motion() {
    var off = false;
    try { off = window.localStorage.getItem('sb:motion') === 'off'; } catch (e) { off = false; }
    var os = false;
    try { os = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { os = false; }
    d.setAttribute('data-motion', off || os ? 'reduce' : 'full');
  }
  motion();
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    motion();
    window.dispatchEvent(new Event('sb:motion-change'));
  });
})();`;
