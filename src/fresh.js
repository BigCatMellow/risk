// GitHub Pages lets phones reuse files for 10 minutes, so a new release can stay
// hidden or load half old, half new. On start, check every file with the server
// and reload once if any has changed. Offline or unsupported: play what we have.
const KEY = 'risk.files';

export async function refreshIfStale() {
  let busy = false;
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => (busy = true), { once: true, capture: true });
  try {
    const own = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((url) => url.startsWith(location.origin) && /\.(js|css)$/.test(url));
    if (!own.length) return; // the one-file build has nothing to check
    const page = location.href.split('#')[0];
    const files = [...new Set([page, ...own])].sort();
    const tags = await Promise.all(
      files.map(async (url) => {
        // no-cache asks the server first, and updates the stored copy if it differs
        const r = await fetch(url, { cache: 'no-cache' });
        await r.arrayBuffer();
        return r.ok ? r.headers.get('etag') ?? r.headers.get('last-modified') : null;
      }),
    );
    if (tags.includes(null)) return;
    if (busy) return; // already playing: never reload mid-tap, try again next time
    const now = JSON.stringify(tags);
    const before = localStorage.getItem(KEY);
    localStorage.setItem(KEY, now);
    if (before !== now && localStorage.getItem(KEY) === now) location.reload();
  } catch {
    /* offline or blocked */
  }
}
