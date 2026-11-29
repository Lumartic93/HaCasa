// Wärmepumpe auf der Klima-Seite: Betriebsart, Vor- und Rücklauf, Leistung, Effizienz und Abtauungen heute.
// Die Sensoren werden über ihre Namensendungen gefunden (Wolf CHA über ISM7/eBus); fehlt die Betriebsart, gibt es keine Karte.
import { html, nothing, css } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { num, unavailable, icon } from "./util.js";
import { locale } from "./i18n.js";

const find = (st, re, pref = /cha_/) => { const all = Object.keys(st).filter(id => id.startsWith("sensor.") && re.test(id)); return all.find(id => pref.test(id)) || all[0] || null; };
const ni = n => html`<i class="ni" style=${`--m:url("${icon(n)}")`}></i>`;
const f1 = v => v == null ? "–" : v.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Entitäten der Wärmepumpe, einmal je Panel gemerkt (die Zustände ändern sich, die IDs nicht) */
export function heatPump(p) {
  const st = p.hass.states;
  if (p._hp && st[p._hp.mode]) return p._hp;
  const mode = find(st, /_betriebsart_heizgeraet$/); if (!mode) return null;
  return p._hp = {
    mode, flow: find(st, /_kesseltemperatur$/), ret: find(st, /_ruecklauftemperatur$/), out: find(st, /_aussentemperatur$/),
    heat: find(st, /_heizleistung$/), power: find(st, /_leistungsaufnahme_wp/), cop: find(st, /effizienz_aktuell$/, /wolf/),
  };
}

/** Abtauungen seit Mitternacht aus dem Verlauf der Betriebsart (Zustand „Abtaubetrieb“), alle 10 Minuten neu */
async function loadDefrost(p, id) {
  if (p._hpBusy) return; p._hpBusy = true;
  const start = new Date(); start.setHours(0, 0, 0, 0);
  try {
    const r = await p.hass.callWS({ type: "history/history_during_period", start_time: start.toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false });
    let n = 0, prev = null;
    for (const x of r?.[id] || []) { const on = /abtau/i.test(x.s || ""); if (on && !prev) n++; prev = on; }
    p.hpDefrost = { at: Date.now(), n };
  } catch (e) { p.hpDefrost = { at: Date.now(), n: null }; }
  p._hpBusy = false; p.requestUpdate?.();
}

export function heatPumpCard(p, hp) {
  const st = p.hass.states, v = id => id && !unavailable(st[id]) ? num(st[id].state) : null, ms = st[hp.mode];
  if (!p.hpDefrost || Date.now() - p.hpDefrost.at > 10 * 60000) loadDefrost(p, hp.mode);
  const mode = unavailable(ms) ? "Nicht erreichbar" : ms.state, defrost = /abtau/i.test(mode), idle = /standby|aus|off/i.test(mode);
  const heat = v(hp.heat), pw = v(hp.power), cop = v(hp.cop) || (heat && pw > 0.2 ? heat / pw : null);
  const stat = (n, l, val, u = "") => html`<div class="hs">${ni(n)}<b>${val}${u ? html`<small>${u}</small>` : nothing}</b><span>${l}</span></div>`;
  return html`<div class=${classMap({ nhp: true, defrost, idle })} @click=${() => p.goPath("/wolf-cha")}>
    <div class="hh"><span class="hi">${ni("heating")}</span><div class="ht"><b>Wärmepumpe</b><span>${mode}${v(hp.out) != null ? ` · außen ${f1(v(hp.out))}°` : ""}</span></div>
      <em>${defrost ? "Taut ab" : idle ? "Ruht" : "Läuft"}</em></div>
    <div class="hm"><div><b>${f1(v(hp.flow))}°</b><span>Vorlauf</span></div><div><b>${f1(v(hp.ret))}°</b><span>Rücklauf</span></div></div>
    <div class="hg">
      ${stat("heating", "Heizleistung", f1(heat), "kW")}
      ${stat("electric", "Strom", f1(pw), "kW")}
      ${stat("chart", "Effizienz", cop ? f1(cop) : "–")}
      ${stat("snowflake", "Abtauen heute", p.hpDefrost?.n ?? "…", p.hpDefrost?.n != null ? "×" : "")}
    </div>
  </div>`;
}

export const heatPumpStyles = css`
  .nhp{grid-column:1/-1;border-radius:22px;background:radial-gradient(120% 120% at 0% 0%,rgba(196,172,136,.16),transparent 60%),var(--nc2,#29241f);border:1px solid rgba(196,172,136,.26);padding:16px;cursor:pointer;display:flex;flex-direction:column;gap:14px;-webkit-tap-highlight-color:transparent}
  .nhp.idle{background:var(--nc,rgba(31,27,24,.86));border-color:var(--nl,rgba(255,255,255,.07))}
  .nhp.defrost{background:radial-gradient(120% 120% at 0% 0%,rgba(140,180,210,.18),transparent 60%),var(--nc2,#29241f);border-color:rgba(140,180,210,.32)}
  .nhp .ni{display:inline-block;width:18px;height:18px;background:currentColor;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat}
  .nhp .hh{display:flex;align-items:center;gap:12px}
  .nhp .hi{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:#c4ac88;color:#1b1612;flex:none}
  .nhp.idle .hi{background:rgba(255,255,255,.06);color:var(--t2,#a89e93)}
  .nhp.defrost .hi{background:#9dbbd1}
  .nhp .ht{display:flex;flex-direction:column;min-width:0;flex:1}
  .nhp .ht b{font-size:15px;font-weight:600}
  .nhp .ht span{font-size:12.5px;color:var(--t2,#a89e93);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .nhp .hh em{font-style:normal;font-size:12px;font-weight:600;padding:5px 10px;border-radius:999px;background:rgba(196,172,136,.18);color:#c4ac88}
  .nhp.defrost .hh em{background:rgba(140,180,210,.18);color:#9dbbd1}
  .nhp.idle .hh em{background:rgba(255,255,255,.06);color:var(--t2,#a89e93)}
  .nhp .hm{display:flex;gap:26px}
  .nhp .hm div{display:flex;flex-direction:column}
  .nhp .hm b{font-size:30px;font-weight:600;letter-spacing:-.8px;line-height:1;font-variant-numeric:tabular-nums}
  .nhp .hm div + div b{color:var(--t2,#a89e93)}
  .nhp .hm span{font-size:12px;color:var(--t3,#7a7168);margin-top:5px}
  .nhp .hg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
  .nhp .hs{background:rgba(255,255,255,.04);border:1px solid var(--nl,rgba(255,255,255,.07));border-radius:14px;padding:9px 8px 8px;display:flex;flex-direction:column;gap:3px;min-width:0}
  .nhp .hs .ni{width:14px;height:14px;color:#c4ac88}
  .nhp .hs b{font-size:15px;font-weight:600;white-space:nowrap}
  .nhp .hs b small{font-size:10.5px;font-weight:500;color:var(--t2,#a89e93);margin-left:2px}
  .nhp .hs span{font-size:10.5px;color:var(--t3,#7a7168);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  @media (max-width:600px){ .nhp .hg{grid-template-columns:repeat(2,minmax(0,1fr))} .nhp .hm b{font-size:28px} }
`;
