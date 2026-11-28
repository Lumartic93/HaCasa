// Raumseite im warmen, dunklen Stil (Handy): Raumbild oben, Name mit Status-Chips, ein Regler für alle Lampen,
// Reiter nach Kategorie (Licht, Beschattung, Klima, Medien, Weitere) und im Reiter Licht drei Lichtstimmungen
// plus die eigenen Lichtszenen des Raums. Nur auf Handys mit der neuen Startseite (Host-Attribut nv, panel.js).
import { html, nothing, css } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { t, locale } from "./i18n.js";
import { icon, isOn, domain, unavailable } from "./util.js";
import { roomPresets, applyPreset, presetMatches } from "./features.js";
import { pressDir, toggleOrPopup, lightIcon, cardCfg, label, icoFor } from "./cards.js";

const ni = (n, cls = "") => html`<i class=${"ni " + cls} style=${`--m:url("${icon(n)}")`}></i>`;

const TABS = [
  { key: "licht", label: "Licht", icon: "bulb", test: k => /^(light|scene)\./.test(k) || k === "scenes" },
  { key: "beschattung", label: "Beschattung", icon: "blinds", test: k => k.startsWith("cover.") },
  { key: "klima", label: "Klima", icon: "thermometer", test: k => /^(climate|fan|humidifier)\./.test(k) || k === "air" },
  { key: "medien", label: "Medien", icon: "tv", test: k => k.startsWith("media_player.") },
];
const MOODS = [
  { key: "warm", label: "Warm", sub: "Gemütlich", k: 2700, glow: "rgba(255,190,110,.5)" },
  { key: "natur", label: "Natürlich", sub: "Ausgewogen", k: 4000, glow: "rgba(255,235,200,.38)" },
  { key: "hell", label: "Hellweiß", sub: "Konzentriert", k: 5500, glow: "rgba(225,240,255,.42)" },
];
const CT_MODES = ["color_temp", "hs", "xy", "rgb", "rgbw", "rgbww"];

const lightsOf = (p, r) => r.ents.lights.map(e => p.hass.states[e.id]).filter(s => s && !unavailable(s));
const dimmable = s => (s.attributes.supported_color_modes || []).some(m => m !== "onoff");
const ctCapable = s => (s.attributes.supported_color_modes || []).some(m => CT_MODES.includes(m));

/** Helligkeit aller eingeschalteten Lampen im Raum (Mittel), 0 wenn alle aus */
function roomLevel(p, r) {
  const on = lightsOf(p, r).filter(isOn);
  if (!on.length) return 0;
  const v = on.map(s => s.attributes.brightness != null ? s.attributes.brightness / 2.55 : 100);
  return Math.round(v.reduce((a, b) => a + b, 0) / v.length);
}
function setLevel(p, r, pct) {
  const ls = lightsOf(p, r), on = ls.filter(isOn), target = (on.length ? on : ls);
  if (!target.length) return;
  if (pct <= 0) { p.call("light", "turn_off", { entity_id: ls.map(s => s.entity_id) }); return; }
  const dim = target.filter(dimmable).map(s => s.entity_id), plain = target.filter(s => !dimmable(s)).map(s => s.entity_id);
  if (dim.length) p.call("light", "turn_on", { entity_id: dim, brightness_pct: pct });
  if (plain.length) p.call("light", "turn_on", { entity_id: plain });
}
function togglePower(p, r) {
  const ls = lightsOf(p, r); if (!ls.length) return;
  const anyOn = ls.some(isOn);
  p.call("light", anyOn ? "turn_off" : "turn_on", { entity_id: ls.map(s => s.entity_id) });
}
/** Lichtstimmung: alle an (oder bisher eingeschalteten) Lampen auf die Farbtemperatur, Helligkeit bleibt */
function applyMood(p, r, m) {
  const ls = lightsOf(p, r), on = ls.filter(isOn), target = on.length ? on : ls;
  const ct = target.filter(ctCapable).map(s => s.entity_id), rest = target.filter(s => !ctCapable(s)).map(s => s.entity_id);
  const bri = on.length ? {} : { brightness_pct: m.key === "warm" ? 60 : m.key === "natur" ? 80 : 100 };
  if (ct.length) p.call("light", "turn_on", { entity_id: ct, color_temp_kelvin: m.k, ...bri });
  if (rest.length) p.call("light", "turn_on", { entity_id: rest, ...bri });
}
function moodActive(p, r, m) {
  const on = lightsOf(p, r).filter(isOn).filter(ctCapable);
  return on.length > 0 && on.every(s => s.attributes.color_mode === "color_temp" && Math.abs((s.attributes.color_temp_kelvin || 0) - m.k) <= 350);
}

/** Lampen-Kachel im neuen Stil: Symbol im Kreis mit Lichtschein in der Lampenfarbe, Name ohne Raum-Präfix,
    Zustand und unten ein schmaler Helligkeitsbalken zum Ziehen. Tippen schaltet, Halten öffnet die Einstellungen. */
function lightTile(p, r, e) {
  const s = p.hass.states[e.id]; if (!s) return nothing;
  const on = isOn(s), un = unavailable(s), dim = (s.attributes.supported_color_modes || []).some(m => m !== "onoff");
  const pct = on ? Math.round((s.attributes.brightness ?? 255) / 2.55) : 0;
  const rgb = on && !cardCfg(p, e.id).noColor && Array.isArray(s.attributes.rgb_color) ? s.attributes.rgb_color : null;
  const glow = rgb ? `rgb(${rgb.join(",")})` : "#e9c48f";
  const pre = new RegExp("^" + r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[-–:·]\\s*", "i");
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
    <b>${nm}</b><span class="st">${st}</span>
    ${dim && !un ? html`<span class="bb" @pointerdown=${drag}><i></i></span>` : nothing}
  </div>`;
}

function chips(p, r) {
  const e = r.ents, out = [], f = v => v.toLocaleString(locale(), { maximumFractionDigits: 1 });
  if (r.temp != null) out.push([ni("thermometer"), f(r.temp) + "°"]);
  if (r.hum != null) out.push([ni("water"), Math.round(r.hum) + " %"]);
  if (e.lights.length) out.push([ni("bulb"), r.lightsOn ? `${r.lightsOn} an` : "Aus"]);
  const cov = e.covers.map(c => p.hass.states[c.id]).filter(s => s && !unavailable(s));
  if (cov.length) { const open = cov.filter(s => s.state === "open" || s.state === "opening").length; out.push([ni("blinds"), open === 0 ? "Zu" : open === cov.length ? "Offen" : `${open} offen`]); }
  const doors = [...e.doors, ...e.windows].filter(x => isOn(x.state)).length;
  if (doors) out.push([ni("door"), `${doors} offen`]);
  return out.length ? html`<div class="nr-chips">${out.map(([i, v]) => html`<span>${i}${v}</span>`)}</div>` : nothing;
}

function master(p, r) {
  const ls = lightsOf(p, r); if (!ls.length) return nothing;
  const lvl = roomLevel(p, r), on = lvl > 0;
  return html`<div class="nr-master">
    <button class=${classMap({ pw: true, on })} title=${on ? "Alle aus" : "Alle an"} @click=${() => togglePower(p, r)}>${ni(on ? "power_on" : "power_off")}</button>
    <span class="lo">${ni("sun")}</span>
    <input type="range" min="0" max="100" step="1" .value=${String(lvl)} style=${`--v:${lvl}%`}
      @input=${ev => { ev.target.style.setProperty("--v", ev.target.value + "%"); ev.target.parentElement.querySelector(".pc").textContent = ev.target.value + " %"; }}
      @change=${ev => setLevel(p, r, +ev.target.value)}>
    <span class="hi">${ni("sun")}</span>
    <span class="pc">${lvl} %</span>
  </div>`;
}

function moods(p, r) {
  if (!lightsOf(p, r).length && !r.ents.scenes.length) return nothing;
  const own = p.config.noPresets ? [] : roomPresets(p, r);
  return html`<div class="nr-moods">
    ${MOODS.map(m => { const a = moodActive(p, r, m); return html`<button class=${classMap({ mood: true, a })} style=${`--glow:${m.glow}`} @click=${() => applyMood(p, r, m)}>
      ${a ? html`<span class="ck">${ni("check")}</span>` : nothing}<span class="lp"><i></i></span><b>${m.label}</b><small>${m.sub}</small></button>`; })}
    ${own.map(pr => { const a = presetMatches(p, pr); return html`<button class=${classMap({ mood: true, own: true, a })} @click=${() => applyPreset(p, pr)}>
      ${a ? html`<span class="ck">${ni("check")}</span>` : nothing}<span class="oi">${pr.icon ? html`<ha-icon icon=${pr.icon}></ha-icon>` : ni("sparkles")}</span><b>${pr.name}</b><small>Eigene Szene</small></button>`; })}
    ${p.visible(r.ents.scenes).filter(x => p.hass.states[x.id]).map(x => html`<button class="mood own" @click=${() => p.call("scene", "turn_on", { entity_id: x.id })}>
      <span class="oi">${ni("sparkles")}</span><b>${label(p, x).replace(new RegExp("^" + r.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[-–:·]\\s*", "i"), "")}</b><small>Szene</small></button>`)}
    ${p.config.noPresets ? nothing : html`<button class="mood add" title="Aktuelle Einstellung speichern" @click=${() => p.openPopup({ type: "presets", roomId: r.id, form: true })}><span class="oi">+</span><b>Speichern</b><small>als Szene</small></button>`}
  </div>`;
}

function lightGrid(p, r, cards) {
  const ents = new Map(r.ents.all.map(e => [e.id, e]));
  const lights = cards.filter(c => c.key.startsWith("light.") && ents.has(c.key)), other = cards.filter(c => !c.key.startsWith("light.") && c.key !== "scenes" && !c.key.startsWith("scene."));
  return html`${lights.length ? html`<div class="nr-lights">${lights.map(c => lightTile(p, r, ents.get(c.key)))}</div>` : nothing}
    ${other.length ? html`<div class="strip nh-strip nr-strip">${other.map(c => c.tpl)}</div>` : nothing}`;
}

export function renderNovaRoom(p, r, all, normal) {
  const tabs = TABS.map(tb => ({ ...tb, cards: all.filter(c => tb.test(c.key)) })).filter(tb => tb.cards.length);
  const used = new Set(tabs.flatMap(tb => tb.cards.map(c => c.key)));
  const rest = normal.filter(c => !used.has(c.key) && c.key !== "presets");
  if (rest.length) tabs.push({ key: "mehr", label: "Weitere", icon: "shapes", cards: rest });
  const want = (p._nrTab || {})[r.id], cur = tabs.find(tb => tb.key === want) || tabs[0];
  const pick = k => { p._nrTab = { ...(p._nrTab || {}), [r.id]: k }; p.requestUpdate(); };
  const photo = p.bgOk(p.bgUrl(r));
  return html`<div class="scroll nova nroom">
    <div class="nr-top">
      <button class="nr-rb" title="Zurück" @click=${() => p.go(null)}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="nr-rb" title="Raum bearbeiten" @click=${() => p.startEdit(r.id)}><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg></button>
    </div>
    ${photo ? nothing : html`<div class="nr-lamp"><i></i></div>`}
    <div class="nr-title"><h1>${r.name}</h1>${chips(p, r)}</div>
    ${master(p, r)}
    ${tabs.length > 1 ? html`<div class="nr-tabs">${tabs.map(tb => html`<button class=${classMap({ a: tb === cur })} @click=${() => pick(tb.key)}>${ni(tb.icon)}${tb.label}</button>`)}</div>` : nothing}
    ${cur?.key === "licht" ? moods(p, r) : nothing}
    ${cur?.key === "licht" ? lightGrid(p, r, cur.cards) : cur ? html`<div class="strip nh-strip nr-strip">${cur.cards.map(c => c.tpl)}</div>` : html`<div class="nr-empty">${t("Geen apparaten in deze ruimte.")}</div>`}
    <div class="nh-end"></div>
  </div>`;
}

export const novaRoomStyles = css`
  @media (max-width:900px){
    .scroll.nroom{padding-top:calc(10px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))}
    .nr-top{display:flex;justify-content:space-between;flex:none;margin-top:4px;position:relative;z-index:2}
    .nr-rb{width:44px;height:44px;border-radius:50%;background:rgba(19,17,16,.55)!important;border:1px solid rgba(255,255,255,.1)!important;display:grid;place-items:center;color:#fff;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
    .nr-rb svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.nr-rb circle{fill:currentColor}
    .nr-lamp{position:absolute;left:62%;top:0;width:2px;height:calc(70px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)));background:#6f675e;pointer-events:none}
    .nr-lamp i{position:absolute;left:-46px;bottom:-42px;width:94px;height:42px;border-radius:47px 47px 4px 4px;background:linear-gradient(#ddd4c8,#b9afa2);box-shadow:0 30px 80px 26px rgba(255,205,135,.28)}
    .nr-title{flex:none;margin-top:150px}
    .nr-title h1{font-size:32px;font-weight:600;letter-spacing:-.6px;line-height:1.1}
    .nr-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
    .nr-chips span{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px;border-radius:15px;background:rgba(19,17,16,.6);border:1px solid rgba(255,255,255,.08);font-size:12.5px;color:#fff;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
    .nr-chips .ni{width:14px;height:14px;color:var(--tan2)}
    .nr-master{flex:none;margin-top:24px;height:62px;border-radius:31px;background:var(--nc);border:1px solid var(--nl);display:flex;align-items:center;gap:10px;padding:0 16px 0 7px}
    .nr-master .pw{width:48px;height:48px;border-radius:50%;background:var(--nc2)!important;color:var(--t2);display:grid;place-items:center;flex:none}
    .nr-master .pw.on{background:#f3ede6!important;color:#1b1612;box-shadow:0 0 18px rgba(243,237,230,.25)}
    .nr-master .pw .ni{width:20px;height:20px}
    .nr-master .lo .ni{width:12px;height:12px;color:var(--t3)}.nr-master .hi .ni{width:18px;height:18px;color:var(--tan2)}
    .nr-master input[type=range]{flex:1;min-width:0;margin:0;height:4px;grid-column:auto;background:linear-gradient(90deg,var(--tan),var(--tan2)) 0/var(--v,0%) 100% no-repeat,rgba(255,255,255,.12)!important}
    .nr-master input[type=range]::-webkit-slider-thumb{width:22px;height:22px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.4)}
    .nr-master input[type=range]::-moz-range-thumb{width:22px;height:22px;background:#fff}
    .nr-master .pc{font-size:13px;font-weight:600;color:var(--t2);min-width:40px;text-align:right}
    .nr-tabs{flex:none;display:flex;gap:6px;margin:16px calc(-1 * var(--pad)) 0;padding:0 var(--pad);overflow-x:auto;scrollbar-width:none}
    .nr-tabs::-webkit-scrollbar{display:none}
    .nr-tabs button{flex:none;height:38px;border-radius:19px!important;padding:0 14px 0 11px!important;display:flex;align-items:center;gap:6px;font-size:13px;background:var(--nc)!important;border:1px solid var(--nl)!important;color:var(--t2)}
    .nr-tabs button .ni{width:15px;height:15px;color:var(--tan2)}
    .nr-tabs button.a{background:var(--nc2)!important;color:#fff;border-color:rgba(196,172,136,.45)!important}
    .nr-moods{flex:none;display:flex;gap:8px;margin:14px calc(-1 * var(--pad)) 0;padding:0 var(--pad);overflow-x:auto;scrollbar-width:none;scroll-snap-type:x mandatory;scroll-padding:0 var(--pad)}
    .nr-moods::-webkit-scrollbar{display:none}
    .mood{position:relative;flex:0 0 calc((100% - 16px) / 3);scroll-snap-align:start;height:128px;border-radius:22px!important;background:var(--nc)!important;border:1px solid var(--nl)!important;padding:11px 12px!important;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;text-align:left;overflow:hidden}
    .mood b{font-size:14px;font-weight:600}.mood small{font-size:11px;color:var(--t3);margin-top:1px}
    .mood.a{background:var(--nc2)!important;border-color:var(--tan2)!important}
    .mood .lp{position:absolute;left:50%;top:0;width:1.5px;height:26px;background:#6b645c}
    .mood .lp i{position:absolute;left:-20px;top:26px;width:41px;height:19px;border-radius:21px 21px 3px 3px;background:#bdb3a6;box-shadow:0 14px 34px 8px var(--glow)}
    .mood .ck{position:absolute;left:10px;top:10px;width:22px;height:22px;border-radius:50%;background:var(--tan2);color:#1b1612;display:grid;place-items:center}
    .mood .ck .ni{width:12px;height:12px}
    .mood .oi{position:absolute;left:50%;top:22px;transform:translateX(-50%);width:42px;height:42px;border-radius:50%;background:var(--tanbg);color:var(--tan2);display:grid;place-items:center;font-size:22px;line-height:1}
    .mood .oi .ni,.mood .oi ha-icon{width:20px;height:20px;--mdc-icon-size:20px}
    .mood.add{opacity:.75}

    .nr-lights{flex:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:12px}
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
    .nr-moods + .nr-lights,.nr-moods + .nr-strip{margin-top:12px}
    .scroll.nova .nr-strip{margin-top:14px}
    .rsheet .rg a{gap:10px;padding:0 10px 0 7px;min-width:0}
    .rsheet .rg a .ri{width:32px;height:32px;border-radius:50%;background:rgba(196,172,136,.14);color:#c4ac88;display:grid;place-items:center;flex:none}
    .rsheet .rg a .ri .ni,.rsheet .rg a .ri ha-icon{width:17px;height:17px;--mdc-icon-size:17px}
    .rsheet .rg a .rn{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    :host([nv]) .rsheet h3{text-transform:none;letter-spacing:0;font-size:13px;font-weight:600;color:#c4ac88}
    :host([nv]) .rsheet .rg a.active{background:#29241f;box-shadow:0 0 0 1px rgba(196,172,136,.4) inset}
    :host([nv]) .rsheet .rg a.active .ri{background:#c4ac88;color:#1b1612}
    .nr-empty{margin-top:24px;color:var(--t2);font-size:14px}
  }
`;
