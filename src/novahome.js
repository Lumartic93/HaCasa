// Startseite im warmen, dunklen Stil (Handy): Kopf mit Avatar, Sicherheit und Wetter, Bereiche (Räume oder Kategorien),
// Energie, Als Nächstes, Kameras und darunter alle übrigen Karten der Startseite. Nur auf Handys (bis 900 px);
// im Bearbeiten-Modus und auf größeren Bildschirmen bleibt die bisherige Startseite.
import { html, nothing, css } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { t, locale } from "./i18n.js";
import { icon, num, isOn, domain, unavailable, greeting } from "./util.js";
import { pressDir, camStream, cardCfg, wxDays, condText } from "./cards.js";
import { nextEvent, applianceState } from "./extras2.js";
import { wxIcon } from "./sky.js";

/** a HaCasa line icon drawn in the text colour (so it can be tinted) */
const ni = (n, cls = "") => html`<i class=${"ni " + cls} style=${`--m:url("${icon(n)}")`}></i>`;
const fmt = (v, d = 1) => v == null ? "–" : v.toLocaleString(locale(), { maximumFractionDigits: d, minimumFractionDigits: d });

/** Kategorien der Startseite; der Schlüssel ist zugleich die Seite (pages.js) */
export const CATS = [
  { key: "licht", label: "Licht", icon: "bulb" },
  { key: "klima", label: "Klima", icon: "thermometer" },
  { key: "beschattung", label: "Beschattung", icon: "blinds" },
  { key: "medien", label: "Medien", icon: "tv" },
];

const ROOM_ICONS = [[/wohn|living|lounge/i, "sofa"], [/schlaf|bed|kinder/i, "bed"], [/küche|kuche|kitchen/i, "kitchen"], [/büro|buro|office|arbeits/i, "desk"],
  [/bad|bath|dusche/i, "bath"], [/wc|toilet/i, "toilet"], [/garage/i, "garage"], [/flur|diele|treppe|hall|stair/i, "stairs"], [/garten|terrasse|wintergarten|balkon/i, "plant"],
  [/keller|heizung|technik|hwr|wasch/i, "washing_machine"], [/werkstatt/i, "key"], [/tür|tur|eingang|door/i, "door"], [/ankleide|dress/i, "shapes"], [/netzwerk|server/i, "router"], [/tv|kino/i, "tv"]];
export const roomIcon = (p, r) => { const a = p.hass.areas?.[r.id]; if (a?.icon) return html`<ha-icon icon=${a.icon}></ha-icon>`; return ni((ROOM_ICONS.find(([re]) => re.test(r.name)) || [0, "home"])[1]); };

/** Hausakku: aus den Energie-Einstellungen, sonst ein Batterie-Sensor, der nach Speicher aussieht */
function houseBattery(p) {
  const hs = p.hass.states, id = p.config.home?.energy?.battery;
  if (id && hs[id]) return hs[id];
  const g = (p.config.graphs || []).map(x => hs[x.entity]).find(s => s?.attributes?.device_class === "battery");
  if (g) return g;
  return Object.values(hs).find(s => domain(s.entity_id) === "sensor" && s.attributes.device_class === "battery" && /akku|speicher|ladestand|storage|home_battery|state_of_charge|soc/i.test(s.entity_id + " " + (s.attributes.friendly_name || ""))
    && !p.hass.entities?.[s.entity_id]?.entity_category) || null;
}

const ALARM = { disarmed: "Alarm aus", armed_home: "Scharf · zu Hause", armed_away: "Scharf", armed_night: "Scharf · Nacht", armed_vacation: "Scharf · Urlaub", arming: "Wird scharf", pending: "Gleich Alarm", triggered: "Alarm!" };

function header(p, h) {
  const u = p.hass.user, me = h.persons.find(s => s.attributes.user_id && s.attributes.user_id === u?.id);
  const first = (u?.name || me?.attributes?.friendly_name || "").split(" ")[0];
  const pic = me?.attributes?.entity_picture;
  const n = h.attention.length;
  return html`<header class="nh-top" ${pressDir(p, { tap: () => {}, hold: () => p.startEdit("home") })}>
    <div class="nh-av" @click=${() => p.openPopup({ type: "people" })}>${pic ? html`<img src=${pic} alt="">` : ni("person")}</div>
    <div class="nh-hi"><small>${greeting()},</small><b>${first || t("Thuis")}</b></div>
    <button class="nh-rb" title=${t("Zoeken")} @click=${() => { p.searchOpen = true; }}>${ni("search")}</button>
    <button class="nh-rb" title="Hinweise" @click=${() => p.openPopup({ type: "attention" })}>${ni("bell")}${n ? html`<em>${n > 9 ? "9+" : n}</em>` : nothing}</button>
  </header>`;
}

function security(p, h) {
  const open = [...h.doorsOpen, ...h.windowsOpen], locks = p.rooms.flatMap(r => r.ents.locks), unlocked = locks.filter(e => p.hass.states[e.id]?.state === "unlocked");
  const a = h.alarm, alarm = a ? (ALARM[a.state] || a.state) : null, warn = open.length > 0 || unlocked.length > 0 || a?.state === "triggered";
  const title = a?.state === "triggered" ? "Alarm!" : open.length ? `${open.length} offen` : unlocked.length ? "Nicht abgeschlossen" : "Alles ruhig";
  const sub = open.length ? open.slice(0, 2).map(e => e.state?.attributes?.friendly_name || e.id).join(", ") : "Keine Tür, kein Fenster offen";
  return html`<div class=${classMap({ "nh-sec": true, warn })} @click=${() => p.openPopup({ type: "security" })}>
    <div class="hd"><small>Sicherheit</small><span class="ib">${ni("shield")}</span></div>
    <h2>${title}</h2><div class="sub">${sub}</div>
    <div class="r">${alarm ? html`<span class="tg">${ni("shield")}${alarm}</span>` : nothing}
      ${locks.length ? html`<span class="tg">${ni(unlocked.length ? "lock_open" : "lock")}${unlocked.length ? `${unlocked.length} offen` : "Zu"}</span>` : nothing}
      <span class="go"><ha-icon icon="mdi:arrow-right"></ha-icon></span></div>
  </div>`;
}

function weather(p, h) {
  const w = h.weather; if (!w) return nothing;
  const a = w.attributes, { today, tomorrow } = wxDays(p), hi = num(today?.temperature), lo = num(today?.templow), th = num(tomorrow?.temperature);
  return html`<div class="nh-wx" @click=${() => p.openPopup({ type: "weather" })}>
    <div class="hd"><div><div class="t">${Math.round(num(a.temperature) ?? 0)}°</div><div class="m">${condText(w.state)}</div></div><span class="cl">${wxIcon(w.state, 30)}</span></div>
    <div class="ln">${hi != null && lo != null ? html`<span>↑ ${Math.round(hi)}°&nbsp;&nbsp;↓ ${Math.round(lo)}°</span>` : nothing}
      ${a.wind_speed != null ? html`<span>${ni("wind")}${Math.round(a.wind_speed)} ${a.wind_speed_unit || "km/h"}</span>` : nothing}
      ${tomorrow ? html`<span>${wxIcon(tomorrow.condition, 14)}Morgen ${th != null ? Math.round(th) + "°" : ""}</span>` : nothing}</div>
  </div>`;
}

function catInfo(p, h, key) {
  const all = p.rooms.flatMap(r => r.ents.all), st = id => p.hass.states[id];
  if (key === "licht") { const n = h.lights.length; return n ? { on: h.lightsOn.length > 0, s: h.lightsOn.length ? `${h.lightsOn.length} an` : "alle aus" } : null; }
  if (key === "klima") { const c = p.rooms.flatMap(r => r.ents.climate); return c.length || h.temp != null ? { on: c.some(e => st(e.id)?.attributes?.hvac_action === "heating"), s: h.temp != null ? `Ø ${fmt(h.temp)}°` : `${c.length} Geräte` } : null; }
  if (key === "beschattung") { const c = p.rooms.flatMap(r => r.ents.covers), o = c.filter(e => ["open", "opening"].includes(st(e.id)?.state)); return c.length ? { on: o.length > 0, s: o.length ? `${o.length} offen` : "alle zu" } : null; }
  if (key === "medien") { const m = all.filter(e => domain(e.id) === "media_player"), pl = m.filter(e => st(e.id)?.state === "playing"); return m.length ? { on: pl.length > 0, s: pl.length ? `${pl.length} spielt` : "alles aus" } : null; }
  return null;
}

/** läuft in diesem Raum gerade etwas? Licht an, Medien laufen, Ventilator/Luftbefeuchter an, Saugroboter unterwegs
    oder ein Haushaltsgerät läuft. Dauer-Steckdosen und Konfigurationsschalter zählen nicht (die sind praktisch immer an). */
function roomActive(p, r) {
  const e = r.ents, on = x => isOn(x.state) && !unavailable(x.state);
  if (r.lightsOn > 0) return true;
  if (e.fans.some(on) || e.humidifiers.some(on)) return true;
  if (e.media.some(x => ["playing", "buffering"].includes(x.state?.state))) return true;
  if (e.vacuums.some(x => ["cleaning", "returning"].includes(x.state?.state))) return true;
  return e.appliances.some(a => { try { return applianceState(p.hass, a, cardCfg(p, a.id).threshold ?? 5).st === "running"; } catch { return false; } });
}

function areas(p, h) {
  const tab = p.novaTab || "rooms";
  const set = v => { p.novaTab = v; try { localStorage.setItem("hcn-novatab", v); } catch {} p.requestUpdate(); };
  // Räume, in denen gerade ein Licht oder Gerät läuft, stehen vorne (sonst bleibt die eingestellte Reihenfolge)
  const act = p.rooms.map(r => ({ r, a: roomActive(p, r) })), sorted = [...act.filter(x => x.a), ...act.filter(x => !x.a)];
  const rooms = sorted.map(({ r }) => html`<button class=${classMap({ "nh-tile": true, on: r.lightsOn > 0 })} @click=${() => p.go(r)}>
    ${r.lightsOn > 0 ? html`<i class="lt"></i>` : nothing}${r.temp != null ? html`<em>${Math.round(r.temp)}°</em>` : nothing}${roomIcon(p, r)}<span>${r.name}</span></button>`);
  const cats = CATS.map(c => ({ ...c, i: catInfo(p, h, c.key) })).filter(c => c.i).map(c => html`<button class=${classMap({ "nh-tile": true, cat: true, on: c.i.on })} @click=${() => p.goPath("__" + c.key + "__")}>
    ${c.i.on ? html`<i class="lt"></i>` : nothing}${ni(c.icon)}<span>${c.label}</span><small>${c.i.s}</small></button>`);
  return html`<div class="nh-h"><b>Bereiche</b><div class="nh-seg">
      <button class=${tab === "rooms" ? "a" : ""} @click=${() => set("rooms")}>${ni("home")}Räume</button>
      <button class=${tab === "cats" ? "a" : ""} @click=${() => set("cats")}>${ni("shapes")}Kategorien</button></div></div>
    <div class=${classMap({ "nh-tiles": true, scroll4: tab === "rooms" && rooms.length > 4 })}>${tab === "cats" ? cats : rooms}</div>`;
}

function energy(p) {
  const hs = p.hass.states, en = p.config.home?.energy || {}, b = houseBattery(p);
  const stat = (id, ic, f) => { const s = hs[id]; if (!s) return nothing; const v = num(s.state); return html`<div>${ni(ic)}<b>${v == null ? s.state : f(v, s.attributes.unit_of_measurement)}</b></div>`; };
  const w = (v, u) => u === "kW" ? `${fmt(v)} kW` : `${Math.round(v)} W`;
  const stats = [stat(en.solar, "solar", w), stat(en.power, "plug", w), stat(en.today, "chart", v => `${fmt(v)} kWh`)].filter(x => x !== nothing);
  if (!b && !stats.length) return nothing;
  const v = b ? num(b.state) : null, low = v != null && v < 20;
  return html`<div class="nh-h">${ni("electric", "hi")}<b>Energie</b><a @click=${() => p.goPath("__energie__")}>Details ›</a></div>
    <div class="nh-card" @click=${() => b ? p.openPopup({ type: "sensor", e: { id: b.entity_id, state: b, reg: p.hass.entities?.[b.entity_id] || {} } }) : p.goPath("__energie__")}>
      ${b ? html`<div class="nh-bat"><span class="ib">${ni("battery")}</span><div><small>Hausakku</small><div class="v"><b>${v == null ? b.state : Math.round(v) + " %"}</b>${low ? html`<em>niedrig</em>` : nothing}</div></div></div>
        ${v != null ? html`<div class=${classMap({ "nh-bar": true, low })}><i style=${`width:${Math.max(2, Math.min(100, v))}%`}></i></div>` : nothing}` : nothing}
      ${stats.length ? html`<div class=${classMap({ "nh-ms": true, top: !!b })}>${stats}</div>` : nothing}
    </div>`;
}

function upcoming(p, h) {
  const ev = nextEvent(p.events || []), w = h.waste[0];
  if (!ev && !w) return nothing;
  const day = d => { const t0 = new Date(); t0.setHours(0, 0, 0, 0); const x = new Date(d); x.setHours(0, 0, 0, 0); const n = Math.round((x - t0) / 864e5);
    return n <= 0 ? "Heute" : n === 1 ? "Morgen" : x.toLocaleDateString(locale(), { weekday: n < 7 ? "long" : "short", day: n < 7 ? undefined : "numeric", month: n < 7 ? undefined : "short" }); };
  const evWhen = ev ? day(ev.start) + (ev.allDay ? "" : " · " + ev.start.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" })) : "";
  const wWhen = w ? (w.days === 0 ? "Heute" : w.days === 1 ? "Morgen" : w.date ? day(w.date) : w.state) : "";
  const wasteIco = l => /papier|paper/i.test(l) ? "papier" : /bio|gft/i.test(l) ? "gft" : /gelb|plast|pmd/i.test(l) ? "pmd" : "trash";
  return html`<div class="nh-h">${ni("calendar", "hi")}<b>Als Nächstes</b></div>
    <div class="nh-g">
      ${ev ? html`<div class="nh-card nh-nx" @click=${() => p.openPopup({ type: "agenda" })}><span class="ib">${ni("calendar")}</span><div><small>${evWhen}</small><b>${ev.summary}</b></div></div>` : nothing}
      ${w ? html`<div class="nh-card nh-nx" @click=${() => p.openPopup({ type: "waste" })}><span class="ib">${ni(wasteIco(w.label))}</span><div><small>${wWhen}</small><b>${w.label}</b></div></div>` : nothing}
    </div>`;
}

function cameras(p) {
  const hs = p.hass.states, add = (p.config.pages?.home?.add || []).filter(k => k.startsWith("camera.") && hs[k]);
  const cams = (add.length ? add.map(k => hs[k]) : Object.values(hs).filter(s => domain(s.entity_id) === "camera" && p.rooms.some(r => r.ents.cameras.some(e => e.id === s.entity_id)))).slice(0, 4);
  if (!cams.length) return nothing;
  return html`<div class="nh-h">${ni("camera", "hi")}<b>Kameras</b><a @click=${() => p.goPath("__cameras__")}>Alle ›</a></div>
    <div class="nh-g">${cams.map(s => { const pic = s.attributes.entity_picture;
      return html`<div class=${classMap({ "nh-cam": true, off: unavailable(s) })} ${pressDir(p, { tap: () => p.openPopup({ type: "camera", s }), hold: () => p.moreInfo(s.entity_id) })}>
        ${pic ? html`<hcn-cam-snap .src=${pic} .stream=${camStream(s)} .live=${!!cardCfg(p, s.entity_id).live}></hcn-cam-snap>` : nothing}
        ${!unavailable(s) ? html`<em>LIVE</em>` : nothing}<span>${ni("camera")}${(s.attributes.friendly_name || s.entity_id).replace(/\s*-\s*Kamera$/i, "")}</span></div>`; })}</div>`;
}

/** keys the new layout shows itself; everything else on the home page follows below as „Weitere Karten“ */
const OWN_KEYS = new Set(["attention", "weather", "people", "security", "agenda", "waste", "energy"]);

/** Statuszeile unter der Begrüßung: jedes Schloss mit seiner Tür, dazu offene Türen und Fenster. Tippen öffnet das Schloss bzw. Sicherheit. */
const LOCK_ST = { locked: "abgeschlossen", unlocked: "aufgeschlossen", locking: "schließt …", unlocking: "öffnet …", open: "offen", opening: "öffnet …", jammed: "blockiert" };
function statusLine(p, h) {
  const locks = p.rooms.flatMap(r => r.ents.locks), chips = [], doorOf = new Set();
  for (const e of locks) {
    const s = p.hass.states[e.id]; if (!s) continue;
    const door = e.reg?.device_id ? h.doors.find(d => d.reg?.device_id === e.reg.device_id) : null; if (door) doorOf.add(door.id);
    const nm = (s.attributes.friendly_name || e.id).replace(/\s*[-–:]?\s*(smart\s*lock|schloss|lock)$/i, "") || "Schloss";
    const ok = s.state === "locked", bad = ["unlocked", "open", "jammed"].includes(s.state) || (door && isOn(door.state));
    chips.push(html`<button class=${classMap({ ok, bad })} @click=${() => p.openPopup({ type: "lock", e })}>${ni(ok ? "lock" : "lock_open")}<b>${nm}</b><span>${unavailable(s) ? "nicht erreichbar" : [door && isOn(door.state) ? "Tür offen" : null, LOCK_ST[s.state] || s.state].filter(Boolean).join(" · ")}</span></button>`);
  }
  const doors = h.doorsOpen.filter(d => !doorOf.has(d.id)), wins = h.windowsOpen;
  if (doors.length) chips.push(html`<button class="bad" @click=${() => p.openPopup({ type: "security" })}>${ni("door")}<b>${doors.length === 1 ? (doors[0].state?.attributes?.friendly_name || "Tür") : `${doors.length} Türen`}</b><span>offen</span></button>`);
  if (wins.length) chips.push(html`<button class="bad" @click=${() => p.openPopup({ type: "security" })}>${ni("window")}<b>${wins.length === 1 ? (wins[0].state?.attributes?.friendly_name || "Fenster") : `${wins.length} Fenster`}</b><span>offen</span></button>`);
  else if (h.windows.length) chips.push(html`<button class="ok" @click=${() => p.openPopup({ type: "security" })}>${ni("window")}<b>Fenster</b><span>alle zu</span></button>`);
  return chips.length ? html`<div class="nh-st">${chips}</div>` : nothing;
}

export function renderNovaHome(p, h, list) {
  const b = houseBattery(p);
  const rest = list.filter(c => !OWN_KEYS.has(c.key) && !c.key.startsWith("camera.") && !(b && c.key.startsWith("graph:") && (p.config.graphs || []).find(g => "graph:" + g.id === c.key)?.entity === b.entity_id));
  return html`<div class="scroll nova">
    ${header(p, h)}
    ${statusLine(p, h)}
    <div class="nh-hero">${security(p, h)}${weather(p, h)}</div>
    ${areas(p, h)}
    ${energy(p)}
    ${upcoming(p, h)}
    ${cameras(p)}
    ${rest.length ? html`<div class="nh-h">${ni("shapes", "hi")}<b>Weitere Karten</b></div><div class="strip nh-strip">${rest.map(c => c.tpl)}</div>` : nothing}
    <div class="nh-end"></div>
  </div>`;
}

export const novaStyles = css`
  .ni{display:inline-block;width:20px;height:20px;flex:none;background:currentColor;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat}
  @media (max-width:900px){
    :host{--nb:#131110;--nc:rgba(31,27,24,.86);--nc2:#29241f;--nl:rgba(255,255,255,.07);--tan:#a58f6f;--tan2:#c4ac88;--tanbg:rgba(196,172,136,.14);--t2:#a89e93;--t3:#7a7168;--warn:#e3b24c;--bad:#e27b5f;
      --card:rgba(31,27,24,.78);--card-on:rgba(196,172,136,.34);--line:rgba(255,255,255,.08);--accent:#c4ac88;background:var(--nb)}
    .bg::after{background:linear-gradient(to bottom,rgba(19,17,16,.55) 0%,rgba(19,17,16,.62) 45%,rgba(19,17,16,.8) 100%)}
    .bg.hero{inset:0 0 auto 0;height:62%;animation:fadeIn .4s ease-out both}
    .bg.hero::after{display:block!important;background:linear-gradient(rgba(19,17,16,.55) 0,rgba(19,17,16,.15) 24%,rgba(19,17,16,.12) 42%,rgba(19,17,16,.65) 72%,var(--nb) 100%)}
    .bg.hero.rhero{height:100%}
    .bg.hero.rhero::after{background:linear-gradient(rgba(19,17,16,.55) 0,rgba(19,17,16,.15) 24%,rgba(19,17,16,.18) 45%,rgba(19,17,16,.62) 70%,rgba(19,17,16,.86) 100%)}
    .nav.nhide{display:none}
    .scroll.nova{padding:calc(14px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px))) var(--pad) 0;gap:0;-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - var(--botb) - 30px),transparent calc(100% - var(--botb)));mask-image:linear-gradient(to bottom,#000 calc(100% - var(--botb) - 30px),transparent calc(100% - var(--botb)))}
    .nova button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .nova .ib{width:32px;height:32px;border-radius:50%;background:var(--tanbg);color:var(--tan2);display:grid;place-items:center;flex:none}.nova .ib .ni{width:17px;height:17px}
    .nh-top{display:flex;align-items:center;gap:12px;flex:none;margin-top:4px}
    .nh-av{width:46px;height:46px;border-radius:50%;overflow:hidden;border:2px solid var(--nc2);background:var(--nc);display:grid;place-items:center;color:var(--tan2);flex:none;cursor:pointer}.nh-av img{width:100%;height:100%;object-fit:cover}
    .nh-hi{flex:1;min-width:0}.nh-hi small{display:block;font-size:12.5px;color:var(--fg-2)}.nh-hi b{font-size:18px;font-weight:600}
    .nh-rb{width:44px;height:44px;border-radius:50%;background:rgba(31,27,24,.62)!important;border:1px solid rgba(255,255,255,.1)!important;display:grid;place-items:center;position:relative;color:#fff;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
    .nh-rb em{position:absolute;top:6px;right:6px;min-width:17px;height:17px;padding:0 4px;border-radius:9px;background:var(--warn);color:#1b1612;font-size:10px;font-weight:800;font-style:normal;display:grid;place-items:center;border:2px solid #241f1b}
    .nh-hero{display:grid;grid-template-columns:1.55fr 1fr;gap:12px;margin-top:22px;flex:none}
    .nh-st{flex:none;display:flex;gap:6px;margin:8px calc(-1 * var(--pad, 16px)) 4px;padding:0 var(--pad, 16px);overflow-x:auto;scrollbar-width:none}
    .nh-st::-webkit-scrollbar{display:none}
    .nh-st button{flex:none;display:flex;align-items:center;gap:7px;height:36px;padding:0 13px 0 11px!important;border-radius:18px!important;background:var(--nc)!important;border:1px solid var(--nl)!important;color:#fff;font:inherit;font-size:12.5px;cursor:pointer}
    .nh-st button .ni{width:15px;height:15px;color:var(--tan2)}
    .nh-st button b{font-weight:600}
    .nh-st button span{color:var(--t2)}
    .nh-st button.bad{background:rgba(211,154,78,.16)!important;border-color:rgba(211,154,78,.45)!important}
    .nh-st button.bad .ni,.nh-st button.bad span{color:#e5b47a}
    .nh-sec{border-radius:26px;padding:15px 15px 12px 17px;min-height:140px;display:flex;flex-direction:column;cursor:pointer;color:#1b1612;background:radial-gradient(90% 80% at 90% 0%,rgba(255,240,215,.35),transparent 60%),linear-gradient(150deg,#b7a07b,#8c775a);box-shadow:0 14px 30px rgba(0,0,0,.35)}
    .nh-sec.warn{background:radial-gradient(90% 80% at 90% 0%,rgba(255,235,200,.35),transparent 60%),linear-gradient(150deg,#d39a4e,#a8683a)}
    .nh-sec .hd{display:flex;justify-content:space-between;align-items:center}.nh-sec small{font-size:12px;font-weight:600;opacity:.72}
    .nh-sec .ib{width:28px;height:28px;background:rgba(20,16,12,.16);color:#1b1612}
    .nh-sec h2{font-size:21px;font-weight:600;letter-spacing:-.3px;margin-top:4px;line-height:1.15}
    .nh-sec .sub{font-size:12.5px;opacity:.75;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .nh-sec .r{margin-top:auto;padding-top:10px;display:flex;align-items:center;gap:6px;font-size:12px}
    .nh-sec .tg{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border-radius:12px;background:rgba(20,16,12,.16);font-weight:600;white-space:nowrap}.nh-sec .tg .ni{width:13px;height:13px}
    .nh-sec .go{margin-left:auto;width:30px;height:30px;border-radius:50%;background:#1b1612;color:var(--tan2);display:grid;place-items:center;flex:none}.nh-sec .go ha-icon{--mdc-icon-size:16px}
    .nh-wx{border-radius:26px;padding:13px 14px;min-height:140px;display:flex;flex-direction:column;cursor:pointer;background:rgba(31,27,24,.62);border:1px solid rgba(255,255,255,.09);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
    .nh-wx .hd{display:flex;justify-content:space-between;align-items:flex-start}.nh-wx .t{font-size:32px;font-weight:600;letter-spacing:-1px;line-height:1}.nh-wx .m{font-size:12px;color:var(--fg-2);margin-top:4px}
    .nh-wx .ln{margin-top:auto;display:flex;flex-direction:column;gap:3px}.nh-wx .ln span{display:flex;align-items:center;gap:5px;font-size:11.5px;color:var(--fg-2);white-space:nowrap}.nh-wx .ln .ni{width:13px;height:13px;color:var(--tan2)}
    .nh-h{display:flex;align-items:center;gap:8px;margin:30px 4px 12px;flex:none}.nh-h b{font-size:16px;font-weight:600}.nh-h .ni.hi{width:17px;height:17px;color:var(--tan2)}
    .nh-h a{margin-left:auto;font-size:12.5px;color:var(--t2);cursor:pointer}
    .nh-seg{margin-left:auto;display:flex;padding:3px;border-radius:17px;background:var(--nc);border:1px solid var(--nl)}
    .nh-seg button{height:28px;padding:0 11px;border-radius:14px;display:flex;align-items:center;gap:5px;font-size:12.5px;color:var(--t3)}.nh-seg .ni{width:13px;height:13px}
    .nh-seg button.a{background:var(--nc2);color:#fff;box-shadow:0 0 0 1px rgba(196,172,136,.35) inset}.nh-seg button.a .ni{color:var(--tan2)}
    .nh-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;flex:none}
    .nh-tiles.scroll4{display:flex;overflow-x:auto;scrollbar-width:none;margin:0 calc(-1 * var(--pad));padding:0 var(--pad);scroll-snap-type:x mandatory;scroll-padding:0 var(--pad);touch-action:pan-x pan-y}
    .nh-tiles.scroll4::-webkit-scrollbar{display:none}.nh-tiles.scroll4 .nh-tile{flex:0 0 calc((100% - 30px) / 4.4);scroll-snap-align:start}
    .nh-tile{position:relative;height:80px;border-radius:22px!important;background:var(--nc)!important;border:1px solid var(--nl)!important;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;color:var(--t2)!important;font-size:11.5px!important;padding:0 4px!important}
    .nh-tile .ni,.nh-tile ha-icon{width:22px;height:22px;--mdc-icon-size:22px;color:var(--tan2)}
    .nh-tile span{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nh-tile small{font-size:10px;color:var(--t3);margin-top:-3px;white-space:nowrap}
    .nh-tile.on{background:var(--nc2)!important;border-color:rgba(196,172,136,.45)!important;color:#fff!important}
    .nh-tile em{position:absolute;top:8px;right:10px;font-style:normal;font-size:10px;color:var(--t3)}
    .nh-tile .lt{position:absolute;top:10px;left:11px;width:6px;height:6px;border-radius:50%;background:var(--warn);box-shadow:0 0 6px var(--warn)}
    .nh-card{border-radius:22px;background:var(--nc);border:1px solid var(--nl);padding:16px 18px;cursor:pointer;flex:none}
    .nh-bat{display:flex;align-items:center;gap:12px}.nh-bat .ib{width:38px;height:38px}.nh-bat .ib .ni{width:21px;height:21px}
    .nh-bat small,.nh-nx small{font-size:11.5px;color:var(--t3)}.nh-bat .v{display:flex;align-items:baseline;gap:8px}.nh-bat .v b{font-size:25px;font-weight:600;letter-spacing:-.8px}.nh-bat em{font-style:normal;font-size:12px;font-weight:600;color:var(--bad)}
    .nh-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.08);margin-top:12px;overflow:hidden}.nh-bar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,var(--tan),var(--tan2))}.nh-bar.low i{background:var(--bad)}
    .nh-ms{display:grid;grid-template-columns:repeat(3,1fr)}.nh-ms.top{margin-top:14px;padding-top:12px;border-top:1px solid var(--nl)}
    .nh-ms div{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--t2);white-space:nowrap}.nh-ms .ni{width:15px;height:15px;color:var(--tan2)}.nh-ms b{color:#fff;font-weight:600}
    .nh-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;flex:none}
    .nh-nx{min-width:0;overflow:hidden;display:flex;align-items:center;gap:11px;padding:12px 14px;min-height:64px}.nh-nx>div{min-width:0}.nh-nx small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nh-nx b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:14.5px;font-weight:600;line-height:1.25;overflow:hidden;overflow-wrap:anywhere}
    .nh-cam{position:relative;height:96px;border-radius:22px;overflow:hidden;background:linear-gradient(160deg,#4a423a,#221e1b);border:1px solid var(--nl);cursor:pointer}
    .nh-cam hcn-cam-snap{position:absolute;inset:0}
    .nh-cam::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 35%,rgba(0,0,0,.65))}
    .nh-cam span{position:absolute;left:12px;right:10px;bottom:9px;z-index:2;display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden}.nh-cam span .ni{width:14px;height:14px;color:var(--tan2)}
    .nh-cam em{position:absolute;right:9px;top:8px;z-index:2;font-style:normal;font-size:9.5px;font-weight:700;letter-spacing:1px;display:flex;gap:5px;align-items:center;background:rgba(0,0,0,.4);padding:3px 7px;border-radius:9px}.nh-cam em::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--bad)}
    .nh-cam.off{opacity:.5}
    .scroll.nova .strip.nh-strip{padding:0;margin:0}
    .nh-end{height:calc(110px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));flex:none}
    /* the bottom bar in the warm look */
    .btabs,.bnav .sbtn{background:rgba(31,27,24,.9)!important;border-color:var(--nl)!important}
    .btabs a.active{background:var(--nc2)!important}
    .btabs a.active img.ico,.btabs a.active ha-icon{filter:none}
  }
`;
