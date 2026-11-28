// Loads a new HACS install without a ?v= bump in configuration.yaml. Home Assistant serves /hacsfiles without a
// Cache-Control header, so browsers and the companion app keep the old bundle for a long time. On start, when the
// panel comes back into view and once an hour, this asks the server (revalidating, so usually a cheap 304) for the
// first line of its own file, which carries the build hash. If that differs, the new file is fetched into the HTTP
// cache and the page reloads once.
const BUILD = __BUILD__;
const KEY = "hcn-upd-reload";

async function remoteBuild(url) {
  const r = await fetch(url, { cache: "no-cache", credentials: "same-origin" });
  if (!r.ok || !r.body) return null;
  const rd = r.body.getReader(), dec = new TextDecoder();
  let s = "";
  while (s.length < 400) { const { value, done } = await rd.read(); if (done) break; s += dec.decode(value, { stream: true }); }
  rd.cancel().catch(() => {});
  return s.match(/build ([0-9a-f]{12})/)?.[1] || null;
}

export function watchUpdates(url) {
  if (/^HCNBUILD/.test(BUILD) || !url || !/^https?:/.test(url)) return;
  const seen = (window.__hcnUpd ||= new Set());
  if (seen.has(url)) return;
  seen.add(url);
  let last = 0, busy = false, touched = 0;
  addEventListener("pointerdown", () => { touched = Date.now(); }, { passive: true, capture: true });
  const check = async (why) => {
    if (busy || document.visibilityState !== "visible" || Date.now() - last < 60e3) return;
    busy = true; last = Date.now();
    try {
      const remote = await remoteBuild(url);
      if (!remote || remote === BUILD) return;
      let tried = null; try { tried = sessionStorage.getItem(KEY); } catch {}
      if (tried === remote) return;                                     // already reloaded for this build once: never loop
      if (why === "timer" && Date.now() - touched < 120e3) { last = 0; return; }   // someone is using it: try again later
      await (await fetch(url, { cache: "reload", credentials: "same-origin" })).arrayBuffer();   // fill the HTTP cache with the new file
      try { sessionStorage.setItem(KEY, remote); } catch {}
      location.reload();
    } catch { /* offline or blocked: keep running the current build */ }
    finally { busy = false; }
  };
  setTimeout(() => check("start"), 4000);
  document.addEventListener("visibilitychange", () => check("visible"));
  setInterval(() => check("timer"), 3600e3);
}
