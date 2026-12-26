// Dialoge auf dem Handy: nach unten wischen schließt sie, und die Zurück-Geste schließt zuerst den Dialog statt die Seite zu wechseln.

const phone = () => matchMedia("(max-width:900px)").matches;

/* ---------- nach unten wischen ---------- */
const DIST = 110, FLICK = .55;                                            // px bzw. px/ms
/** darf an dieser Stelle gezogen werden? nicht auf Reglern, Eingabefeldern, Ziehgriffen und nicht, solange darin noch nach oben gescrollt werden kann */
function draggable(e, overlay) {
  for (const el of e.composedPath()) {
    if (el === overlay) break;
    if (!(el instanceof Element)) continue;
    if (el.matches("input,textarea,select,video") || el.scrollTop > 0 || getComputedStyle(el).touchAction === "none") return false;
  }
  return true;
}
export function swipeClose(p) {
  const box = e => e.currentTarget.firstElementChild;
  const release = (e, close) => {
    const d = p._pull; p._pull = null; if (!d?.on) return;
    if (close) { p.popup = null; return; }
    d.el.style.transition = "transform .22s cubic-bezier(.2,.8,.2,1)"; d.el.style.transform = "";
    setTimeout(() => { d.el.style.transition = ""; }, 240);
  };
  return {
    start: { passive: true, handleEvent: e => { p._pull = phone() && p.popup?.type !== "wizard" && e.touches.length === 1 && e.target !== e.currentTarget && draggable(e, e.currentTarget)
      ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), el: box(e), on: false } : null; } },
    move: { passive: false, handleEvent: e => {
      const d = p._pull; if (!d) return;
      const dx = e.touches[0].clientX - d.x, dy = e.touches[0].clientY - d.y;
      if (!d.on) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        if (dy <= 0 || Math.abs(dx) > dy) { p._pull = null; return; }      // nach oben oder seitlich: normales Scrollen
        d.on = true; d.el.style.animation = "none"; d.el.style.transition = "none";
      }
      if (e.cancelable) e.preventDefault();
      d.dy = Math.max(0, dy); d.el.style.transform = `translateY(${d.dy}px)`;
    } },
    end: { passive: true, handleEvent: e => { const d = p._pull; release(e, !!d?.on && (d.dy > DIST || (d.dy > 40 && d.dy / (Date.now() - d.t) > FLICK))); } },
    cancel: { passive: true, handleEvent: e => release(e, false) },
  };
}

/* ---------- Zurück-Geste ----------
   Beim Öffnen einer Ebene (Dialog, Raumauswahl, Suche) kommt ein zusätzlicher Verlaufseintrag für dieselbe Adresse dazu. „Zurück“ verlässt nur diesen
   Eintrag und schließt die Ebene. Wird sie anders geschlossen, bleibt der Eintrag für die nächste liegen und wird beim Zurückgehen übersprungen;
   history.back() beim Schließen würde mit einem gleichzeitigen Seitenwechsel oder einem Dialog von Home Assistant kollidieren. */
const here = () => location.pathname + location.search + location.hash;
const marked = () => !!history.state?.hacasaLayer;
export function trackLayer(p) {
  const open = (!!p.popup && p.popup.type !== "wizard") || !!p.drawer || !!p.searchOpen;
  if (open && !p._layer && phone() && !marked()) history.pushState({ ...(history.state || {}), hacasaLayer: true }, "");
  p._layer = open; p._marked = marked(); p._here = here();
}
export function onBack(p) {
  const was = p._marked, same = p._here === here(); p._marked = marked(); p._here = here();
  if (!was || p._marked || !same) return;
  if (p._layer) { p.popup = null; p.drawer = false; p.searchOpen = false; p.search = ""; }
  else history.back();
}
