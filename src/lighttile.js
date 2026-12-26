// Lampen-Kachel im einheitlichen warmen Stil (ersetzt lightCard, solange home.nova nicht aus ist).
import { html, nothing, css } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { icon, isOn, unavailable } from "./util.js";
import { pressDir, toggleOrPopup, lightIcon, cardCfg, label, icoFor } from "./cards.js";

const ni = (n, cls = "") => html`<i class=${"ni " + cls} style=${`--m:url("${icon(n)}")`}></i>`;

/** Lampen-Kachel im neuen Stil: Symbol im Kreis mit Lichtschein in der Lampenfarbe, Name ohne Raum-Präfix,
    Zustand und unten ein schmaler Helligkeitsbalken zum Ziehen. Tippen schaltet, Halten öffnet die Einstellungen. */
export function lightTile(p, e) {
  const r = p.rooms?.find(x => x.ents.lights.some(l => l.id === e.id));
  const s = p.hass.states[e.id]; if (!s) return nothing;
  const on = isOn(s), un = unavailable(s), dim = (s.attributes.supported_color_modes || []).some(m => m !== "onoff");
  const pct = on ? Math.round((s.attributes.brightness ?? 255) / 2.55) : 0;
  const rgb = on && !cardCfg(p, e.id).noColor && Array.isArray(s.attributes.rgb_color) ? s.attributes.rgb_color : null;
  const glow = rgb ? `rgb(${rgb.join(",")})` : "#e9c48f";
  const pre = !r ? /^$/ : new RegExp("^" + r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[-–:·]\\s*", "i");
  const nm = label(p, e).replace(pre, "") || label(p, e);
  const st = un ? "Nicht erreichbar" : !on ? "Aus" : dim ? `An · ${pct} %` : "An";
  const drag = ev => {
    if (!dim || un) return;
    ev.stopPropagation(); ev.preventDefault();
    const bar = ev.currentTarget, card = bar.closest(".nl"), rc = bar.getBoundingClientRect();
    const val = x => Math.max(1, Math.min(100, Math.round((x - rc.left) / rc.width * 100)));
    let v = val(ev.clientX), last = 0;
    const show = () => { card.style.setProperty("--b", v); card.querySelector(".st").textContent = `An · ${v} %`; };
    const send = () => p.call("light", "turn_on", { entity_id: e.id, brightness_pct: v });
    const move = m => { v = val(m.clientX); show(); if (Date.now() - last > 300) { last = Date.now(); send(); } };
    const up = () => { send(); card.__skipClick = Date.now(); removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
    show(); addEventListener("pointermove", move); addEventListener("pointerup", up);
  };
  const custom = cardCfg(p, e.id).icon;
  return html`<div class=${classMap({ nl: true, on, un })} style=${`--g:${glow};--b:${pct}`}
      ${pressDir(p, toggleOrPopup(p, e.id, () => p.call("light", "toggle", { entity_id: e.id }), () => p.openPopup({ type: "light", e })))}>
    <span class="li">${custom ? icoFor(p, e.id, "mdi:lightbulb-outline", "lamp") : ni(lightIcon(s))}</span>
    <b>${nm}</b><span class="st" .textContent=${st}></span>
    ${dim && !un ? html`<span class="bb" @pointerdown=${drag}><i></i></span>` : nothing}
  </div>`;
}

export const lightTileStyles = css`
    .nl{position:relative;height:118px;border-radius:22px;background:var(--nc);border:1px solid var(--nl);padding:13px 14px 0;display:flex;flex-direction:column;overflow:hidden;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;transition:background .25s,border-color .25s}
    .nl.on{background:radial-gradient(120% 90% at 0% 0%,color-mix(in srgb,var(--g) 22%,transparent),transparent 62%),var(--nc2);border-color:rgba(196,172,136,.3)}
    .nl.un{opacity:.5}
    .nl .li{width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.05);color:var(--t3);display:grid;place-items:center;flex:none;transition:background .25s,color .25s,box-shadow .25s}
    .nl .li .ni,.nl .li ha-icon,.nl .li img{width:18px;height:18px;--mdc-icon-size:18px}
    .nl.on .li{background:color-mix(in srgb,var(--g) 78%,#f3ede6);color:#1b1612;box-shadow:0 0 22px color-mix(in srgb,var(--g) 55%,transparent)}
    .nl b{margin-top:auto;font-size:14px;font-weight:600;line-height:1.2;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
    .nl .st{font-size:11.5px;color:var(--t3);margin:2px 0 19px}
    .nl.on .st{color:var(--tan2)}
    .nl .bb{position:absolute;left:0;right:0;bottom:0;height:22px;display:flex;align-items:flex-end;touch-action:none;cursor:ew-resize}
    .nl .bb::before{content:"";position:absolute;left:14px;right:14px;bottom:8px;height:3px;border-radius:2px;background:rgba(255,255,255,.07)}
    .nl .bb i{position:absolute;left:14px;bottom:8px;height:3px;border-radius:2px;width:calc((100% - 28px) * var(--b) / 100);background:linear-gradient(90deg,var(--tan),var(--tan2))}
    .strip .nl{flex:none;width:var(--card-w);height:var(--card-h)}
    .cgrid .nl{height:118px}
    .nl b{font-size:15px}
    @media (max-width:900px){ .strip .nl{width:auto;height:var(--card-h)} .nl b{font-size:14px} .nr-lights .nl,.cgrid .nl{height:118px} }
`;
