// Turns the Home Assistant registries + states into the panel's room/home model.
// Rooms = areas. An entity belongs to an area directly or through its device.
import { slug, domain, num, isOn, unavailable, isDown, daysUntil } from "./util.js";
import { t, locale } from "./i18n.js";

const DOOR = ["door", "garage_door", "opening", "garage"];
const WINDOW = ["window"];
const MOTION = ["motion", "occupancy", "presence"];
const AIR = ["carbon_dioxide", "volatile_organic_compounds", "volatile_organic_compounds_parts", "pm25", "pm10", "pm1", "aqi", "nitrogen_dioxide", "ozone"];
export const APPLIANCE_RE = /(was|wash|droger|dryer|vaatwas|dish|oven|koffie|coffee|magnetron|microwave|airfryer|stofzuig|pomp|pump|boiler|warmtepomp|heatpump)/i;


/* ---------- Namen: Home Assistant meldet oft nur „Batterie“ oder „Leistung“; dann gehört der Gerätename dazu ---------- */
export const deviceName = (hass, id) => { const d = hass.devices?.[id]; return d ? (d.name_by_user || d.name || id) : id; };
const GENERIC = new RegExp("^(" + ["batterie", "batterie(stand|ladung|status)", "batterie (schwach|leer|ladestand)", "akku(stand)?", "ladestand", "battery( level| low)?", "batterij", "(geräte)?temperatur", "(device )?temperature", "(luft)?feuchtigkeit", "luftfeuchte", "humidity",
  "(wirk)?leistung", "power", "energie", "energy", "verbrauch", "strom(stärke)?", "spannung", "voltage", "current", "tür", "tuer", "door", "fenster", "window", "kontakt", "contact", "öffnung", "opening", "bewegung(smelder)?", "motion", "belegung", "anwesenheit", "occupancy", "presence",
  "helligkeit", "beleuchtungsstärke", "illuminance", "überhitzung", "signalstärke", "verbindungsqualität", "linkquality", "schalter", "switch", "steckdose", "licht", "light", "lampe", "rollladen", "rollo", "cover", "thermostat", "heizung", "schloss", "lock", "kamera", "camera", "firmware", "update", "status"].join("|") + ")( \\d+)?$", "i");
const plainName = s => (s || "").toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").trim();
const SELF_DC = ["door", "garage_door", "opening", "garage", "window", "motion", "occupancy", "presence"];
/** Anzeigename einer Entität: wie in Home Assistant, ein nichtssagender Name bekommt den Gerätenamen davor */
export function fullName(hass, id) {
  const s = hass.states[id], fn = s?.attributes?.friendly_name || hass.entities?.[id]?.name || "", dev = hass.entities?.[id]?.device_id, d = dev && hass.devices?.[dev];
  if (!fn) return d ? deviceName(hass, dev) : id;
  if (d && domain(id) === "camera" && /channel|kanal|stream/i.test(fn)) return deviceName(hass, dev);   // „Carport High resolution channel“ → „Carport“
  if (!d || !GENERIC.test(fn.trim())) return fn;
  const dn = deviceName(hass, dev), dom = domain(id);
  if (plainName(dn).includes(plainName(fn)) || !["sensor", "binary_sensor", "update"].includes(dom) || SELF_DC.includes(s?.attributes?.device_class)) return dn;
  return `${dn} · ${fn}`;
}
/** Name ohne das Wort für die Batterie am Ende („Flur - Bewegungsmelder“ statt „Flur - Bewegungsmelder · Batterie“) */
export const batteryName = (hass, id) => { const n = fullName(hass, id); return n.replace(/[\s·:–-]*\b(batter(y|ij|ie)(stand|ladung)?|akku(stand)?)( (level|low|schwach|leer|ladestand))?$/i, "").trim() || n; };

/* ---------- Batterien: Prozentwert oder Warnkontakt „Batterie schwach“; der Hausakku ist keine Gerätebatterie ---------- */
export const battery = (hass, e) => { const s = hass?.states?.[e.id] || e.state; return domain(e.id) === "binary_sensor" ? { v: null, weak: isOn(s) } : { v: num(s?.state), weak: false }; };
const STORAGE_RE = /hausakku|speicher|powerwall|solakon|home_battery/i;

/* ---------- Raumtemperatur: nur Fühler, die die Raumluft messen ---------- */
const NOT_AIR = /schrank|kabelf(ü|ue|u)hler|warmwasser|wasser|speicher|vorlauf|r(ü|ue|u)cklauf|boiler|kessel|puffer|fu(ß|ss)boden|heizkreis|w(ä|ae|a)rmepumpe|wechselrichter|inverter|solakon|solar|k(ü|ue|u)hl|gefrier|freezer|fridge|water|flow|return|cpu|chip|prozessor|au(ß|ss)en|outdoor|outside/i;
const OUTDOOR = /^(hausta?ü?u?e?r|eingang|garten|terrasse|balkon|carport|einfahrt|hof|au(ß|ss)en.*|garden|outdoor|outside|driveway)$/i;
/** liegt der Raum im Freien (Haustür, Garten, Carport …)? Dann zählt er nicht zum Hausmittel */
export const isOutdoor = r => OUTDOOR.test(r.name.trim());
function roomTemp(hass, area, ents) {
  const own = area.temperature_entity_id && num(hass.states[area.temperature_entity_id]?.state);
  if (own != null) return own;
  const air = ents.temp.filter(e => !NOT_AIR.test(`${e.id} ${e.state?.attributes?.friendly_name || ""} ${e.reg.device_id ? deviceName(hass, e.reg.device_id) : ""}`));
  const hum = new Set(ents.hum.map(e => e.reg.device_id).filter(Boolean)), good = air.filter(e => hum.has(e.reg.device_id));
  const v = avg(good) ?? avg(air);                                         // Fühler mit Luftfeuchte am selben Gerät messen sicher Raumluft
  if (v != null) return v;
  const th = ents.climate.map(e => num(e.state?.attributes?.current_temperature)).filter(x => x != null);
  return th.length ? th.reduce((a, b) => a + b, 0) / th.length : null;
}

/* ---------- Türen, Tore und Fenster mit Antrieb (cover) zählen wie Kontakte ---------- */
const COVER_DOOR = ["door", "garage", "gate"];
/** offene und geschlossene Türen und Fenster eines Raums, Kontakte und Antriebe zusammen. Hat ein Antrieb einen Kontakt am selben Gerät, zählt nur der Kontakt */
export function openings(r) {
  const e = r.ents, seen = new Set([...e.doors, ...e.windows].map(x => x.reg.device_id).filter(Boolean)), cov = e.covers.filter(c => !(c.reg.device_id && seen.has(c.reg.device_id)));
  const dc = c => c.state?.attributes?.device_class;
  return { doors: [...e.doors, ...cov.filter(c => COVER_DOOR.includes(dc(c)))], windows: [...e.windows, ...cov.filter(c => dc(c) === "window")] };
}
export const isOpen = e => isOn(e.state) || (domain(e.id) === "cover" && ["opening", "closing"].includes(e.state?.state));

/* ---------- Verbraucher: nur Geräte, keine Zähler, Phasen, Erzeugung oder Speicher ---------- */
const NOT_CONSUMER = /tibber|pulse|z(ä|ae|a)hler|smart_?meter|stromz|netz_?(bezug|leistung|einspeis)|einspeis|export|grid|solar|\bpv|_pv|pv_|photovolt|production|erzeug|inverter|wechselrichter|deye|batter|akku|solakon|speicher|phase|_[abc]_(wirk)?(leistung|power)|minim|maxim|durchschnitt|average|gesamt|total|heizleistung|w(ä|ae)rmeleistung|thermal|nennleistung|sollleistung/i;
/** die größten Verbraucher jetzt, je Gerät ein Eintrag: { s, w, a, room, name } */
/* Erzeuger und Speicher (Solakon ONE, Balkonkraftwerk, Wechselrichter …): nie Verbraucher, auch wenn sie einen Schalter haben */
const SOURCE = /solakon|wechselrichter|photovolt|balkonkraftwerk|(^|[^a-zäöü])pv([^a-zäöü]|$)|(pv|solar)_?(leistung|power)/i;
const isSource = (hass, e) => SOURCE.test(`${e.id} ${e.state?.attributes?.friendly_name || ""} ${e.reg?.device_id ? deviceName(hass, e.reg.device_id) : ""}`);
export function consumers(p) {
  const hass = p.hass, cfg = p.config.home?.energy || {}, skip = new Set([cfg.power, cfg.solar, cfg.batteryPower].filter(Boolean)), best = new Map();
  const appl = new Map(p.rooms.flatMap(room => room.ents.appliances.filter(a => a.power).map(a => [a.power.id, { a, room }])));
  const rank = x => x.a ? 1 : 0;
  for (const s of Object.values(hass.states)) {
    const u = s.attributes.unit_of_measurement, id = s.entity_id;
    if (domain(id) !== "sensor" || (u !== "W" && u !== "kW") || skip.has(id) || hass.entities?.[id]?.hidden) continue;
    const w = num(s.state) * (u === "kW" ? 1000 : 1); if (!(w > 1)) continue;
    const reg = hass.entities?.[id] || {}, m = appl.get(id);
    if (isSource(hass, { id, state: s, reg })) continue;
    if (!m?.a.switch && NOT_CONSUMER.test(`${id} ${s.attributes.friendly_name || ""} ${reg.device_id ? deviceName(hass, reg.device_id) : ""}`)) continue;
    const key = reg.device_id || id, x = { s, w, a: m?.a || null, room: m?.room || p.rooms.find(r => r.ents.all.some(e => e.id === id)) || null,
      name: (m && p.config.cards?.[m.a.id]?.name) || p.config.cards?.[id]?.name || (reg.device_id ? deviceName(hass, reg.device_id) : fullName(hass, id)) }, old = best.get(key);
    if (!old || rank(x) > rank(old) || (rank(x) === rank(old) && x.w > old.w)) best.set(key, x);
  }
  return [...best.values()].sort((a, b) => b.w - a.w);
}
/** Haushaltsgerät (Waschmaschine, Wärmepumpe …) oder nur eine Messsteckdose mit Dauerlast (Netzwerkschrank)? */
export const isAppliance = (hass, a) => !!a.op || APPLIANCE_RE.test(a.device ? deviceName(hass, a.device) : "") || APPLIANCE_RE.test(a.switch?.state?.attributes?.friendly_name || "");

/** All entities with their resolved area, skipping hidden/disabled ones. */
export function entitiesByArea(hass) {
  const out = new Map();
  for (const [id, e] of Object.entries(hass.entities || {})) {
    if (e.hidden || e.disabled) continue;
    const area = e.area_id || (e.device_id && hass.devices?.[e.device_id]?.area_id);
    if (!area) continue;
    if (!out.has(area)) out.set(area, []);
    out.get(area).push({ id, reg: e, state: hass.states[id] });
  }
  return out;
}

/* pickup date of a waste sensor as YYYY-MM-DD. Afvalwijzer reports state "Tomorrow, 08-10-2026" with Sort_date 20261008;
   others give an ISO date in the state or a date attribute */
function wasteDate(s) {
  const a = s.attributes || {}, sd = String(a.Sort_date ?? "");
  if (/^\d{8}$/.test(sd)) return `${sd.slice(0, 4)}-${sd.slice(4, 6)}-${sd.slice(6, 8)}`;
  for (const v of [a.Sorted_date, a.date, s.state]) {
    if (!v) continue;
    const m = String(v).match(/(\d{1,2})[-./](\d{1,2})[-./](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (!isNaN(new Date(v))) return String(v).slice(0, 10);
  }
  return null;
}
const isOpState = e => e.reg.translation_key === "operation_state" || /_operation_state$/.test(e.id);

function classify(list, config = {}, hass = {}) {
  const r = { lights: [], switches: [], strips: [], media: [], covers: [], climate: [], fans: [], locks: [], vacuums: [], humidifiers: [], scenes: [], cameras: [], appliances: [], power: [], opstate: [], doors: [], windows: [], motion: [], temp: [], hum: [], battery: [], air: [], other: [], allLights: [], values: [], all: list };
  for (const e of list) {
    const d = domain(e.id), dc = e.state?.attributes?.device_class, cat = e.reg.entity_category;
    if (e.added && d === "sensor") r.values.push(e);                      // a plain sensor added by hand gets a value card (and still counts below)
    if (cat === "diagnostic" || cat === "config") { if (dc === "battery") r.battery.push(e); continue; }
    if (d === "light") r.lights.push(e);
    else if (d === "switch" || d === "input_boolean") r.switches.push(e);
    else if (d === "fan") r.fans.push(e);
    else if (d === "lock") r.locks.push(e);
    else if (d === "vacuum") r.vacuums.push(e);
    else if (d === "humidifier") r.humidifiers.push(e);
    else if (d === "scene") r.scenes.push(e);
    else if (d === "camera") r.cameras.push(e);
    else if (d === "media_player") r.media.push(e);
    else if (d === "cover") r.covers.push(e);
    else if (d === "climate") r.climate.push(e);
    else if (d === "binary_sensor") {
      if (dc === "battery") { r.battery.push(e); continue; }
      const k = config.cards?.[e.id]?.kind;                                 // card setting "Soort" wins over the device class
      if (k ? k === "door" : DOOR.includes(dc)) r.doors.push(e); else if (k ? k === "window" : WINDOW.includes(dc)) r.windows.push(e);
      else if (k ? k === "motion" : MOTION.includes(dc)) r.motion.push(e); else r.other.push(e);
    } else if (d === "sensor") {
      if (dc === "temperature") r.temp.push(e); else if (dc === "humidity") r.hum.push(e);
      else if (dc === "battery") r.battery.push(e);
      else if (dc === "power" || e.state?.attributes?.unit_of_measurement === "W") r.power.push(e);
      else if (AIR.includes(dc)) r.air.push(e);                           // CO₂, VOC, fine dust …: the room's air quality card
      else if (isOpState(e)) r.opstate.push(e);
    }
  }
  // Hausakku (Gerät misst auch Leistung) ist keine Gerätebatterie; Prozentwerte vor Warnkontakten, damit „erste Batterie des Geräts“ den Wert liefert
  const pwDev = new Set(list.filter(e => e.state?.attributes?.device_class === "power").map(e => e.reg.device_id).filter(Boolean));
  r.battery = r.battery.filter(e => !pwDev.has(e.reg.device_id) && !STORAGE_RE.test(e.id) && e.id !== config.home?.energy?.battery).sort((a, b) => (domain(a.id) === "binary_sensor") - (domain(b.id) === "binary_sensor"));
  // appliance = a device with a power sensor and (a switch or an appliance-like name)
  // pro Gerät zuerst die echte Stromaufnahme, Heiz-/Wärmeleistung (Wolf CHA …) zuletzt
  const pwRank = e => /leistungsaufnahme|stromaufnahme|power_consumption/.test(e.id) ? 0 : /heiz|waerme|wärme|thermal|heat|sekundaer|sekundär/.test(e.id) ? 2 : 1;
  // Erzeuger sind keine Geräte mit Verbrauch: ihre Schalter bleiben normale Schalter
  for (const pw of r.power.filter(e => !isSource(hass, e)).sort((a, b) => pwRank(a) - pwRank(b))) {
    const dev = pw.reg.device_id; if (!dev) continue;
    const sw = r.switches.find(s => s.reg.device_id === dev);
    const dname = (pw.state?.attributes?.friendly_name || "") + " " + (sw?.state?.attributes?.friendly_name || "");
    if (!sw && !APPLIANCE_RE.test(dname)) continue;
    if (r.appliances.some(a => a.device === dev)) continue;
    const plain = !!config.cards?.[(sw || pw).id]?.noAppliance;          // appliance features off: still a plug card (watts), but no busy/done
    if (plain && !sw) continue;
    r.appliances.push({ id: "device:" + dev, device: dev, key: (sw || pw).id, power: pw, switch: sw || null, plain });
    if (sw) r.switches = r.switches.filter(s => s !== sw);
  }
  // a power sensor linked by hand in the card settings (sensor on another device, or none at all)
  for (const sw of [...r.switches]) {
    const pid = config.cards?.[sw.id]?.power, ps = pid && hass.states[pid]; if (!ps) continue;
    const dev = sw.reg.device_id || sw.id;
    if (r.appliances.some(a => a.key === sw.id)) continue;
    r.appliances.push({ id: "device:" + dev, device: sw.reg.device_id || null, key: sw.id, power: { id: pid, state: ps, reg: hass.entities?.[pid] || {} }, switch: sw, plain: !!config.cards?.[sw.id]?.noAppliance });
    r.switches = r.switches.filter(s => s !== sw);
  }
  // appliance = a device that reports its own program status (Home Connect, Miele, LG ThinQ …): an operation-state sensor
  for (const op of r.opstate) {
    const dev = op.reg.device_id; if (!dev) continue;
    const own = list.filter(e => e.reg.device_id === dev), pick = (tk, re) => own.find(e => e.reg.translation_key === tk || re.test(e.id)) || null;
    const sws = r.switches.filter(s => s.reg.device_id === dev), sw = sws.find(s => s.reg.translation_key === "power" || /_power$/.test(s.id)) || null;
    if (config.cards?.[(sw || op).id]?.noAppliance) continue;
    const more = { op, progress: pick("program_progress", /_program(me)?_progress$/), finish: pick("program_finish_time", /_program(me)?_finish_time$/), door: pick("door", /^sensor\..*_door$/),
      program: pick("active_program", /^select\..*_active_program(me)?$/), stop: pick("stop_program", /^button\..*_stop_program(me)?$/), extra: sws.filter(s => s !== sw),
      flags: r.other.filter(e => e.reg.device_id === dev) };              // e.g. "remote start": shown in the popup
    const prev = r.appliances.find(a => a.device === dev);
    if (prev) Object.assign(prev, more);                                   // a smart plug with power meter on the same device: keep both
    else r.appliances.push({ id: "device:" + dev, device: dev, key: (sw || op).id, power: null, switch: sw, ...more });
    r.switches = r.switches.filter(s => !sws.includes(s));                // power + extra switches live inside the appliance card
  }
  // a device with two or more switches (power strip) becomes one card
  const byDev = new Map();
  for (const e of r.switches) if (e.reg.device_id && domain(e.id) === "switch") { if (!byDev.has(e.reg.device_id)) byDev.set(e.reg.device_id, []); byDev.get(e.reg.device_id).push(e); }
  for (const [dev, sw] of byDev) if (sw.length >= 2) { r.strips.push({ id: "device:" + dev, device: dev, switches: sw }); r.switches = r.switches.filter(e => !sw.includes(e)); }
  // a binary sensor without a known type on a device that already has a card (thermostat, appliance, …) is a detail of that
  // device ("remote start", "overlay"), not a card of its own; it stays on the Sensoren page as r.details
  const owned = new Set([...r.lights, ...r.switches, ...r.media, ...r.covers, ...r.climate, ...r.fans, ...r.locks, ...r.vacuums, ...r.humidifiers, ...r.cameras].map(e => e.reg.device_id));
  for (const x of [...r.appliances, ...r.strips]) owned.add(x.device);
  r.details = r.other.filter(e => e.reg.device_id && owned.has(e.reg.device_id));
  r.other = r.other.filter(e => !r.details.includes(e));
  return r;
}

const avg = (list) => { const v = list.map(e => num(e.state?.state)).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const latest = (list) => list.map(e => e.state).filter(Boolean).sort((a, b) => new Date(b.last_changed) - new Date(a.last_changed))[0];

/* One TV often shows up through several integrations (Android TV Remote, Bravia, Cast, Apple TV), each with its own
   media_player. Only some report a title and artwork (Cast, Apple TV), and those often have no area. Players whose device
   names match ("SONY KD-55X85L") become one card; `linked` lists the others, plus a player picked by hand (card setting `link`).
   A player added to the room by hand (`pinned`, pages[area].add) always keeps its own card: an Apple TV and the Music Assistant
   player on top of it can share a device name and are two players, not one TV. */
const devKey = (hass, id) => { const d = hass.devices?.[hass.entities?.[id]?.device_id]; return (d?.name || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
function linkMedia(hass, media, config, pinned) {
  const all = Object.keys(hass.states).filter(id => id.startsWith("media_player.") && !hass.entities?.[id]?.hidden && !pinned.has(id)), out = [];
  for (const e of media) {
    const k = devKey(hass, e.id), same = k.length > 3 ? all.filter(id => id !== e.id && devKey(hass, id) === k && !(pinned.has(e.id) && media.some(m => m.id === id))) : [];
    const lead = out.find(x => x.linked.includes(e.id));
    if (lead) continue;                                                   // already folded into an earlier card of this room
    const manual = config.cards?.[e.id]?.link;
    out.push({ ...e, linked: [...new Set([...same, ...(manual && manual !== e.id ? [manual] : [])])] });
  }
  return out;
}

/* Lichtgruppen: Liegt eine Gruppe mit ihren Mitgliedern im selben Raum, steht nur die Gruppe da (die Einzellampen folgen in ihrem Dialog),
   sonst zählt jede Lampe doppelt. Eine Gruppe über den ganzen Raum, die selbst Gruppen enthält oder „Alle …“ heißt, fällt dagegen weg:
   dafür gibt es den Hauptregler. Ausgeblendete Gruppen und von Hand hinzugefügte Lampen bleiben unberührt. */
function foldLights(lights, config) {
  const inRoom = new Map(lights.map(e => [e.id, e])), hidden = id => !!config.cards?.[id]?.hidden;
  const direct = e => { const m = e.state?.attributes?.entity_id; return Array.isArray(m) ? m.filter(id => id !== e.id && inRoom.has(id)) : []; };
  const deep = (e, seen = new Set([e.id])) => { for (const id of direct(e)) if (!seen.has(id)) { seen.add(id); deep(inRoom.get(id), seen); } return seen; };
  const groups = lights.filter(e => direct(e).length && !hidden(e.id));
  const whole = groups.filter(e => !e.added && deep(e).size === lights.length && (direct(e).some(id => direct(inRoom.get(id)).length) || /(^|[^a-zäöü])all(e|es)?([^a-zäöü]|$)/i.test(e.state.attributes.friendly_name || "")));
  const kept = groups.filter(e => !whole.includes(e)), folded = new Set(kept.flatMap(direct).filter(id => !inRoom.get(id).added));
  return lights.filter(e => !whole.includes(e) && !folded.has(e.id)).map(e => kept.includes(e) ? { ...e, members: direct(e) } : e);
}

/** Rooms in navigation order. */
export function buildRooms(hass, config) {
  const byArea = entitiesByArea(hass);
  // HA's area picture is served as a 512x512 thumbnail; the room page needs the original
  const full = u => (u || "").replace(/^(\/api\/image\/serve\/[^/]+)\/\d+x\d+$/, "$1/original");
  const areas = Object.values(hass.areas || {});
  let rooms = areas.map(a => {
    // entities added to this room in edit mode (pages[area].add) join the area's own, marked so the cards know
    const own = byArea.get(a.area_id) || [];
    const extra = (config.pages?.[a.area_id]?.add || []).filter(id => hass.states[id] && !own.some(e => e.id === id)).map(id => ({ id, reg: hass.entities?.[id] || {}, state: hass.states[id], added: true }));
    const ents = classify([...own, ...extra], config, hass);
    ents.media = linkMedia(hass, ents.media, config, new Set(config.pages?.[a.area_id]?.add || []));
    ents.allLights = ents.lights; ents.lights = foldLights(ents.lights, config);
    const s = slug(a.name), pg = config.pages?.[a.area_id] || {};
    return {
      id: a.area_id, name: pg.title || a.name, slug: s, floor: a.floor_id || null,
      image: pg.image || full(a.picture) || (config.roomImage || "").replace("{slug}", s),
      // photo file named after the area name, or else after the area id (stays put when the area is renamed)
      images: pg.image || full(a.picture) || !config.roomImage ? null : [...new Set([s, slug(a.area_id)])].map(x => config.roomImage.replace("{slug}", x)),
      ents,
      temp: roomTemp(hass, a, ents), hum: avg(ents.hum),
      motion: latest(ents.motion),
      motionOn: ents.motion.filter(e => !config.home?.bannerSensors || config.home.bannerSensors.includes(e.id)).some(e => isOn(e.state)),
      lightsOn: ents.lights.filter(e => isOn(e.state)).length,
    };
  });
  const cfg = config.rooms;
  if (Array.isArray(cfg)) {
    rooms = cfg.map(c => {
      const key = typeof c === "string" ? c : c.area;
      const r = rooms.find(x => x.id === key || x.slug === key || x.name === key);
      if (r && typeof c === "object") { if (c.image) { r.image = c.image; r.images = null; } if (c.name) r.name = c.name; }
      return r;
    }).filter(Boolean);
  } else {
    const ex = new Set(config.excludeAreas || []);
    // a room is listed when it has something to show by default (a reachable light, plug, motion sensor, cover or thermostat) or something the user put there
    const own = r => { const e = r.ents, ok = x => !isDown(x); return e.lights.some(ok) || e.covers.some(ok) || e.climate.some(ok) || e.switches.some(ok) || e.motion.some(ok) || e.strips.some(st => st.switches.some(ok)) || e.appliances.some(a => a.power && !a.op && !isDown(a.power)); };
    const made = r => r.ents.all.some(e => e.added) || (config.pages?.[r.id]?.add || []).length > 0 || (config.pages?.[r.id]?.keep || []).length > 0 || [...(config.groups || []), ...(config.graphs || []), ...(config.templates || [])].some(g => g.room === r.id || g.room === r.slug);
    rooms = rooms.filter(r => !ex.has(r.id) && !ex.has(r.slug) && (own(r) || made(r)))
      .sort((a, b) => a.name.localeCompare(b.name, locale()));
    if (config.maxRooms) rooms = rooms.slice(0, config.maxRooms);
  }
  return rooms;
}

const pick = (hass, id, fallbackDomain) => {
  if (id && hass.states[id]) return hass.states[id];
  if (!fallbackDomain) return null;
  return Object.values(hass.states).find(s => domain(s.entity_id) === fallbackDomain) || null;
};

/** Everything the home view needs, aggregated across the rooms. */
export function buildHome(hass, config, rooms, notifications = []) {
  const h = config.home || {};
  const all = rooms.flatMap(r => r.ents.all.map(e => ({ ...e, room: r })));
  const lights = rooms.flatMap(r => r.ents.lights.map(e => ({ ...e, room: r })));
  const doors = rooms.flatMap(r => openings(r).doors.map(e => ({ ...e, room: r })));
  const windows = rooms.flatMap(r => openings(r).windows.map(e => ({ ...e, room: r })));
  const persons = Object.values(hass.states).filter(s => domain(s.entity_id) === "person");

  const low = h.lowBattery ?? 20;
  const attention = [];
  for (const e of all) if (isDown(e) && !e.reg.entity_category && domain(e.id) !== "sensor" && domain(e.id) !== "binary_sensor")
    attention.push({ kind: "unavailable", id: e.id, name: fullName(hass, e.id), room: e.room, since: e.state?.last_changed, text: t("onbereikbaar"), icon: "mdi:lan-disconnect" });
  const told = new Set();                                                  // je Gerät nur eine Meldung: Prozentwert vor „Batterie schwach“
  for (const r of rooms) for (const e of r.ents.battery) { const { v, weak } = battery(hass, e), dev = e.reg.device_id || e.id; if (told.has(dev) || !(weak || (v != null && v <= low))) continue;
    told.add(dev); attention.push({ kind: "battery", id: e.id, name: batteryName(hass, e.id), room: r, value: v ?? 0, weak, text: weak ? "Batterie schwach" : t("batterij {n}%", { n: v }), icon: "mdi:battery-20" }); }
  for (const n of notifications) attention.push({ kind: "notification", id: n.notification_id, name: n.title || t("Melding"), text: (n.message || "").replace(/\s+/g, " ").slice(0, 80), icon: "mdi:bell-outline", since: n.created_at });
  for (const s of Object.values(hass.states)) if (domain(s.entity_id) === "update" && s.state === "on" && !(s.attributes.skipped_version && s.attributes.skipped_version === s.attributes.latest_version))
    attention.push({ kind: "update", id: s.entity_id, name: s.attributes.title || (s.attributes.friendly_name || s.entity_id).replace(/ update$/i, ""), text: t("update {v}", { v: s.attributes.latest_version || "" }).trim(), icon: "mdi:update", since: s.last_changed });
  for (const s of Object.values(hass.states)) if (domain(s.entity_id) === "automation" && s.state === "unavailable")
    attention.push({ kind: "automation", id: s.entity_id, name: s.attributes.friendly_name || s.entity_id, text: t("automatisering mislukt"), icon: "mdi:robot-dead-outline", since: s.last_changed });

  const waste = (h.waste || []).map(w => { const s = hass.states[w.entity]; if (!s) return null;
    const date = wasteDate(s), d = date ? daysUntil(date) : (num(s.attributes?.Days_until) ?? null);
    return { label: w.label || s.attributes.friendly_name, state: s.state, date, days: d, entity: w.entity }; })
    .filter(Boolean).sort((a, b) => (a.days ?? 99) - (b.days ?? 99));

  const scenes = h.scenes ? h.scenes.map(id => hass.states[id]).filter(Boolean)
    : Object.values(hass.states).filter(s => domain(s.entity_id) === "scene").slice(0, 4);

  const temps = rooms.filter(r => !isOutdoor(r)).map(r => r.temp).filter(x => x != null), hums = rooms.map(r => r.hum).filter(x => x != null);
  const en = h.energy || {};
  const calendars = h.calendars || Object.values(hass.states).filter(s => domain(s.entity_id) === "calendar").map(s => s.entity_id);
  return {
    calendars, appliances: (h.appliances || []).filter(a => a.power), sun: hass.states["sun.sun"] || null,
    persons, home: persons.filter(p => p.state === "home").length,
    alarm: pick(hass, h.alarm, "alarm_control_panel"),
    climate: null,                                                     // kein Haus-Thermostat: jedes Thermostat regelt nur seinen Raum
    weather: pick(hass, h.weather, "weather"),
    temp: h.temperature ? num(hass.states[h.temperature]?.state) : (temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null),
    hum: h.humidity ? num(hass.states[h.humidity]?.state) : (hums.length ? hums.reduce((a, b) => a + b, 0) / hums.length : null),
    lights, lightsOn: lights.filter(e => isOn(e.state)),
    doors, doorsOpen: doors.filter(isOpen),
    windows, windowsOpen: windows.filter(isOpen),
    motion: rooms.filter(r => r.motionOn),
    attention, waste, scenes,
    energy: { power: hass.states[en.power], today: hass.states[en.today], returned: hass.states[en.returned], gas: hass.states[en.gas] },
  };
}

export const name = (hass, e) => hass.states[e.id] ? fullName(hass, e.id) : e.state?.attributes?.friendly_name || e.reg?.name || e.id;
