// Temperatursensor-Kachel im einheitlichen warmen Stil: Wert, Tendenz und ein kleiner Verlauf der letzten 24 Stunden.
import { html, nothing, css, svg } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { num, unavailable } from "./util.js";
import { pressDir, pressFor, label } from "./cards.js";
import { loadGraph, fmtVal } from "./graph.js";

const HOURS = 24, W = 300, H = 40;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const GENERIC = /^(temperatur|temperature|raumtemperatur|temp)$/i;

/** glatte Linie mit weichem Verlauf darunter, in Taupe; die Fläche wird gestreckt, die Linie behält ihre Breite */
function spark(pts, id) {
  if (!pts || pts.length < 2) return svg`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${H - 4}" y2="${H - 4}" stroke="rgba(255,255,255,.12)" stroke-width="1.5" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/></svg>`;
  const lo = Math.min(...pts), hi = Math.max(...pts), span = Math.max(hi - lo, 1), mid = (hi + lo) / 2, pad = 4;
  // mindestens 1 Grad Spanne, damit ein ruhiger Raum nicht wie ein Gebirge aussieht
  const y = v => H - pad - ((v - (mid - span / 2)) / span) * (H - 2 * pad);
  const xy = pts.map((v, i) => [i / (pts.length - 1) * W, y(v)]);
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 1; i < xy.length; i++) { const [x0, y0] = xy[i - 1], [x1, y1] = xy[i], cx = ((x0 + x1) / 2).toFixed(1); d += ` C${cx},${y0.toFixed(1)} ${cx},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; }
  const gid = "tt" + id.replace(/\W/g, "");
  return svg`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id=${gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c4ac88" stop-opacity=".28"/><stop offset="1" stop-color="#c4ac88" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${W},${H} L0,${H} Z" fill="url(#${gid})"/><path d=${d} fill="none" stroke="#c4ac88" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

/** Kachel eines Temperatursensors: groß der Wert, rechts die Änderung über 24 Stunden, darunter der Verlauf,
    unten Raum und Sensorname (bzw. Luftfeuchte vom selben Gerät). Tippen öffnet die Details. */
export function tempTile(p, e, room, hum = null) {
  const s = p.hass.states[e.id] || e.state, un = unavailable(s), v = num(s?.state), unit = s?.attributes?.unit_of_measurement || "°C";
  const key = "tt-" + e.id + ":" + HOURS, h = p.graphHist?.[key];
  if (s && !un && (!h || Date.now() - h.at > 5 * 60000)) loadGraph(p, { id: "tt-" + e.id, entity: e.id, hours: HOURS });
  const pts = h?.pts || [], d = pts.length > 1 && v != null ? v - pts[0] : null;
  const trend = d == null ? null : Math.abs(d) < .3 ? "gleich" : d > 0 ? "up" : "down";
  const pre = room ? new RegExp("^" + esc(room.name) + "\\s*[-–:·]?\\s*", "i") : /^$/;
  const raw = label(p, e), rest = raw.replace(pre, "").trim();
  const what = !rest || GENERIC.test(rest) ? "Temperatur" : rest;
  const range = h?.min != null && h.max - h.min >= .1 ? `${fmtVal(h.min, unit)} – ${fmtVal(h.max, unit)}` : "";
  // unten: Raum, darunter der Sensorname, Luftfeuchte vom selben Gerät, sonst die Spanne der letzten 24 Stunden
  const sub = [what, hum != null ? `${fmtVal(hum, "%")}` : range].filter(Boolean).join(" · ");
  const nm = room?.name || raw;
  return html`<div class=${classMap({ nt: true, un })} ${pressDir(p, pressFor(p, e.id, null, () => p.openPopup({ type: "value", e })))}>
    <div class="tv"><span class="v">${un ? "–" : fmtVal(v, unit)}</span>
      ${trend ? html`<span class=${"tr " + trend} title="Änderung in 24 Stunden">${trend === "gleich" ? "±0°" : `${d > 0 ? "+" : "−"}${fmtVal(Math.abs(d), unit)}`}</span>` : nothing}</div>
    <div class="sp">${spark(pts, e.id)}</div>
    <div class="ft"><b>${nm}</b><span>${un ? "Nicht erreichbar" : sub}</span></div>
  </div>`;
}

export const tempTileStyles = css`
    .nt{position:relative;height:132px;border-radius:22px;background:var(--nc,rgba(31,27,24,.86));border:1px solid var(--nl,rgba(255,255,255,.07));padding:13px 14px 12px;display:flex;flex-direction:column;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;box-sizing:border-box}
    .nt.un{opacity:.5}
    .nt .tv{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .nt .v{font-size:24px;font-weight:600;letter-spacing:-.6px;line-height:1;font-variant-numeric:tabular-nums}
    .nt .tr{font-size:11px;font-weight:600;padding:3px 7px;border-radius:999px;background:rgba(255,255,255,.06);color:var(--t2,#a89e93);white-space:nowrap}
    .nt .tr.up{background:rgba(214,140,92,.16);color:#e0a57a}
    .nt .tr.down{background:rgba(130,165,190,.15);color:#9dbbd1}
    .nt .sp{position:relative;flex:1;min-height:24px;margin:8px 0 8px}
    .nt .sp svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
    .nt .ft{display:flex;flex-direction:column;min-width:0}
    .nt .ft b{font-size:14px;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .nt .ft span{font-size:11.5px;color:var(--t3,#7a7168);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .cgrid .nt{height:132px}
    @media (min-width:901px){ .cgrid .nt{height:150px} .nt .v{font-size:28px} }
`;
