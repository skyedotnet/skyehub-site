'use strict';
/* =========================================================
   EverGlow — renderer (talks to the real EverGlow backend
   through the main process; see preload.js)
   ========================================================= */
const EG = window.everglow;
const WEB = !!EG.web; // true in the browser version (web-bridge.js)
if (WEB) document.documentElement.classList.add('web');

// ---------- Helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('eg:' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('eg:' + k, JSON.stringify(v)); },
};
const ms = (t) => (t && t < 1e12 ? t * 1000 : t); // tolerate seconds or millis

const ICON_PATHS = {
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  phoneOff: '<path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-3.3-2.7m-2.7-3.3A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9M23 1 1 23"/>',
  video: '<path d="m23 7-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>',
  videoOff: '<path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.7 0H14a2 2 0 0 1 2 2v3.3l1 1L23 7v10M1 1l22 22"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4M8 22h8"/>',
  micOff: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4M8 22h8M3 3l18 18"/>',
  speaker: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4M12 13.5V7M9 10l3-3 3 3"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  headphonesOff: '<path d="M3 18v-6a9 9 0 0 1 15.4-6.4M21 12v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3zM2 2l20 20"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  leave: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  crown: '<path d="m2 18 2-11 5 5 3-8 3 8 5-5 2 11z"/>',
  userPlus: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M20 8v6M23 11h-6"/>',
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24">${ICON_PATHS[n]}</svg>`;
const LOGO = '<img class="logo-mark" src="assets/logo.webp" alt="">';
// Badge ids the server knows (see BADGE_IDS in the Worker); beta/dev/staff match the phone app's Badge.kt.
const BADGES = {
  staff: 'Staff', dev: 'Developer', beta: 'Beta Tester', partner: 'Partnered Server Owner', moderator: 'Certified Moderator',
  mod_alumni: 'Moderator Alumni', bug_hunter: 'Bug Hunter', gold_bug_hunter: 'Gold Bug Hunter', early_supporter: 'Early Supporter',
  bot_dev: 'Early Bot Developer', events: 'Events Team', bravery: 'Bravery', brilliance: 'Brilliance', balance: 'Balance',
  subscriber: 'Subscriber', sub_1m: 'Subscriber · 1 month', sub_2m: 'Subscriber · 2 months', sub_3m: 'Subscriber · 3 months',
  sub_6m: 'Subscriber · 6 months', sub_9m: 'Subscriber · 9 months', sub_12m: 'Subscriber · 1 year', sub_15m: 'Subscriber · 15 months',
  sub_18m: 'Subscriber · 18 months', sub_24m: 'Subscriber · 2 years', quest: 'Completed a Quest', orbs: 'Orbs', aka: 'Originally known as',
};

// ---------- Settings (local to this computer) ----------
const DEFAULT_SETTINGS = {
  theme: 'mono', startupSound: false, msgSounds: false, voiceSounds: true, desktopNotifs: true, closeToTray: true, volume: 0.7, micId: '', speakerId: '', camId: '',
  reducedMotion: false, density: 'cozy', fontSize: 15,
};
let settings = { ...DEFAULT_SETTINGS, ...store.get('settings', {}) };
const saveSettings = () => store.set('settings', settings);
// 1.3: the click/send/pop sounds are gone; the startup chime and message ping start off.
if (!settings.soundsV2) { Object.assign(settings, { startupSound: false, msgSounds: false, voiceSounds: true, soundsV2: true }); delete settings.uiSounds; saveSettings(); }
// Clean out the old offline demo data from earlier versions.
['servers', 'messages', 'version', 'lastServer', 'lastChannels'].forEach((k) => localStorage.removeItem('eg:' + k));

const THEMES = [
  { id: 'mono', name: 'Mono', p: ['#0a0a0a', '#121212', '#181818', '#f2f2f2', '#e5e5e5', '#8a8a8a'] },
  { id: 'midnight', name: 'Midnight', p: ['#0b0c17', '#12131f', '#181a29', '#ecedf7', '#8b5cf6', '#ec4899'] },
  { id: 'aurora', name: 'Aurora', p: ['#061218', '#0a1a22', '#0f222c', '#e6fbf8', '#2dd4bf', '#818cf8'] },
  { id: 'ember', name: 'Ember', p: ['#130a07', '#1b100c', '#221612', '#fdf0e8', '#f97316', '#facc15'] },
  { id: 'sakura', name: 'Sakura', p: ['#170d14', '#20131c', '#281823', '#fdeef7', '#f472b6', '#c084fc'] },
  { id: 'ocean', name: 'Ocean', p: ['#060c1a', '#0b1427', '#101b33', '#e8f1ff', '#38bdf8', '#6366f1'] },
  { id: 'forest', name: 'Forest', p: ['#07110b', '#0c1910', '#112116', '#ebfbef', '#4ade80', '#a3e635'] },
  { id: 'void', name: 'Void (OLED)', p: ['#000000', '#050505', '#0a0a0b', '#f4f4f5', '#a78bfa', '#f0abfc'] },
  { id: 'daylight', name: 'Daylight', p: ['#e3e5ef', '#eef0f7', '#fbfbfe', '#1c1e2c', '#7c3aed', '#db2777'] },
];

function applyDisplaySettings() {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.classList.toggle('reduced-motion', settings.reducedMotion);
  root.classList.toggle('compact', settings.density === 'compact');
  root.style.setProperty('--fs', settings.fontSize + 'px');
}
function setTheme(id) {
  if (id === settings.theme) return;
  settings.theme = id; saveSettings();
  const apply = () => { document.documentElement.dataset.theme = id; $$('.theme-card').forEach((c) => c.classList.toggle('sel', c.dataset.theme === id)); };
  if (!document.startViewTransition || settings.reducedMotion) apply(); else document.startViewTransition(apply);
  Sound.toggle();
}

// ---------- Sound (synthesised) ----------
const Sound = (() => {
  let ctx, master;
  function init() {
    if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination); }
    master.gain.value = settings.volume;
    if (ctx.state === 'suspended') ctx.resume();
  }
  function voice(freq, at, dur, { type = 'sine', gain = 0.2, attack = 0.01, outs, detune = 0, glideTo } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at); o.detune.value = detune;
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur * 0.6);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); (outs || [master]).forEach((n) => g.connect(n));
    o.start(at); o.stop(at + dur + 0.05);
  }
  function echo(time, fbAmt, cutoff, wetAmt) {
    const d = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
    d.delayTime.value = time; fb.gain.value = fbAmt; lp.type = 'lowpass'; lp.frequency.value = cutoff; wet.gain.value = wetAmt;
    d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(master);
    return d;
  }
  const none = () => {};
  // Custom sounds (assets/sounds/<name>.mp3). Each play uses a fresh copy so sounds can overlap.
  const files = {};
  const file = (name) => files[name] || (files[name] = Object.assign(new Audio(`assets/sounds/${name}.mp3`), { preload: 'auto' }));
  function playFile(name, fallback, { sinkId } = {}) {
    try {
      const a = file(name).cloneNode();
      a.volume = Math.max(0, Math.min(1, settings.volume));
      const go = () => a.play().catch(() => fallback && fallback());
      if (sinkId && a.setSinkId) a.setSinkId(sinkId).then(go, go); else go();
    } catch { fallback && fallback(); }
  }
  const synth = (fn) => () => { try { init(); fn(ctx.currentTime); } catch {} };
  const fromFile = (key, name, fn) => () => { if (key && !settings[key]) return; playFile(name, fn && synth(fn)); };
  return {
    file: playFile,
    startup() { playFile('startup', () => this.startupTune()); },
    startupTune() {
      try {
        init();
        const t = ctx.currentTime + 0.06, fx = echo(0.31, 0.42, 2600, 0.55);
        [87.31, 174.61, 220.0, 261.63, 329.63, 392.0].forEach((f, i) =>
          voice(f, t, 3.4, { type: i === 0 ? 'sine' : 'triangle', gain: i === 0 ? 0.12 : 0.04, attack: 0.9, outs: [master, fx], detune: i % 2 ? 7 : -7 }));
        [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98].forEach((f, i) =>
          voice(f, t + 0.35 + i * 0.09, 1.2, { gain: 0.07, attack: 0.005, outs: [master, fx] }));
        voice(2093.0, t + 1.05, 2.0, { gain: 0.035, outs: [master, fx] });
      } catch {}
    },
    send: none,
    notify: fromFile('msgSounds', 'message', (t) => { voice(880, t, 0.3, { gain: 0.08 }); voice(1318.5, t + 0.11, 0.45, { gain: 0.07 }); }),
    join: fromFile('voiceSounds', 'join', (t) => [392, 523.25, 659.25].forEach((f, i) => voice(f, t + i * 0.08, 0.35, { gain: 0.07, type: 'triangle' }))),
    leave: fromFile('voiceSounds', 'leave', (t) => [659.25, 523.25, 392].forEach((f, i) => voice(f, t + i * 0.08, 0.35, { gain: 0.07, type: 'triangle' }))),
    pop: none,
    toggle: none,
    setVolume(v) { if (master) master.gain.value = v; },
  };
})();

// =========================================================
//  API
// =========================================================
class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function api(method, path, body) {
  const r = await EG.request(method, path, body);
  setOffline(r.status === 0 && r.error === 'offline');
  if (!r.ok) throw new ApiError(r.error || 'Request failed', r.status);
  return r.data;
}
function setOffline(off) {
  const b = $('#net-banner');
  if (!b) return;
  b.hidden = !off;
  b.textContent = "Can't reach EverGlow right now. Retrying…";
}

// =========================================================
//  State
// =========================================================
const S = {
  badges: {},          // userId -> badge ids (fetched when a profile opens)
  badgeNotes: {},      // userId -> { aka: "old name" }
  badgeHidden: {},     // userId -> badges they chose to hide (only known for yourself, or as an admin)
  badgeAdmin: false,   // can this account give out badges?
  me: null,            // ProfileResponse
  friends: [],         // FriendResponse[]
  requests: [],        // FriendRequestResponse[]
  convos: [],          // ConversationSummary[]
  servers: [],         // servers I'm in
  srv: {},             // serverId -> { server, channels, members }
  unread: {},          // userId -> count (from /friends)
  users: {},           // userId -> { id, name, username, pfp, status }
  view: { kind: 'friends', tab: 'online' },
  messages: {},        // conversationId -> DmMessage[] (oldest first)
  hasMore: {},
  loadingOlder: false,
  sock: null,          // { convId, open, retries, timer }
  typing: null,        // { convId, userId, timer }
  filter: '',
  timers: [],
  baselined: false,
};
const meId = () => S.me?.user_id;
const srvLast = store.get('srvChannel', {}); // serverId -> last opened channel id
const isChannelId = (id) => String(id).startsWith('ch_');
const msgPath = (id) => (isChannelId(id) ? `channels/${encodeURIComponent(id)}/messages` : `dm/conversations/${encodeURIComponent(id)}/messages`);
const inThread = () => S.view.kind === 'dm' || S.view.kind === 'channel';
const curServer = () => (S.view.kind === 'channel' ? S.srv[S.view.serverId] : null);
const srvInitials = (name) => String(name).trim().split(/\s+/).map((w) => [...w][0] || '').join('').slice(0, 3) || '?';
const nameOf = (u) => (u?.display_name && u.display_name.trim()) || (u?.username && u.username.trim()) || 'Unknown user';

function cacheUser(id, patch) {
  if (!id) return;
  const prev = S.users[id] || { id, name: 'Unknown user', username: '', pfp: '', status: 'offline' };
  S.users[id] = { ...prev, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined && v !== null && v !== '')) };
}
const user = (id) => S.users[id] || { id, name: 'Unknown user', username: '', pfp: '', status: 'offline' };
const STATUS_LABEL = { online: 'Online', away: 'Away', offline: 'Offline' };
const normStatus = (s) => (s === 'online' ? 'online' : s === 'away' || s === 'idle' ? 'away' : 'offline');

// ---------- Avatars ----------
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const avBg = (hue) => `linear-gradient(135deg, hsl(${hue} 70% 58%), hsl(${(hue + 40) % 360} 70% 46%))`;
const avGray = (hue) => { const l = 30 + ((hue * 37) % 26); return `linear-gradient(135deg, hsl(0 0% ${l + 12}%), hsl(0 0% ${l - 4}%))`; };
const initials = (name) => String(name).trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
function avatar(id, { status = true, cls = '' } = {}) {
  const u = user(id), hue = hash(id) % 360;
  const st = status ? `<span class="st st-${u.status || 'offline'}"></span>` : '';
  const pic = u.pfp ? `<img class="pic" src="${esc(u.pfp)}" alt="">` : '';
  return `<div class="av ${u.pfp ? 'has-pic' : ''} ${cls}" data-user="${esc(id)}" style="--av:${avBg(hue)};--av-gray:${avGray(hue)}">${esc(initials(u.name))}${pic}${st}</div>`;
}
// Broken profile pictures fall back to initials (inline onerror is blocked by the CSP).
document.addEventListener('error', (e) => { if (e.target.matches?.('img.pic')) e.target.remove(); }, true);

// ---------- Markdown-lite ----------
function fmt(text) {
  const slots = [];
  const keep = (html) => `\u0000${slots.push(html) - 1}\u0000`;
  let s = esc(text);
  s = s.replace(/```(?:\w+\n)?([\s\S]+?)```/g, (_, c) => keep(`<pre><code>${c.replace(/^\n|\n$/g, '')}</code></pre>`));
  s = s.replace(/`([^`\n]+)`/g, (_, c) => keep(`<code>${c}</code>`));
  s = s.replace(/(https?:\/\/[^\s<]+)/g, (u) => keep(`<a href="${u}" target="_blank" rel="noreferrer">${u}</a>`));
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/~~([^~]+)~~/g, '<s>$1</s>');
  s = s.replace(/\n/g, '<br>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => slots[i]);
}
const isJumbo = (t) => /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\s|‍|️)+$/u.test(t) && [...t.replace(/\s/g, '')].length <= 8 && !/^[\d#*\s]+$/.test(t);
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
function stamp(ts) {
  const d = new Date(ms(ts)), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return `Today at ${timeFmt.format(d)}`;
  if (d.toDateString() === y.toDateString()) return `Yesterday at ${timeFmt.format(d)}`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' + timeFmt.format(d);
}
const dayLabel = (ts) => new Date(ms(ts)).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

// =========================================================
//  Rendering — shell
// =========================================================
function renderRail() {
  const unreadTotal = Object.values(S.unread).reduce((a, b) => a + b, 0) + S.requests.length;
  const inServer = S.view.kind === 'channel';
  $('#servers').innerHTML = `
    <div class="srv srv-home ${inServer ? '' : 'active'}" data-tip="Direct Messages">
      <span class="srv-pill"></span><button class="srv-btn" data-action="home">${LOGO}</button>
      ${unreadTotal ? `<span class="srv-badge">${unreadTotal > 99 ? '99+' : unreadTotal}</span>` : ''}
    </div>
    <div class="srv-sep"></div>
    ${S.servers.map((sv) => `<div class="srv ${inServer && S.view.serverId === sv.id ? 'active' : ''}" data-tip="${esc(sv.name)}">
      <span class="srv-pill"></span><button class="srv-btn ${sv.icon_url ? 'has-icon' : 'txt'}" data-server="${esc(sv.id)}">${sv.icon_url ? `<img src="${esc(sv.icon_url)}" alt="">` : esc(srvInitials(sv.name))}</button></div>`).join('')}
    <div class="srv srv-add" data-tip="Add a Server"><span class="srv-pill"></span><button class="srv-btn" data-action="add-server">${icon('plus')}</button></div>`;
}

function renderSidebar() {
  if (S.view.kind === 'channel') return renderServerSidebar();
  const head = $('#sidebar-header');
  if (!$('#dm-filter', head)) {
    head.className = 'static';
    head.innerHTML = `<div class="search" style="width:100%">${icon('search')}<input id="dm-filter" placeholder="Find a conversation"></div>`;
    $('#dm-filter').oninput = (e) => { S.filter = e.target.value; renderSidebar(); };
  }
  const q = S.filter.trim().toLowerCase();
  const convos = S.convos.filter((c) => !q || user(c.other_user_id).name.toLowerCase().includes(q) || (c.other_username || '').toLowerCase().includes(q));
  const activeConv = S.view.kind === 'dm' ? S.view.convId : null;
  const list = convos.map((c) => {
    const u = user(c.other_user_id), n = S.unread[c.other_user_id] || 0;
    const preview = c.last_message ? c.last_message : 'No messages yet';
    return `<div class="ch dm ${c.conversation_id === activeConv ? 'active' : ''} ${n ? 'unread' : ''}" data-conv="${esc(c.conversation_id)}" data-other="${esc(c.other_user_id)}">
      ${avatar(c.other_user_id)}<span class="label">${esc(u.name)}<span class="sub">${esc(preview)}</span></span>${n ? `<span class="count">${n > 99 ? '99+' : n}</span>` : ''}</div>`;
  }).join('');
  $('#channel-list').innerHTML = `
    <div class="nav-item ${S.view.kind === 'friends' ? 'active' : ''}" data-action="friends">${icon('users')}<span>Friends</span>${S.requests.length ? `<span class="count">${S.requests.length}</span>` : ''}</div>
    <div class="dm-title"><span>Direct Messages</span><button data-action="new-dm" data-tip="New message">${icon('plus')}</button></div>
    ${list || `<div class="side-empty">${q ? 'No conversations match.' : 'No conversations yet. Add a friend, then say hi!'}</div>`}`;
}

function renderServerSidebar() {
  const d = curServer(), sv = d?.server || S.servers.find((x) => x.id === S.view.serverId);
  const head = $('#sidebar-header');
  head.className = $('.dropdown.srv-menu') ? 'open' : '';
  head.innerHTML = `<span class="name">${esc(sv?.name || '')}</span>${icon('chevron')}`;
  const owner = sv?.owner_id === meId();
  if (!d) { $('#channel-list').innerHTML = '<div class="side-empty">Loading…</div>'; return; }
  const edit = (c) => (owner ? `<button class="ch-edit" data-edit-channel="${esc(c.id)}" data-tip="Edit Channel">${icon('gear')}</button>` : '');
  const text = d.channels.filter((c) => c.type !== 'voice'), voice = d.channels.filter((c) => c.type === 'voice');
  const inVoice = (c) => (d.voice || []).filter((v) => v.channel_id === c.id);
  const speaking = CALL?.speaking || new Set();
  $('#channel-list').innerHTML = `
    <div class="dm-title"><span>Text Channels</span>${owner ? `<button data-action="new-channel" data-tip="Create Channel">${icon('plus')}</button>` : ''}</div>
    ${text.map((c) => `<div class="ch ${c.id === S.view.convId ? 'active' : ''}" data-channel="${esc(c.id)}">${icon('hash')}<span class="label">${esc(c.name)}</span>${edit(c)}</div>`).join('')}
    ${voice.length || owner ? `<div class="dm-title"><span>Voice Channels</span>${owner ? `<button data-action="new-voice" data-tip="Create Voice Channel">${icon('plus')}</button>` : ''}</div>` : ''}
    ${voice.map((c) => `<div class="ch voice ${CALL?.channelId === c.id ? 'connected' : ''}" data-voice="${esc(c.id)}" data-tip="${CALL?.channelId === c.id ? 'Open voice view' : 'Join voice'}">${icon('speaker')}<span class="label">${esc(c.name)}</span>${edit(c)}</div>
      ${inVoice(c).map((v) => `<div class="vc-user ${speaking.has(v.user_id) ? 'speaking' : ''}" data-user="${esc(v.user_id)}">${avatar(v.user_id, { status: false })}<span>${esc(user(v.user_id).name)}</span>${CALL?.channelId === c.id && CALL.cams?.has(v.user_id) ? icon('video', 'vc-muted') : ''}${CALL?.channelId === c.id && CALL.live?.has(v.user_id) ? '<span class="live-tag">LIVE</span>' : ''}${v.muted ? icon('micOff', 'vc-muted') : ''}</div>`).join('')}`).join('')}`;
}

function renderMembers() {
  const show = S.view.kind === 'channel' && settings.showMembers !== false;
  $('#app').classList.toggle('no-members', !show);
  const d = curServer(), box = $('#members');
  if (!d) { box.innerHTML = ''; return; }
  const row = (m) => `<div class="mem ${m.status === 'offline' ? 'offline' : ''}" data-user="${esc(m.user_id)}">${avatar(m.user_id)}
    <div style="min-width:0"><div class="mem-name">${esc(user(m.user_id).name)}${m.is_owner ? `<span class="crown" data-tip="Server Owner">${icon('crown')}</span>` : ''}</div>${m.username ? `<div class="mem-act">@${esc(m.username)}</div>` : ''}</div></div>`;
  const on = d.members.filter((m) => m.status !== 'offline'), off = d.members.filter((m) => m.status === 'offline');
  box.innerHTML = (on.length ? `<div class="mem-group">Online — ${on.length}</div>${on.map(row).join('')}` : '')
    + (off.length ? `<div class="mem-group">Offline — ${off.length}</div>${off.map(row).join('')}` : '');
}

function renderUserPanel() {
  if (!S.me) { $('#user-panel').innerHTML = ''; return; }
  $('#user-panel').innerHTML = `
    <div class="up-me" data-user="${esc(meId())}">${avatar(meId())}<div class="up-names"><div class="up-name">${esc(nameOf(S.me))}</div><div class="up-status">@${esc(S.me.username || '')}</div></div></div>
    <button class="icon-btn gear" data-action="settings" data-tip="User Settings">${icon('gear')}</button>`;
}

function renderView() {
  if (inThread()) renderThread(); else renderFriends();
}

function renderAll() { renderRail(); renderSidebar(); renderUserPanel(); renderMembers(); renderView(); }

// =========================================================
//  Friends page
// =========================================================
function renderFriends(keepAddInput = false) {
  const tab = S.view.tab;
  const online = S.friends.filter((f) => normStatus(f.status) !== 'offline');
  $('#chat-header').innerHTML = `<div class="fr-tabs">
      <div class="ttl">${icon('users')} Friends</div>
      <button class="fr-tab ${tab === 'online' ? 'on' : ''}" data-tab="online">Online</button>
      <button class="fr-tab ${tab === 'all' ? 'on' : ''}" data-tab="all">All</button>
      <button class="fr-tab ${tab === 'pending' ? 'on' : ''}" data-tab="pending">Pending ${S.requests.length ? `<span class="count">${S.requests.length}</span>` : ''}</button>
      <button class="fr-tab add ${tab === 'add' ? 'on' : ''}" data-tab="add">Add Friend</button></div>`;
  if (tab === 'add' && keepAddInput && $('#add-input')) return;
  const view = $('#view');
  if (tab === 'add') {
    view.innerHTML = `<div class="fr-body"><h2 style="margin:4px 0 4px">Add Friend</h2>
      <div style="color:var(--text-muted);font-size:14px">You can add friends with their EverGlow username.</div>
      <form class="add-box" id="add-form"><input id="add-input" placeholder="Enter a username" maxlength="40" autocomplete="off"><button class="btn primary" id="add-btn" disabled>Send Friend Request</button></form>
      <div class="add-msg" id="add-msg"></div></div>`;
    const inp = $('#add-input'), btn = $('#add-btn');
    inp.oninput = () => { btn.disabled = !inp.value.trim(); $('#add-msg').textContent = ''; };
    $('#add-form').onsubmit = (e) => { e.preventDefault(); sendFriendRequest(inp.value.trim().replace(/^@/, '')); };
    setTimeout(() => inp.focus(), 30);
    return;
  }
  if (tab === 'pending') {
    view.innerHTML = `<div class="fr-body">${S.requests.length ? `<div class="fr-label">Incoming — ${S.requests.length}</div>` + S.requests.map((r) => {
      cacheUser(r.user_id, { name: nameOf(r), username: r.username, pfp: r.pfp_url });
      return `<div class="fr-row" data-user="${esc(r.user_id)}">${avatar(r.user_id, { status: false })}
        <div class="fr-info"><div class="fr-name">${esc(nameOf(r))}<small>@${esc(r.username || '')}</small></div><div class="fr-sub">Incoming friend request</div></div>
        <div class="fr-actions"><button class="round-btn ok" data-req-accept="${esc(r.request_id)}" data-tip="Accept">${icon('check')}</button><button class="round-btn no" data-req-decline="${esc(r.request_id)}" data-tip="Decline">${icon('x')}</button></div></div>`;
    }).join('') : emptyState('No pending friend requests.')}</div>`;
    return;
  }
  const list = tab === 'online' ? online : S.friends;
  view.innerHTML = `<div class="fr-body">${list.length ? `<div class="fr-label">${tab === 'online' ? 'Online' : 'All friends'} — ${list.length}</div>` + list.map((f) => {
    const st = normStatus(f.status);
    return `<div class="fr-row" data-friend="${esc(f.user_id)}">${avatar(f.user_id)}
      <div class="fr-info"><div class="fr-name">${esc(nameOf(f))}<small>@${esc(f.username || '')}</small></div><div class="fr-sub">${STATUS_LABEL[st]}</div></div>
      <div class="fr-actions"><button class="round-btn" data-msg="${esc(f.user_id)}" data-tip="Message">${icon('chat')}</button><button class="round-btn" data-call="${esc(f.user_id)}" data-tip="Call">${icon('phone')}</button></div></div>`;
  }).join('') : emptyState(tab === 'online' ? 'No friends are online right now.' : 'No friends yet — add someone by their username.')}</div>`;
}
const emptyState = (t) => `<div class="fr-empty"><img src="assets/logo.webp" alt=""><div>${esc(t)}</div></div>`;

async function sendFriendRequest(username) {
  const msg = $('#add-msg'), btn = $('#add-btn');
  if (!username) return;
  btn.disabled = true;
  try {
    await api('POST', 'friends/request', { username });
    msg.className = 'add-msg ok'; msg.textContent = `Friend request sent to @${username}.`;
    $('#add-input').value = '';
    Sound.pop();
  } catch (e) {
    msg.className = 'add-msg err';
    msg.textContent = ({ 404: 'No user found with that username.', 400: "You can't add yourself.", 409: "You're already friends, or a request is already pending." })[e.status]
      || (e.status === 0 ? "Couldn't reach EverGlow. Check your connection." : "Couldn't send the friend request.");
    btn.disabled = false;
  }
}

async function respondRequest(id, accept) {
  try {
    await api('POST', `friends/requests/${encodeURIComponent(id)}/${accept ? 'accept' : 'decline'}`);
    S.requests = S.requests.filter((r) => r.request_id !== id);
    toast(accept ? 'Friend added' : 'Request declined', icon(accept ? 'check' : 'x'));
    if (accept) await refreshLists();
    renderAll();
  } catch { toast("Couldn't update that request", icon('x')); }
}

// =========================================================
//  Conversations
// =========================================================
async function openWithUser(userId) {
  const c = S.convos.find((x) => x.other_user_id === userId);
  if (c) return openConversation(c.conversation_id, userId);
  try {
    const r = await api('POST', 'dm/start', { otherUserId: userId });
    await refreshLists().catch(() => {});
    openConversation(r.conversationId, userId);
  } catch { toast("Couldn't start that conversation", icon('x')); }
}

async function openConversation(convId, otherId) {
  if (S.view.kind === 'dm' && S.view.convId === convId) return;
  closeSocket(); closePopovers();
  S.view = { kind: 'dm', convId, userId: otherId };
  S.typing = null;
  renderRail(); renderSidebar(); renderMembers(); renderThread(true);
  try {
    await loadLatest(convId);
    if (S.view.convId !== convId) return;
    renderMessages();
    openSocket(convId);
    markRead(convId, otherId);
  } catch (e) {
    if (S.view.convId === convId) $('#messages').innerHTML = `<div class="welcome"><p>Couldn't load messages${e.status === 0 ? ' — you seem to be offline' : ''}.</p></div>`;
  }
}

// Fetches the newest page and merges it into what's cached, so messages that
// arrived while another chat was open show up when you come back.
async function loadLatest(convId) {
  const page = (await api('GET', `${msgPath(convId)}?limit=50`)) || [];
  cacheSenders(page);
  const fresh = page.slice().reverse(), have = S.messages[convId];
  const overlap = have && fresh.some((m) => have.some((x) => x.id === m.id));
  if (!have || !have.length || (!overlap && fresh.length >= 50)) {
    S.messages[convId] = [...fresh, ...(have || []).filter((m) => m.pending || m.failed)];
    S.hasMore[convId] = page.length >= 50;
    return;
  }
  // Anything cached inside this page's time span that the server no longer has was deleted.
  if (fresh.length) {
    const lo = ms(fresh[0].created_at), hi = ms(fresh[fresh.length - 1].created_at), keep = new Set(fresh.map((m) => m.id));
    for (let i = have.length - 1; i >= 0; i--) {
      const x = have[i], t = ms(x.created_at);
      if (!x.pending && !x.failed && t >= lo && t <= hi && !keep.has(x.id)) have.splice(i, 1);
    }
  }
  const ids = new Set(have.map((m) => m.id));
  const added = fresh.filter((m) => !ids.has(m.id));
  if (added.length) { have.push(...added); have.sort((a, b) => ms(a.created_at) - ms(b.created_at)); }
}
// Removes a message from the cache and the screen (deleted here or by someone else).
function removeMessage(convId, id) {
  const list = S.messages[convId];
  const i = list ? list.findIndex((x) => x.id === id) : -1;
  if (i < 0) return;
  const wasLast = i === list.length - 1;
  list.splice(i, 1);
  if (inThread() && S.view.convId === convId) {
    const box = $('#messages'), top = box?.scrollTop ?? 0;
    const atBottom = box && box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    renderMessages(($('#msg-search')?.value || '').trim().toLowerCase());
    if (box && !atBottom) box.scrollTop = top;
  }
  const c = S.convos.find((x) => x.conversation_id === convId);
  if (c && wasLast) { const last = list[list.length - 1]; c.last_message = last ? last.content : ''; renderSidebar(); }
}
async function deleteMessage(id, quick) {
  const convId = S.view.convId, m = (S.messages[convId] || []).find((x) => x.id === id);
  if (!m) return;
  if (m.failed) return removeMessage(convId, id);
  if (!quick && !(await confirmModal({ title: 'Delete message?', body: `Are you sure you want to delete this message?<span class="del-preview">${msgHTML(m, false, true)}</span><small class="del-tip">Tip: hold Shift when you click the bin to delete straight away.</small>`, confirm: 'Delete' }))) return;
  try {
    await api('POST', `${msgPath(convId)}/${encodeURIComponent(id)}/delete`);
    removeMessage(convId, id);
  } catch (e) {
    if (e.status === 404 && /message not found/i.test(e.message)) return removeMessage(convId, id);
    toast(e.status === 404 ? 'Deleting needs the updated EverGlow server code' : e.status === 0 ? "Couldn't reach EverGlow" : esc(e.message), icon('x'));
  }
}
function cacheSenders(list) {
  for (const m of list) {
    if (m.sender_display_name || m.sender_username) cacheUser(m.sender_id, { name: (m.sender_display_name || '').trim() || m.sender_username, username: m.sender_username, pfp: m.sender_pfp_url });
  }
}

// ---------- Servers ----------
async function refreshServers() {
  try {
    S.servers = (await api('GET', 'servers')) || [];
    S.serversMissing = false;
  } catch (e) {
    // The backend hasn't been updated with server support yet.
    if (e.status === 404) { S.servers = []; S.serversMissing = true; return; }
    throw e;
  }
  for (const id of Object.keys(S.srv)) if (!S.servers.some((x) => x.id === id)) delete S.srv[id];
  if (CALL?.kind === 'voice' && !S.servers.some((x) => x.id === CALL.serverId)) endCall(true);
  if (S.view.kind === 'channel' && !S.servers.some((x) => x.id === S.view.serverId)) leaveServerView("You're no longer in that server");
}
async function refreshServer(serverId) {
  try {
    const d = await api('GET', `servers/${encodeURIComponent(serverId)}`);
    for (const m of d.members) cacheUser(m.user_id, { name: nameOf(m), username: m.username, pfp: m.pfp_url, status: m.status });
    if (CALL?.kind === 'voice' && CALL.serverId === serverId && CALL.call) {
      const mine = d.voice?.find((v) => v.user_id === meId());
      if (mine) mine.muted = !micOn() || CALL.deaf;
    }
    S.srv[serverId] = d;
    if (CALL?.kind === 'voice' && CALL.serverId === serverId && !d.channels.some((c) => c.id === CALL.channelId)) { endCall(); toast('That voice channel was deleted', icon('speaker')); }
    const i = S.servers.findIndex((x) => x.id === serverId);
    if (i >= 0) S.servers[i] = d.server;
    return d;
  } catch (e) {
    if (e.status === 404) {
      S.servers = S.servers.filter((x) => x.id !== serverId); delete S.srv[serverId];
      if (S.view.kind === 'channel' && S.view.serverId === serverId) leaveServerView('That server was deleted or you were removed');
      else renderRail();
    }
    throw e;
  }
}
function leaveServerView(note) {
  if (CALL?.kind === 'voice' && CALL.serverId === S.view.serverId) endCall(true);
  closeSocket(); closePopovers();
  S.view = { kind: 'friends', tab: 'online' };
  renderAll();
  if (note) toast(esc(note), icon('leave'));
}
async function openServer(serverId) {
  closePopovers();
  let d = S.srv[serverId];
  if (!d) {
    S.view = { kind: 'channel', serverId, convId: null };
    closeSocket(); renderRail(); renderSidebar(); renderMembers();
    $('#chat-header').innerHTML = ''; $('#view').innerHTML = '<div class="fr-empty"><div>Loading…</div></div>';
    try { d = await refreshServer(serverId); } catch { return; }
  }
  const text = d.channels.filter((c) => c.type !== 'voice');
  const ch = text.find((c) => c.id === srvLast[serverId]) || text[0];
  if (ch) openChannel(serverId, ch.id, true);
}
async function openChannel(serverId, channelId, force) {
  if (!force && S.view.kind === 'channel' && S.view.convId === channelId) return;
  closeSocket(); closePopovers();
  S.view = { kind: 'channel', serverId, convId: channelId };
  srvLast[serverId] = channelId; store.set('srvChannel', srvLast);
  S.typing = null;
  renderRail(); renderSidebar(); renderMembers(); renderThread(true);
  try {
    await loadLatest(channelId);
    if (S.view.convId !== channelId) return;
    renderMessages();
    openSocket(channelId);
  } catch (e) {
    if (S.view.convId === channelId) $('#messages').innerHTML = `<div class="welcome"><p>Couldn't load messages${e.status === 0 ? ' — you seem to be offline' : ''}.</p></div>`;
  }
}

let readTimer = null;
function markRead(convId, otherId) {
  clearTimeout(readTimer);
  readTimer = setTimeout(async () => {
    try { await api('POST', `dm/conversations/${encodeURIComponent(convId)}/read`); } catch {}
    S.unread[otherId] = 0; renderRail(); renderSidebar();
  }, 300);
}

// ---------- Live socket ----------
function openSocket(convId) {
  S.sock = { convId, open: false, retries: 0, timer: null };
  EG.wsOpen(convId);
}
function closeSocket() {
  if (!S.sock) return;
  clearTimeout(S.sock.timer);
  EG.wsClose(S.sock.convId);
  S.sock = null;
}
EG.onWsEvent(({ conversationId, type, data }) => {
  const sock = S.sock;
  if (!sock || sock.convId !== conversationId) return;
  if (type === 'open') { sock.open = true; sock.retries = 0; return; }
  if (type === 'close') {
    sock.open = false;
    const delay = Math.min(10000, 1000 * 2 ** sock.retries++);
    sock.timer = setTimeout(() => { if (S.sock === sock) EG.wsOpen(conversationId); }, delay);
    return;
  }
  if (type === 'frame' && data) {
    if (data.type === 'message' && data.message) receiveMessage(data.message);
    if (data.type === 'delete' && data.messageId) removeMessage(conversationId, data.messageId);
    if (data.type === 'typing' && data.userId && data.userId !== meId()) showTyping(conversationId, data.userId);
    if (data.type === 'group') refreshGroupView();
  }
});

function receiveMessage(m) {
  const convId = m.conversation_id;
  const list = (S.messages[convId] ||= []);
  if (list.some((x) => x.id === m.id)) return;
  const mine = m.sender_id === meId();
  const pendingIdx = mine ? list.findIndex((x) => x.pending && x.content === m.content) : -1;
  if (pendingIdx >= 0) {
    const tmp = list[pendingIdx];
    clearTimeout(tmp.timer);
    list[pendingIdx] = m;
    $(`.msg[data-id="${tmp.id}"]`)?.replaceWith(el(msgHTML(m, isCont(list, pendingIdx))));
  } else {
    list.push(m);
    if (inThread() && S.view.convId === convId) appendMessage(m);
    if (isChannelId(convId) && !S.users[m.sender_id] && S.view.serverId) refreshServer(S.view.serverId).then(() => renderMessages()).catch(() => {});
  }
  if (!mine && S.typing?.userId === m.sender_id) hideTyping();
  bumpConvo(convId, m);
  if (!mine && S.view.kind === 'dm' && S.view.convId === convId && document.hasFocus()) { Sound.pop(); markRead(convId, m.sender_id); }
}

function bumpConvo(convId, m) {
  const c = S.convos.find((x) => x.conversation_id === convId);
  if (!c) return;
  c.last_message = m.content; c.last_message_at = m.created_at;
  S.convos.sort((a, b) => (b.last_message_at || 0) - (a.last_message_at || 0));
  renderSidebar();
}

// ---------- Sending ----------
async function sendMessage(text) {
  text = text.trim();
  if (!text || !inThread()) return;
  const convId = S.view.convId;
  const tmp = { id: 'tmp-' + uid(), conversation_id: convId, sender_id: meId(), content: text, created_at: Date.now(), pending: true };
  const list = (S.messages[convId] ||= []);
  list.push(tmp); appendMessage(tmp); Sound.send();

  if (S.sock?.open && S.sock.convId === convId && await EG.wsSend(convId, { type: 'send', content: text })) {
    // The Worker echoes the saved message back over the socket. If that never
    // arrives, check the server before calling it failed.
    tmp.timer = setTimeout(() => reconcile(convId, tmp), 8000);
    return;
  }
  try {
    const saved = await api('POST', msgPath(convId), { content: text });
    receiveMessage(saved);
  } catch { markFailed(convId, tmp); }
}

async function reconcile(convId, tmp) {
  if (!tmp.pending) return;
  try {
    const page = await api('GET', `${msgPath(convId)}?limit=20`);
    const hit = (page || []).find((m) => m.sender_id === meId() && m.content === tmp.content && ms(m.created_at) >= tmp.created_at - 60000);
    if (hit) return receiveMessage(hit);
  } catch {}
  markFailed(convId, tmp);
}
function markFailed(convId, tmp) {
  tmp.pending = false; tmp.failed = true;
  const list = S.messages[convId] || [], i = list.indexOf(tmp);
  $(`.msg[data-id="${tmp.id}"]`)?.replaceWith(el(msgHTML(tmp, isCont(list, i))));
}
function retryMessage(id) {
  const convId = S.view.convId, list = S.messages[convId] || [];
  const i = list.findIndex((m) => m.id === id);
  if (i < 0) return;
  const [m] = list.splice(i, 1);
  $(`.msg[data-id="${id}"]`)?.remove();
  sendMessage(m.content);
}

// ---------- Typing ----------
let lastTypingSent = 0;
function onComposerInput() {
  autosize();
  if (!S.sock?.open || !$('#input').value) return;
  const now = Date.now();
  if (now - lastTypingSent > 2000) { lastTypingSent = now; EG.wsSend(S.sock.convId, { type: 'typing' }); }
}
function showTyping(convId, userId) {
  if (S.typing) clearTimeout(S.typing.timer);
  S.typing = { convId, userId, timer: setTimeout(hideTyping, 3000) };
  renderTyping();
}
function hideTyping() { if (S.typing) clearTimeout(S.typing.timer); S.typing = null; renderTyping(); }
function renderTyping() {
  const t = $('#typing');
  if (!t) return;
  t.innerHTML = S.typing && S.view.convId === S.typing.convId
    ? `<span class="show"><span class="dots"><i></i><i></i><i></i></span><span><b>${esc(user(S.typing.userId).name)}</b> is typing…</span></span>` : '';
}

// =========================================================
//  Thread view
// =========================================================
function threadInfo() {
  if (S.view.kind === 'channel') {
    const c = curServer()?.channels.find((x) => x.id === S.view.convId);
    return { channel: true, name: c ? c.name : '', placeholder: `Message #${c ? c.name : ''}` };
  }
  const u = user(S.view.userId);
  return { channel: false, name: u.name, placeholder: `Message @${u.name}`, u };
}
function renderThread(loading = false) {
  const { convId, userId } = S.view, info = threadInfo(), u = info.u;
  $('#chat-header').innerHTML = info.channel ? `
    <div class="ch-title">${icon('hash')}<span>${esc(info.name)}</span></div>
    <div class="ch-topic">${esc(curServer()?.server.name || '')}</div>
    <div class="header-actions">
      <button class="icon-btn ${settings.showMembers !== false ? 'on' : ''}" data-action="toggle-members" data-tip="Member List">${icon('users')}</button>
      <div class="search">${icon('search')}<input id="msg-search" placeholder="Search"></div>
    </div>` : `
    <div class="ch-title">${avatar(userId, { cls: 'hdr-av' })}<span>${esc(u.name)}</span></div>
    <div class="ch-status">${esc(STATUS_LABEL[u.status] || 'Offline')}${u.username ? ` · @${esc(u.username)}` : ''}</div>
    <div class="header-actions">
      <button class="icon-btn" data-call="${esc(userId)}" data-tip="Start a call">${icon('phone')}</button>
      <div class="search">${icon('search')}<input id="msg-search" placeholder="Search"></div>
    </div>`;
  $('#msg-search').oninput = (e) => renderMessages(e.target.value.trim().toLowerCase());
  $('#view').innerHTML = `
    <div id="messages"></div>
    <div id="typing"></div>
    <form id="composer" autocomplete="off">
      <div class="composer-box">
        <textarea id="input" rows="1" maxlength="2000" placeholder="${esc(info.placeholder)}"></textarea>
        <button type="button" class="cmp-btn" id="cmp-emoji" data-tip="Emoji">${icon('smile')}</button>
        <button type="submit" class="cmp-btn send" id="cmp-send" data-tip="Send">${icon('send')}</button>
      </div>
    </form>`;
  const input = $('#input');
  input.addEventListener('input', onComposerInput);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitComposer(); } });
  $('#composer').addEventListener('submit', (e) => { e.preventDefault(); submitComposer(); });
  $('#cmp-emoji').onclick = (e) => { e.stopPropagation(); toggleEmojiPicker(); };
  $('#messages').addEventListener('scroll', onMessagesScroll);
  if (loading && !S.messages[convId]) $('#messages').innerHTML = '<div class="load-older">Loading messages…</div>';
  else renderMessages();
  renderTyping();
  input.focus();
}
function submitComposer() { const i = $('#input'); sendMessage(i.value); i.value = ''; autosize(); }
function autosize() { const i = $('#input'); if (!i) return; i.style.height = 'auto'; i.style.height = Math.min(i.scrollHeight, 200) + 'px'; $('#cmp-send').classList.toggle('ready', !!i.value.trim()); }

const sameDay = (a, b) => new Date(ms(a)).toDateString() === new Date(ms(b)).toDateString();
const isCont = (list, i) => {
  const m = list[i], p = list[i - 1];
  return !!p && p.sender_id === m.sender_id && ms(m.created_at) - ms(p.created_at) < 7 * 60e3 && sameDay(p.created_at, m.created_at);
};

function canDelete(m) {
  if (m.pending) return false;
  if (m.failed || m.sender_id === meId()) return true;
  return isChannelId(m.conversation_id) && S.srv[S.view.serverId]?.server.owner_id === meId();
}
function msgHTML(m, cont, preview) {
  const u = user(m.sender_id);
  const state = m.pending ? 'pending' : m.failed ? 'failed' : '';
  const tools = !preview && canDelete(m) ? `<div class="msg-tools"><button class="mt-btn danger" data-del="${esc(m.id)}" data-tip="Delete">${icon('trash')}</button></div>` : '';
  return `<div class="msg ${cont ? 'cont' : ''} ${state}" data-id="${esc(m.id)}">${tools}
    ${cont ? `<div class="gutter">${timeFmt.format(new Date(ms(m.created_at)))}</div>` : avatar(m.sender_id, { status: false })}
    <div class="msg-main">
      ${cont ? '' : `<div class="msg-head"><span class="msg-author" data-user="${esc(m.sender_id)}">${esc(u.name)}</span><span class="msg-time">${stamp(m.created_at)}</span></div>`}
      <div class="msg-body ${isJumbo(m.content) ? 'jumbo' : ''}">${fmt(m.content)}</div>
      ${m.failed ? `<span class="retry" data-retry="${esc(m.id)}">Couldn't send — click to retry</span>` : ''}
    </div></div>`;
}

function renderMessages(query = '') {
  const box = $('#messages');
  if (!box || !inThread()) return;
  const { convId, userId } = S.view, info = threadInfo();
  let list = S.messages[convId] || [];
  if (query) list = list.filter((m) => m.content.toLowerCase().includes(query));
  let html = '';
  if (query) html = list.length ? '' : `<div class="welcome"><p>No loaded messages match “${esc(query)}”.</p></div>`;
  else if (S.hasMore[convId]) html = '<div class="load-older">Scroll up for older messages</div>';
  else if (info.channel) html = `<div class="welcome"><div class="welcome-icon">${icon('hash')}</div><h2>Welcome to #${esc(info.name)}!</h2><p>This is the start of the #${esc(info.name)} channel.</p></div>`;
  else html = `<div class="welcome">${avatar(userId, { cls: 'big' })}<h2>${esc(info.name)}</h2><p>This is the beginning of your direct message history with <b>${esc(info.name)}</b>.</p></div>`;
  let prevDay = null;
  list.forEach((m, i) => {
    const day = new Date(ms(m.created_at)).toDateString();
    if (day !== prevDay) { html += `<div class="day">${dayLabel(m.created_at)}</div>`; prevDay = day; }
    html += msgHTML(m, !query && isCont(list, i));
  });
  box.innerHTML = html;
  box.scrollTop = box.scrollHeight;
}

function appendMessage(m) {
  const box = $('#messages');
  if (!box || box.querySelector('.load-older:only-child')) return renderMessages();
  const list = S.messages[S.view.convId] || [], i = list.indexOf(m);
  const prev = list[i - 1];
  if (!prev || !sameDay(prev.created_at, m.created_at)) box.insertAdjacentHTML('beforeend', `<div class="day">${dayLabel(m.created_at)}</div>`);
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
  const node = el(msgHTML(m, isCont(list, i)));
  node.classList.add('anim');
  box.appendChild(node);
  if (nearBottom || m.sender_id === meId()) box.scrollTop = box.scrollHeight;
}

async function onMessagesScroll(e) {
  const box = e.target, { convId } = S.view;
  if (box.scrollTop > 80 || S.loadingOlder || !S.hasMore[convId] || $('#msg-search')?.value) return;
  const list = S.messages[convId] || [];
  const oldest = list.find((m) => !m.pending && !m.failed);
  if (!oldest) return;
  S.loadingOlder = true;
  try {
    const page = await api('GET', `${msgPath(convId)}?before=${encodeURIComponent(oldest.created_at)}&limit=50`);
    cacheSenders(page || []);
    if (S.view.convId !== convId) return;
    const older = (page || []).slice().reverse().filter((m) => !list.some((x) => x.id === m.id));
    S.hasMore[convId] = (page || []).length >= 50;
    list.unshift(...older);
    const fromBottom = box.scrollHeight - box.scrollTop;
    renderMessages();
    box.scrollTop = box.scrollHeight - fromBottom;
  } catch {} finally { S.loadingOlder = false; }
}

// =========================================================
//  Sync loop: friends, conversations, requests, presence
// =========================================================
async function refreshLists() {
  const [friends, convos] = await Promise.all([api('GET', 'friends'), api('GET', 'dm/conversations')]);
  const prevUnread = S.unread;
  S.friends = friends || [];
  S.unread = {};
  for (const f of S.friends) {
    S.unread[f.user_id] = f.unreadCount || 0;
    cacheUser(f.user_id, { name: nameOf(f), username: f.username, pfp: f.pfp_url, status: normStatus(f.status) });
  }
  S.convos = (convos || []).slice().sort((a, b) => (b.last_message_at || 0) - (a.last_message_at || 0));
  for (const c of S.convos) cacheUser(c.other_user_id, { name: (c.other_display_name || '').trim() || c.other_username || undefined, username: c.other_username, pfp: c.other_pfp_url });
  if (S.baselined) notifyNewMessages(prevUnread);
  S.baselined = true;
}

function notifyNewMessages(prev) {
  for (const [userId, count] of Object.entries(S.unread)) {
    if (count <= (prev[userId] || 0)) continue;
    const c = S.convos.find((x) => x.other_user_id === userId);
    const viewing = S.view.kind === 'dm' && S.view.userId === userId;
    if (viewing && document.hasFocus()) { if (c) markRead(c.conversation_id, userId); continue; }
    const name = user(userId).name, body = c?.last_message || 'Sent you a message';
    const extra = count - (prev[userId] || 0);
    Sound.notify();
    if (settings.desktopNotifs) EG.notify(name, extra > 1 ? `${body}  (+${extra - 1} more)` : body, c?.conversation_id || '');
    else toast(`<div><b>${esc(name)}</b><small>${esc(body)}</small></div>`, avatar(userId, { status: false }), () => c && openConversation(c.conversation_id, userId));
  }
}

async function refreshRequests(notify = true) {
  const before = new Set(S.requests.map((r) => r.request_id));
  S.requests = (await api('GET', 'friends/requests')) || [];
  for (const r of S.requests) cacheUser(r.user_id, { name: nameOf(r), username: r.username, pfp: r.pfp_url });
  const fresh = S.requests.filter((r) => !before.has(r.request_id));
  if (notify && fresh.length) {
    Sound.notify();
    const who = nameOf(fresh[0]);
    const body = fresh.length > 1 ? `${who} and ${fresh.length - 1} other${fresh.length > 2 ? 's' : ''} want to be friends` : `${who} wants to be friends`;
    if (settings.desktopNotifs) EG.notify('New friend request', body, 'requests');
    else toast(`<b>${esc(who)}</b> sent you a friend request`, icon('userPlus'), showRequests);
  }
}

function showRequests() { closeSocket(); S.view = { kind: 'friends', tab: 'pending' }; renderAll(); }

async function tick() {
  try {
    await Promise.all([refreshLists(), refreshRequests(), refreshServers().catch(() => {}), S.view.kind === 'channel' && S.view.serverId ? refreshServer(S.view.serverId).catch(() => {}) : null]);
    renderRail(); renderSidebar();
    renderMembers();
    if (S.view.kind === 'friends') renderFriends(true);
    else if (S.view.kind === 'dm') { const h = $('.ch-status'); const u = user(S.view.userId); if (h) h.textContent = `${STATUS_LABEL[u.status] || 'Offline'}${u.username ? ` · @${u.username}` : ''}`; }
  } catch {}
}

function startLoops() {
  stopLoops();
  const every = (fn, msec) => S.timers.push(setInterval(fn, msec));
  const beat = () => { if (!document.hidden) api('POST', 'presence/heartbeat').catch(() => {}); };
  beat();
  every(beat, 20000);
  every(tick, 5000);
}
function stopLoops() { S.timers.forEach(clearInterval); S.timers = []; }

// =========================================================
//  Calls (Stream Video — same service + call ids as the Android app)
// =========================================================
// ---- Voice & video devices -------------------------------------------
// Lists microphones, speakers and cameras. Windows' own "default"/"communications"
// entries are left out; an empty id means "use the Windows default".
async function listDevices(askedOnce) {
  let all = [];
  try { all = await navigator.mediaDevices.enumerateDevices(); } catch {}
  if (!askedOnce && all.length && !all.some((d) => d.label)) {
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach((t) => t.stop()); return listDevices(true); } catch {}
  }
  const of = (kind) => all.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
  return { mic: of('audioinput'), speaker: of('audiooutput'), cam: of('videoinput') };
}
const deviceOk = (list, id) => !!id && list.some((d) => d.deviceId === id);
// Points a call at the devices picked in Settings (falls back to the default if one was unplugged).
async function applyCallDevices(call) {
  if (!call) return;
  const d = await listDevices(true);
  try { await call.microphone.select(deviceOk(d.mic, settings.micId) ? settings.micId : undefined); } catch (e) { console.warn('mic select', e && e.message); }
  try { call.speaker.select(deviceOk(d.speaker, settings.speakerId) ? settings.speakerId : ''); } catch (e) { console.warn('speaker select', e && e.message); }
  try { await call.camera.select(deviceOk(d.cam, settings.camId) ? settings.camId : undefined); } catch (e) { console.warn('camera select', e && e.message); }
}

let CALL = null;
// One call at a time: a DM call (kind 'dm') or a server voice channel (kind 'voice').
async function startCall(userId) {
  if (CALL && CALL.kind === 'dm' && CALL.friendId === userId) return showCallView();
  if (CALL) await endCall(true);
  const friend = user(userId);
  return connectCall({
    kind: 'dm', friendId: userId, title: friend.name, headIcon: 'phone',
    waitText: `Waiting for ${friend.name} to join. They join by calling you from EverGlow too.`,
    callIdFor: (me) => [me, userId].sort().join('_'),
  });
}

async function joinVoice(serverId, channelId) {
  if (CALL && CALL.kind === 'voice' && CALL.channelId === channelId) return showCallView();
  const ch = S.srv[serverId]?.channels.find((c) => c.id === channelId);
  if (!ch) return;
  if (CALL) await endCall(true);
  try {
    const r = await api('POST', `channels/${encodeURIComponent(channelId)}/voice/join`, { muted: false });
    if (S.srv[serverId]) S.srv[serverId].voice = r.voice;
    renderSidebar();
  } catch (e) { return toast(e.status === 0 ? "Couldn't reach EverGlow" : esc(e.message), icon('x')); }
  return connectCall({
    kind: 'voice', serverId, channelId, title: ch.name, headIcon: 'speaker', minimized: true,
    waitText: "No one else is here yet. Others can join from this server's channel list.",
    callIdFor: () => channelId,
  });
}

async function connectCall(opts) {
  if (!window.EGStream) return toast('Calling isn’t available in this build', icon('x'));
  const session = { ...opts, tiles: new Map(), subs: [], speaking: new Set(), deaf: false, remoteCount: 0, state: 'Connecting…' };
  CALL = session;
  $('#call-root').innerHTML = `<div class="call ${opts.minimized ? 'hidden' : ''}">
      <div class="call-top">${icon(opts.headIcon)} ${esc(opts.title)} <small id="call-state">Connecting…</small>
        <button class="call-min" id="call-min" data-tip="Minimize">${icon('minimize')}</button></div>
      <div class="call-grid" id="call-grid"></div>
      <div class="call-wait" id="call-wait">${esc(opts.waitText)}</div>
      <div class="call-bar">
        <button id="call-mic" data-tip="Mute">${icon('mic')}</button>
        <button id="call-deaf" data-tip="Deafen">${icon('headphones')}</button>
        <button id="call-cam" class="off" data-tip="Turn on camera">${icon('videoOff')}</button>
        <button id="call-screen" data-tip="Share your screen">${icon('screen')}</button>
        <button id="call-end" class="hang" data-tip="Leave call">${icon('phoneOff')}</button>
      </div></div>`;
  $('#call-end').onclick = () => endCall();
  $('#call-min').onclick = () => hideCallView();
  $('#call-mic').onclick = () => toggleMic();
  $('#call-deaf').onclick = () => toggleDeafen();
  $('#call-cam').onclick = () => toggleCam();
  $('#call-screen').onclick = () => toggleScreen();
  // Double-click any video to make it fill the screen.
  $('#call-grid').ondblclick = (e) => { const tile = e.target.closest('.tile'); if (!tile) return; document.fullscreenElement ? document.exitFullscreen() : tile.requestFullscreen?.().catch(() => {}); };
  renderVoicePanel();
  try {
    const t = await api('POST', 'call/token');
    const client = new window.EGStream.StreamVideoClient({ apiKey: t.apiKey, user: { id: t.userId }, token: t.token });
    const call = client.call('default', opts.callIdFor(t.userId));
    Object.assign(session, { client, call, callId: opts.callIdFor(t.userId) });
    if (CALL !== session) return cleanupCall(session);
    await call.join({ create: true });
    if (CALL !== session) return cleanupCall(session);
    try { await call.camera.disable(); } catch {}
    await applyCallDevices(call);
    try { await call.microphone.enable(); } catch {}
    session.state = 'Connected';
    $('#call-state').textContent = 'Connected';
    renderVoicePanel();
    Sound.join();
    session.subs.push(call.state.participants$.subscribe(renderTiles));
    if (session.kind === 'dm') afterCallJoin(session);
    if (session.kind === 'voice') session.beat = setInterval(() => voiceBeat(), 20000);
    syncCallButtons();
  } catch (e) {
    console.error('call failed:', e && e.message);
    if (CALL === session) {
      let why = (e && e.message) || String(e || '');
      try { const j = JSON.parse(why); why = [j.code, j.message].filter((x) => x != null && x !== '').join(': ') || why; } catch {}
      why = why.slice(0, 160);
      toast(e instanceof ApiError ? `Couldn't get a call token from EverGlow${why ? ` (${esc(why)})` : ''}` : `Couldn't connect the call${why ? ` (${esc(why)})` : ''}`, icon('phoneOff'));
      endCall(true);
    }
  }
}

const micOn = () => CALL?.call?.microphone.state.status === 'enabled';
const camOn = () => CALL?.call?.camera.state.status === 'enabled';
const shareOn = () => CALL?.call?.screenShare?.state.status === 'enabled';
function syncCallButtons() {
  if (!CALL) return;
  const set = (sel, on, iconOn, iconOff, tipOn, tipOff) => $$(sel).forEach((b) => { b.classList.toggle('off', !on); b.innerHTML = icon(on ? iconOn : iconOff); b.dataset.tip = on ? tipOn : tipOff; });
  set('#call-mic, #vp-mic', micOn() && !CALL.deaf, 'mic', 'micOff', 'Mute', 'Unmute');
  set('#call-deaf, #vp-deaf', !CALL.deaf, 'headphones', 'headphonesOff', 'Deafen', 'Undeafen');
  set('#call-cam', camOn(), 'video', 'videoOff', 'Turn off camera', 'Turn on camera');
  $$('#vp-cam').forEach((b) => { b.classList.toggle('on', camOn()); b.innerHTML = icon(camOn() ? 'video' : 'videoOff'); b.dataset.tip = camOn() ? 'Turn off camera' : 'Turn on camera'; });
  $$('#call-screen, #vp-screen').forEach((b) => { b.classList.toggle('on', shareOn()); b.dataset.tip = shareOn() ? 'Stop sharing' : 'Share your screen'; });
}
async function toggleMic() {
  if (!CALL?.call) return;
  try {
    if (CALL.deaf) { CALL.deaf = false; applyDeafen(); await CALL.call.microphone.enable(); }
    else await CALL.call.microphone.toggle();
  } catch { toast("Couldn't use your microphone", icon('micOff')); }
  Sound.toggle(); syncCallButtons(); voiceBeat();
}
async function toggleDeafen() {
  if (!CALL?.call) return;
  CALL.deaf = !CALL.deaf;
  applyDeafen();
  try { if (CALL.deaf) await CALL.call.microphone.disable(); else await CALL.call.microphone.enable(); } catch {}
  Sound.toggle(); syncCallButtons(); voiceBeat();
}
function applyDeafen() { $$('#call-grid audio').forEach((a) => (a.muted = !!CALL?.deaf)); }
async function toggleCam() {
  if (!CALL?.call) return;
  try { await CALL.call.camera.toggle(); } catch { toast("Couldn't use your camera", icon('videoOff')); }
  syncCallButtons();
  if (camOn()) showCallView();
}
// ---- Screen sharing ----------------------------------------------------
function screenPicker() {
  return new Promise(async (resolve) => {
    let choice = null, sources = [];
    const node = el(`<div class="modal sp-modal"><button class="icon-btn x" data-close>${icon('x')}</button>
      <h2>Share your screen</h2>
      <div class="seg sp-seg"><button type="button" data-k="screen" class="on">Screens</button><button type="button" data-k="window">Windows</button></div>
      <div class="sp-grid"><div class="side-empty">Loading…</div></div>
      <label class="sp-audio"><input type="checkbox" id="sp-audio"> Share computer sound <small>(people in the call may hear themselves)</small></label>
      <div class="btn-row"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" id="sp-go" disabled>Go Live</button></div></div>`);
    const { close } = openModal(node, { onClose: () => resolve(choice) });
    $$('[data-close]', node).forEach((b) => (b.onclick = close));
    let kind = 'screen', picked = null;
    const draw = () => {
      const list = sources.filter((s) => (kind === 'screen') === s.screen);
      $('.sp-grid', node).innerHTML = list.length ? list.map((s) => `<button type="button" class="sp-item ${picked === s.id ? 'sel' : ''}" data-id="${esc(s.id)}"><img src="${s.thumb}" alt=""><span>${esc(s.name)}</span></button>`).join('') : `<div class="side-empty">No ${kind === 'screen' ? 'screens' : 'windows'} to share</div>`;
      $('#sp-go', node).disabled = !picked;
    };
    $('.sp-seg', node).onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; $$('.sp-seg button', node).forEach((x) => x.classList.toggle('on', x === b)); draw(); };
    $('.sp-grid', node).onclick = (e) => { const b = e.target.closest('[data-id]'); if (!b) return; picked = b.dataset.id; draw(); };
    $('.sp-grid', node).ondblclick = (e) => { if (e.target.closest('[data-id]')) $('#sp-go', node).click(); };
    $('#sp-go', node).onclick = () => { if (!picked) return; choice = { id: picked, audio: $('#sp-audio', node).checked }; close(); };
    try { sources = (await EG.screenSources()) || []; } catch { sources = []; }
    const screens = sources.filter((s) => s.screen);
    if (screens.length === 1) picked = screens[0].id;
    draw();
  });
}
async function toggleScreen() {
  if (!CALL?.call) return;
  const ss = CALL.call.screenShare;
  if (!ss) return toast("Screen sharing isn't available in this build", icon('x'));
  if (shareOn()) { try { await ss.disable(); } catch {} return syncCallButtons(); }
  const choice = WEB ? { audio: true } : await screenPicker();
  if (!choice || !CALL?.call) return;
  EG.screenChoose(choice);
  try {
    try { if (choice.audio) await ss.enableScreenShareAudio?.(); else await ss.disableScreenShareAudio?.(); } catch {}
    try { ss.setSettings?.({ maxFramerate: 30, maxBitrate: 3000000 }); } catch {}
    await ss.enable();
    showCallView();
  } catch (e) {
    console.warn('screen share failed:', e && e.message);
    if (!/permission|denied|abort/i.test(String(e && e.message))) toast("Couldn't share your screen", icon('x'));
  }
  EG.screenChoose(null);
  syncCallButtons();
}

function voiceBeat() {
  if (CALL?.kind !== 'voice') return;
  const muted = !micOn() || CALL.deaf;
  api('POST', `channels/${encodeURIComponent(CALL.channelId)}/voice/heartbeat`, { muted }).catch(() => {});
  const v = S.srv[CALL.serverId]?.voice?.find((x) => x.user_id === meId());
  if (v && v.muted !== muted) { v.muted = muted; renderSidebar(); }
}
function showCallView() { $('.call')?.classList.remove('hidden'); renderVoicePanel(); }
function hideCallView() { $('.call')?.classList.add('hidden'); renderVoicePanel(); }

// A camera only counts when it is actually sending: the calling service can keep an old,
// ended stream around after someone turns their camera off.
function hasLiveVideo(p) {
  if (!p.videoStream) return false;
  if (Array.isArray(p.publishedTracks) && !p.publishedTracks.includes(2)) return false; // 2 = video
  const tracks = p.videoStream.getVideoTracks ? p.videoStream.getVideoTracks() : [];
  return !tracks.length || tracks.some((t) => t.readyState === 'live' && t.enabled !== false);
}
// The calling service can list one person several times: each time their connection drops and
// rejoins it adds a new entry, and the old ones linger for a while. Keep one per person: the
// entry that is actually sending something, else the newest.
function onePerPerson(participants) {
  const ms = (p) => { const j = p.joinedAt; return j ? (j.seconds ? Number(j.seconds) * 1000 + (j.nanos || 0) / 1e6 : +new Date(j) || 0) : 0; };
  const rank = (p) => (p.audioStream || p.videoStream || p.screenShareStream || p.publishedTracks?.length ? 1e15 : 0) + ms(p);
  const best = new Map();
  for (const p of participants || []) {
    if (!p) continue;
    const key = p.isLocalParticipant ? '(you)' : p.userId || p.sessionId;
    const cur = best.get(key);
    if (!cur || rank(p) >= rank(cur)) best.set(key, p);
  }
  return [...best.values()];
}

function renderTiles(all) {
  if (!CALL || !CALL.call) return;
  const participants = onePerPerson(all);
  const grid = $('#call-grid');
  const seen = new Set();
  const speaking = new Set(), live = new Set(), cams = new Set();
  for (const p of participants) {
    seen.add(p.sessionId);
    let t = CALL.tiles.get(p.sessionId);
    const local = !!p.isLocalParticipant;
    const id = local ? meId() : p.userId;
    if (!t) {
      const node = el(`<div class="tile ${local ? 'local' : ''}"><video autoplay playsinline ${local ? 'muted' : ''}></video>${avatar(id, { status: false })}<span class="name">${esc(local ? 'You' : user(id).name)}</span>${local ? '' : '<audio autoplay></audio>'}</div>`);
      grid.appendChild(node);
      t = { node, unbinds: [] };
      CALL.tiles.set(p.sessionId, t);
      try {
        t.unbinds.push(CALL.call.bindVideoElement($('video', node), p.sessionId, 'videoTrack'));
        if (!local) { t.unbinds.push(CALL.call.bindAudioElement($('audio', node), p.sessionId)); $('audio', node).muted = CALL.deaf; }
      } catch (e) { console.warn('tile bind', e && e.message); }
    }
    const camLive = hasLiveVideo(p);
    t.node.classList.toggle('has-video', camLive);
    t.node.classList.toggle('speaking', !!p.isSpeaking);
    if (p.isSpeaking) speaking.add(id);
    if (camLive) cams.add(id);
    // Show the screen box as soon as they start sharing: the stream only arrives once a box is watching for it.
    if (p.screenShareStream || (Array.isArray(p.publishedTracks) && p.publishedTracks.includes(3))) { // 3 = screen share
      const key = p.sessionId + ':screen';
      seen.add(key); live.add(id);
      if (!CALL.tiles.has(key)) {
        const node = el(`<div class="tile screen has-video"><video autoplay playsinline muted></video><span class="name">${icon('screen')} ${esc(local ? 'Your screen' : user(id).name + "'s screen")}</span>${local ? '' : '<audio autoplay></audio>'}</div>`);
        grid.prepend(node);
        const unbinds = [];
        CALL.tiles.set(key, { node, unbinds });
        try {
          unbinds.push(CALL.call.bindVideoElement($('video', node), p.sessionId, 'screenShareTrack'));
          if (!local) { unbinds.push(CALL.call.bindAudioElement($('audio', node), p.sessionId, 'screenShareAudioTrack')); $('audio', node).muted = CALL.deaf; }
        } catch (e) { console.warn('screen bind', e && e.message); }
        if (!local && $('.call')?.classList.contains('hidden')) toast(`${esc(user(id).name)} is sharing their screen. Click the voice channel to watch.`, icon('screen'));
      }
    }
  }
  grid.classList.toggle('has-screen', live.size > 0);
  const tracked = new Set([...CALL.tiles.values()].map((t) => t.node));
  [...grid.children].forEach((n) => { if (!tracked.has(n)) n.remove(); });
  for (const [sid, t] of CALL.tiles) {
    if (seen.has(sid)) continue;
    t.unbinds.forEach((u) => { try { u && u(); } catch {} });
    t.node.remove(); CALL.tiles.delete(sid);
  }
  const remote = participants.filter((p) => !p.isLocalParticipant).length;
  if (remote > CALL.remoteCount) Sound.join(); else if (remote < CALL.remoteCount) Sound.leave();
  if (CALL.kind === 'voice' && remote !== CALL.remoteCount && CALL.serverId === S.view.serverId) refreshServer(CALL.serverId).then(renderSidebar).catch(() => {});
  CALL.remoteCount = remote;
  if (remote > 0 && CALL.ringing) { if (CALL.group) Ring.stop(); else stopRinging(CALL, false); }
  const wait = $('#call-wait');
  if (wait) wait.style.visibility = remote > 0 ? 'hidden' : 'visible';
  // speaking rings in the channel list and voice panel
  CALL.speaking = speaking;
  $$('.vc-user').forEach((n) => n.classList.toggle('speaking', speaking.has(n.dataset.user)));
  const tags = [...live].sort().join() + '|' + [...cams].sort().join();
  if (tags !== CALL.tags) { CALL.tags = tags; CALL.live = live; CALL.cams = cams; if (CALL.kind === 'voice') renderSidebar(); }
  syncCallButtons();
}

function renderVoicePanel() {
  const box = $('#voice-panel');
  if (!box) return;
  if (!CALL) { box.hidden = true; box.innerHTML = ''; return; }
  const where = CALL.kind === 'voice'
    ? `${esc(CALL.title)} / ${esc(S.srv[CALL.serverId]?.server.name || S.servers.find((x) => x.id === CALL.serverId)?.name || '')}`
    : CALL.group ? `Group call · ${esc(CALL.title)}` : `Call with ${esc(CALL.title)}`;
  const open = !$('.call')?.classList.contains('hidden');
  box.hidden = false;
  box.innerHTML = `
    <div class="vp-row">
      <div class="vp-info" data-action="voice-goto"><div class="vp-state ${CALL.state === 'Connected' ? 'ok' : ''}">${CALL.state === 'Connected' ? 'Voice Connected' : 'Connecting…'}</div><div class="vp-where">${where}</div></div>
      <button class="icon-btn" data-action="voice-view" data-tip="${open ? 'Hide video' : 'Show video'}">${icon('monitor')}</button>
      <button class="icon-btn danger" data-action="voice-leave" data-tip="Disconnect">${icon('phoneOff')}</button>
    </div>
    <div class="vp-row vp-ctrls">
      <button class="vp-btn" id="vp-mic" data-action="voice-mic">${icon('mic')}</button>
      <button class="vp-btn" id="vp-deaf" data-action="voice-deaf">${icon('headphones')}</button>
      <button class="vp-btn" id="vp-cam" data-action="voice-cam">${icon('videoOff')}</button>
      <button class="vp-btn" id="vp-screen" data-action="voice-screen">${icon('screen')}</button>
    </div>`;
  syncCallButtons();
}

async function cleanupCall(c) {
  clearInterval(c.beat);
  c.subs.forEach((s) => { try { s.unsubscribe(); } catch {} });
  for (const t of c.tiles.values()) t.unbinds.forEach((u) => { try { u && u(); } catch {} });
  try { await c.call?.leave(); } catch {}
  try { await c.client?.disconnectUser(); } catch {}
}
async function endCall(silent) {
  const c = CALL;
  if (c) stopRinging(c, true);
  CALL = null;
  $('#call-root').innerHTML = '';
  renderVoicePanel();
  if (c && c.kind === 'voice') {
    const d = S.srv[c.serverId];
    if (d?.voice) d.voice = d.voice.filter((v) => v.user_id !== meId());
    renderSidebar();
    api('POST', `channels/${encodeURIComponent(c.channelId)}/voice/leave`).catch(() => {});
  }
  if (c) await cleanupCall(c);
  if (silent !== true) Sound.leave();
}

// =========================================================
//  Toasts / tooltips / popovers
// =========================================================
function toast(html, lead = '', onClick) {
  const t = el(`<div class="toast">${lead}<div>${html}</div></div>`);
  $('#toast-root').appendChild(t);
  const close = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
  t.onclick = () => { onClick?.(); close(); };
  setTimeout(close, 4500);
}

const tip = $('#tooltip');
document.addEventListener('mouseover', (e) => {
  const t = e.target.closest('[data-tip]');
  if (!t) { tip.classList.remove('show'); return; }
  tip.textContent = t.dataset.tip;
  const r = t.getBoundingClientRect(), inRail = !!t.closest('#servers');
  tip.classList.add('show');
  const tr = tip.getBoundingClientRect();
  if (inRail) { tip.style.left = r.right + 14 + 'px'; tip.style.top = r.top + r.height / 2 - tr.height / 2 + 'px'; }
  else { tip.style.left = Math.min(innerWidth - tr.width - 8, Math.max(8, r.left + r.width / 2 - tr.width / 2)) + 'px'; tip.style.top = Math.max(36, r.top - tr.height - 8) + 'px'; }
});
document.addEventListener('mousedown', () => tip.classList.remove('show'));

function closePopovers() { $$('.profile-card, .dropdown, .emoji-pop').forEach((p) => p.remove()); $('#sidebar-header')?.classList.remove('open'); }

// ---- Badges --------------------------------------------------------------
// "Originally known as" shows the name an admin typed in for that person.
const badgeLabel = (b, uid) => (b === 'aka' && S.badgeNotes[uid]?.aka ? `Originally known as ${S.badgeNotes[uid].aka}` : BADGES[b]);
const badgeImg = (b, uid) => { const l = esc(badgeLabel(b, uid)); return `<span class="badge" data-tip="${l}"><img src="assets/badges/${b}.png" alt="${l}"></span>`; };
const badgeList = (uid) => (S.badges[uid] || []).filter((b) => BADGES[b]);
const badgeRow = (uid) => badgeList(uid).map((b) => badgeImg(b, uid)).join('');
// Every badge someone has, shown or hidden (hidden ones are only known for yourself, or as an admin).
const badgesOwned = (uid) => [...badgeList(uid), ...(S.badgeHidden[uid] || []).filter((b) => BADGES[b])];
const badgeQueue = new Set();
let badgeTimer = 0;
function wantBadges(...ids) {
  for (const id of ids) if (id && !(id in S.badges)) badgeQueue.add(id);
  if (badgeQueue.size && !badgeTimer) badgeTimer = setTimeout(fetchBadges, 60);
}
async function fetchBadges() {
  badgeTimer = 0;
  const ids = [...badgeQueue].slice(0, 100);
  ids.forEach((id) => badgeQueue.delete(id));
  if (!ids.length) return;
  ids.forEach((id) => (S.badges[id] = S.badges[id] || [])); // don't ask twice
  try {
    const r = await api('GET', `badges?ids=${ids.map(encodeURIComponent).join(',')}`);
    S.badgeAdmin = !!r.admin;
    for (const id of ids) setBadges(id, r.badges[id] || [], (r.notes || {})[id] || {}, (r.hidden || {})[id] || []);
  } catch { /* older server without badges: show none */ }
  if (badgeQueue.size) wantBadges();
}
function setBadges(uid, list, notes, hidden) {
  S.badges[uid] = list;
  if (notes) S.badgeNotes[uid] = notes;
  if (hidden) S.badgeHidden[uid] = hidden;
  $$(`[data-ub="${CSS.escape(uid)}"]`).forEach((n) => (n.innerHTML = badgeRow(uid)));
}
// Settings → My Profile: switch each of your badges on or off your profile.
function refreshMyBadges() {
  const box = $('#my-badges');
  if (!box) return;
  const me = meId(), owned = badgesOwned(me), hidden = S.badgeHidden[me] || [];
  if (!owned.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<h3 class="set-h">Your badges</h3><p class="set-note" style="margin:0 0 6px">Choose which badges show on your profile. Hidden badges are still yours. Turn them back on any time.</p>
    ${owned.map((b) => `<div class="row mb-row"><img class="mb-img" src="assets/badges/${b}.png" alt=""><div class="row-text"><b>${esc(badgeLabel(b, me))}</b><small>${hidden.includes(b) ? 'Hidden from your profile' : 'Showing on your profile'}</small></div>
      <button class="switch ${hidden.includes(b) ? '' : 'on'}" data-bhide="${b}" aria-pressed="${!hidden.includes(b)}" aria-label="Show ${esc(BADGES[b])}"></button></div>`).join('')}`;
  box.onclick = async (e) => {
    const sw = e.target.closest('[data-bhide]');
    if (!sw || sw.disabled) return;
    const b = sw.dataset.bhide, hide = sw.classList.contains('on');
    sw.disabled = true; sw.classList.toggle('on', !hide);
    try {
      const r = await api('POST', 'badges/hide', { badge: b, hidden: hide });
      setBadges(me, r.badges, null, r.hidden);
      if (S.me) S.me.badges = r.badges;
      // the profile card preview above this list shows what others see
      const pv = $('.pe-meta .badges'); if (pv) pv.innerHTML = badgeRow(me);
    } catch (err) { toast(err.message || "Couldn't change that badge", icon('x')); }
    refreshMyBadges();
  };
}
function badgeEditor(uid) {
  closePopovers();
  const node = el(`<div class="modal badge-modal"><button class="icon-btn x" data-close>${icon('x')}</button>
    <h2>Badges</h2><p class="lead">Pick the badges <b>${esc(user(uid).name)}</b> shows on their profile. Changes save straight away.</p>
    <div class="be-grid">${Object.keys(BADGES).map((b) => `<button type="button" class="be-item" data-b="${b}"><img src="assets/badges/${b}.png" alt=""><span>${BADGES[b]}<small class="be-hid">Hidden by them</small></span><i class="be-check">${icon('check')}</i></button>`).join('')}</div>
    <form class="be-aka" id="be-aka" hidden>
      <label class="field"><span>Originally known as</span><input class="input" id="be-aka-name" maxlength="64" placeholder="Their Discord name" autocomplete="off" spellcheck="false"></label>
      <div class="btn-row"><button type="button" class="btn ghost" id="be-aka-remove" hidden>Remove badge</button><button type="button" class="btn ghost" id="be-aka-cancel">Cancel</button><button class="btn primary" id="be-aka-save">Save</button></div>
    </form>
    <p class="auth-error" id="be-err"></p></div>`);
  const { close } = openModal(node);
  $('[data-close]', node).onclick = close;
  const paint = () => $$('.be-item', node).forEach((x) => {
    x.classList.toggle('on', badgesOwned(uid).includes(x.dataset.b));
    x.classList.toggle('hid', (S.badgeHidden[uid] || []).includes(x.dataset.b));
  });
  paint();
  const set = async (b, on, note) => {
    $('#be-err', node).textContent = '';
    try {
      const r = await api('POST', 'badges/set', { userId: uid, badge: b, on, ...(note !== undefined && { note }) });
      setBadges(uid, r.badges, r.notes || {}, r.hidden || []);
      if (uid === meId() && S.me) S.me.badges = r.badges;
      if (uid === meId()) refreshMyBadges();
      return true;
    } catch (err) { $('#be-err', node).textContent = err.message || "Couldn't change that badge"; return false; }
  };
  const aka = $('#be-aka', node), akaName = $('#be-aka-name', node);
  const closeAka = () => { aka.hidden = true; };
  $('#be-aka-cancel', node).onclick = closeAka;
  $('#be-aka-remove', node).onclick = async () => { if (await set('aka', false)) closeAka(); paint(); };
  aka.onsubmit = async (e) => {
    e.preventDefault();
    const name = akaName.value.trim();
    if (!name) { $('#be-err', node).textContent = 'Enter the name to show'; return akaName.focus(); }
    $('#be-aka-save', node).disabled = true;
    if (await set('aka', true, name)) closeAka();
    $('#be-aka-save', node).disabled = false; paint();
  };
  $('.be-grid', node).onclick = async (e) => {
    const item = e.target.closest('.be-item');
    if (!item || item.disabled) return;
    const b = item.dataset.b, on = !badgesOwned(uid).includes(b);
    if (b === 'aka') { // ask for the name instead of switching straight on/off
      akaName.value = S.badgeNotes[uid]?.aka || '';
      $('#be-aka-remove', node).hidden = on;
      aka.hidden = false; akaName.focus(); akaName.select();
      return;
    }
    item.disabled = true;
    await set(b, on);
    item.disabled = false; paint();
  };
}

function showProfile(id, anchor) {
  closePopovers();
  const isMe = id === meId(), u = user(id), r = anchor.getBoundingClientRect();
  const isFriend = S.friends.some((f) => f.user_id === id);
  const banner = isMe && S.me.banner_url ? `background:url('${esc(S.me.banner_url)}') center/cover` : `--banner:${avBg(hash(id) % 360)}`;
  wantBadges(id);
  const card = el(`<div class="profile-card">
    <div class="pc-banner" style="${banner}"></div>
    <div class="pc-body">${avatar(id)}
      <div class="pc-name">${esc(u.name)}</div>
      <div class="pc-sub">@${esc(u.username || '')}${isMe && S.me.pronouns ? ' · ' + esc(S.me.pronouns) : ''} · ${esc(STATUS_LABEL[u.status] || 'Online')}</div>
      <div class="badges ub" data-ub="${esc(id)}">${badgeRow(id)}</div>
      ${isMe && S.me.bio ? `<div class="pc-sec"><h4>About me</h4>${esc(S.me.bio)}</div>` : ''}
      ${isMe ? '<button class="btn primary pc-msg" data-action="settings">Edit Profile</button>'
        : isFriend ? `<div style="display:flex;gap:8px"><button class="btn primary pc-msg" data-msg="${esc(id)}">Message</button><button class="btn pc-msg" data-call="${esc(id)}">Call</button></div>`
        : u.username ? `<button class="btn primary pc-msg" data-add-friend="${esc(u.username)}">Send Friend Request</button>` : ''}
      ${S.badgeAdmin ? `<button class="btn ghost pc-badges" data-badge-edit="${esc(id)}">${icon('gear')} Manage badges</button>` : ''}
    </div></div>`);
  const be = $('[data-badge-edit]', card);
  if (be) be.onclick = (e) => { e.stopPropagation(); badgeEditor(id); };
  document.body.appendChild(card);
  const cr = card.getBoundingClientRect();
  let left = r.right + 10, top = r.top;
  if (left + cr.width > innerWidth - 10) left = r.left - cr.width - 10;
  if (left < 10) left = 10;
  if (top + cr.height > innerHeight - 10) top = innerHeight - cr.height - 10;
  card.style.left = left + 'px'; card.style.top = Math.max(40, top) + 'px';
}

const EMOJIS = ['😀', '😂', '🥹', '😍', '😎', '🤔', '😮', '😭', '🥳', '😴', '🤯', '🫶', '👍', '👏', '🙌', '🔥', '✨', '💜', '🖤', '🤍', '🌸', '🌙', '⭐', '☀️', '🎮', '🎧', '🎶', '🍕', '☕', '🚀', '💯', '✅'];
function toggleEmojiPicker() {
  if ($('.emoji-pop')) return closePopovers();
  closePopovers();
  const pop = el(`<div class="emoji-pop">${EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}</div>`);
  $('#composer').appendChild(pop);
  pop.onclick = (e) => {
    const b = e.target.closest('[data-emoji]'); if (!b) return;
    const inp = $('#input'), s = inp.selectionStart ?? inp.value.length;
    inp.value = inp.value.slice(0, s) + b.dataset.emoji + inp.value.slice(inp.selectionEnd ?? s);
    inp.focus(); inp.setSelectionRange(s + b.dataset.emoji.length, s + b.dataset.emoji.length);
    autosize();
  };
}

// ---------- Modals ----------
function openModal(node, { onClose } = {}) {
  const ov = el(`<div class="overlay"></div>`);
  ov.appendChild(node);
  $('#modal-root').appendChild(ov);
  const close = () => {
    if (ov.classList.contains('closing')) return;
    ov.classList.add('closing'); document.removeEventListener('keydown', key);
    setTimeout(() => { ov.remove(); onClose?.(); }, 200);
  };
  const key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  return { ov, close };
}
function confirmModal({ title, body, confirm = 'Confirm', danger = true }) {
  return new Promise((resolve) => {
    let ok = false;
    const node = el(`<div class="modal"><h2>${title}</h2><div class="lead">${body}</div>
      <div class="btn-row"><button class="btn ghost" data-no>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${confirm}</button></div></div>`);
    const { close } = openModal(node, { onClose: () => resolve(ok) });
    $('[data-no]', node).onclick = close;
    $('[data-yes]', node).onclick = () => { ok = true; close(); };
  });
}
function newDmModal() {
  if (!S.friends.length) { closeSocket(); S.view = { kind: 'friends', tab: 'add' }; renderAll(); return toast('Add a friend first, then you can message them', icon('userPlus')); }
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon('x')}</button><h2>New message</h2><p class="lead">Pick a friend to message.</p>
    <div style="max-height:340px;overflow-y:auto">${S.friends.map((f) => `<div class="fr-row" data-pick="${esc(f.user_id)}">${avatar(f.user_id)}<div class="fr-info"><div class="fr-name">${esc(nameOf(f))}<small>@${esc(f.username || '')}</small></div></div></div>`).join('')}</div></div>`);
  const { close } = openModal(node);
  $('[data-close]', node).onclick = close;
  node.addEventListener('click', (e) => { const p = e.target.closest('[data-pick]'); if (p) { e.stopPropagation(); close(); openWithUser(p.dataset.pick); } });
}

// ---------- Server modals ----------
function addServerModal(tab = 'create') {
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon('x')}</button>
    <h2>Add a server</h2><p class="lead">Make your own place to hang out, or join one with an invite code.</p>
    <div class="seg srv-seg"><button type="button" data-t="create">Create</button><button type="button" data-t="join">Join</button></div>
    <form id="srv-form" autocomplete="off">
      <label class="field"><span id="srv-label"></span><input class="input" id="srv-input" maxlength="64"></label>
      <p class="auth-error" id="srv-err"></p>
      <div class="btn-row"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" id="srv-go"></button></div>
    </form></div>`);
  const { close } = openModal(node);
  $$('[data-close]', node).forEach((b) => (b.onclick = close));
  const inp = $('#srv-input', node), err = $('#srv-err', node), go = $('#srv-go', node);
  const setTab = (t) => {
    tab = t;
    $$('.srv-seg button', node).forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    $('#srv-label', node).textContent = t === 'create' ? 'Server name' : 'Invite code';
    inp.placeholder = t === 'create' ? `${nameOf(S.me)}'s server` : 'e.g. 4U8PHGBL';
    inp.value = ''; err.textContent = '';
    go.textContent = t === 'create' ? 'Create Server' : 'Join Server';
    setTimeout(() => inp.focus(), 30);
  };
  $('.srv-seg', node).onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) setTab(b.dataset.t); };
  $('#srv-form', node).onsubmit = async (e) => {
    e.preventDefault();
    const v = inp.value.trim();
    if (!v) { err.textContent = tab === 'create' ? 'Give your server a name' : 'Enter an invite code'; return; }
    go.disabled = true; err.textContent = '';
    try {
      const sv = tab === 'create' ? await api('POST', 'servers', { name: v }) : await api('POST', 'servers/join', { code: v });
      if (!S.servers.some((x) => x.id === sv.id)) S.servers.push(sv);
      close(); Sound.join();
      toast(tab === 'create' ? `Created <b>${esc(sv.name)}</b>` : sv.already_member ? `You're already in <b>${esc(sv.name)}</b>` : `Joined <b>${esc(sv.name)}</b>`, icon('check'));
      openServer(sv.id);
    } catch (ex) {
      go.disabled = false;
      err.textContent = ex.status === 0 ? "Couldn't reach EverGlow." : ex.message;
    }
  };
  setTab(tab);
}

function inviteModal(serverId) {
  const sv = S.srv[serverId]?.server || S.servers.find((x) => x.id === serverId);
  if (!sv) return;
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon('x')}</button>
    <h2>Invite friends to ${esc(sv.name)}</h2><p class="lead">Send them this code. They join with <b>Add a Server → Join</b>.</p>
    <div class="invite-box"><code id="inv-code">${esc(sv.invite_code)}</code><button class="btn primary" id="inv-copy">${icon('copy')} Copy</button></div>
    ${sv.owner_id === meId() ? '<p class="invite-note">Anyone with the code can join. <a href="#" id="inv-reset">Make a new code</a> to stop the old one working.</p>' : ''}</div>`);
  const { close } = openModal(node);
  $('[data-close]', node).onclick = close;
  $('#inv-copy', node).onclick = () => { EG.copy($('#inv-code', node).textContent); $('#inv-copy', node).innerHTML = `${icon('check')} Copied`; Sound.pop(); };
  const reset = $('#inv-reset', node);
  if (reset) reset.onclick = async (e) => {
    e.preventDefault();
    try {
      const r = await api('POST', `servers/${encodeURIComponent(serverId)}/invite/reset`);
      sv.invite_code = r.invite_code; $('#inv-code', node).textContent = r.invite_code;
      $('#inv-copy', node).innerHTML = `${icon('copy')} Copy`;
      toast('New invite code made — the old one no longer works', icon('link'));
    } catch (ex) { toast(esc(ex.message), icon('x')); }
  };
}

function channelModal(serverId, channelId, type = 'text') {
  const d = S.srv[serverId], c = channelId ? d?.channels.find((x) => x.id === channelId) : null;
  if (c) type = c.type === 'voice' ? 'voice' : 'text';
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon('x')}</button>
    <h2>${c ? 'Edit channel' : 'Create channel'}</h2><p class="lead">${c ? esc((type === 'voice' ? '' : '#') + c.name) : `in ${esc(d?.server.name || '')}`}</p>
    ${c ? '' : `<div class="seg srv-seg"><button type="button" data-t="text">${icon('hash')} Text</button><button type="button" data-t="voice">${icon('speaker')} Voice</button></div>`}
    <form id="ch-form" autocomplete="off">
      <label class="field"><span>Channel name</span><div class="hash-input"><span id="ch-ico"></span><input class="input" id="ch-name" maxlength="32" value="${esc(c ? c.name : '')}"></div></label>
      <p class="auth-error" id="ch-err"></p>
      <div class="btn-row">${c ? '<button type="button" class="btn danger" id="ch-del" style="margin-right:auto">Delete Channel</button>' : ''}<button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" id="ch-go"></button></div>
    </form></div>`);
  const { close } = openModal(node);
  $$('[data-close]', node).forEach((b) => (b.onclick = close));
  const inp = $('#ch-name', node);
  const setType = (t) => {
    type = t;
    $$('.srv-seg button', node).forEach((b) => b.classList.toggle('on', b.dataset.t === t));
    $('#ch-ico', node).innerHTML = icon(t === 'voice' ? 'speaker' : 'hash');
    inp.placeholder = t === 'voice' ? 'Hangout' : 'new-channel';
    $('#ch-go', node).textContent = c ? 'Save' : t === 'voice' ? 'Create Voice Channel' : 'Create Channel';
    if (t === 'text') inp.value = inp.value.toLowerCase().replace(/\s/g, '-');
    setTimeout(() => inp.focus(), 30);
  };
  const seg = $('.srv-seg', node);
  if (seg) seg.onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) setType(b.dataset.t); };
  inp.oninput = () => { if (type !== 'text') return; const pos = inp.selectionStart; inp.value = inp.value.toLowerCase().replace(/\s/g, '-'); inp.setSelectionRange(pos, pos); };
  setType(type);
  $('#ch-form', node).onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = c ? await api('PUT', `channels/${encodeURIComponent(c.id)}`, { name: inp.value }) : await api('POST', `servers/${encodeURIComponent(serverId)}/channels`, { name: inp.value, type });
      close();
      await refreshServer(serverId).catch(() => {});
      if (c || type === 'voice') { renderSidebar(); if (c && S.view.convId === c.id) renderThread(); if (CALL?.channelId === c?.id && c) { CALL.title = r.name; renderVoicePanel(); } }
      else openChannel(serverId, r.id);
    } catch (ex) { $('#ch-err', node).textContent = ex.status === 0 ? "Couldn't reach EverGlow." : ex.message; }
  };
  const del = $('#ch-del', node);
  if (del) del.onclick = async () => {
    const label = (type === 'voice' ? '' : '#') + c.name;
    if (!(await confirmModal({ title: `Delete ${esc(label)}?`, body: type === 'voice' ? 'Anyone in this voice channel will be disconnected.' : 'All messages in this channel will be deleted for everyone. This cannot be undone.', confirm: 'Delete Channel' }))) return;
    try {
      await api('POST', `channels/${encodeURIComponent(c.id)}/delete`);
      close();
      delete S.messages[c.id];
      if (CALL?.channelId === c.id) endCall();
      await refreshServer(serverId).catch(() => {});
      if (S.view.convId === c.id) openServer(serverId); else renderSidebar();
    } catch (ex) { $('#ch-err', node).textContent = ex.message; }
  };
}

function serverSettingsModal(serverId) {
  const sv = S.srv[serverId]?.server;
  if (!sv) return;
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon('x')}</button>
    <h2>Server settings</h2><p class="lead">Only you, the owner, can change these.</p>
    <div class="srv-edit">
      <button type="button" class="srv-icon-pick" id="ss-icon" data-tip="Change icon">${sv.icon_url ? `<img src="${esc(sv.icon_url)}" alt="">` : esc(srvInitials(sv.name))}</button>
      <label class="field" style="flex:1;margin:0"><span>Server name</span><input class="input" id="ss-name" maxlength="64" value="${esc(sv.name)}"></label>
    </div>
    <input type="file" id="ss-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
    <p class="auth-error" id="ss-err"></p>
    <div class="btn-row"><button type="button" class="btn danger" id="ss-del" style="margin-right:auto">Delete Server</button><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" id="ss-save">Save</button></div></div>`);
  const { close } = openModal(node);
  $$('[data-close]', node).forEach((b) => (b.onclick = close));
  const err = $('#ss-err', node), file = $('#ss-file', node);
  $('#ss-icon', node).onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { err.textContent = 'That image is over 8 MB'; return; }
    err.textContent = 'Uploading…';
    const r = await EG.upload('server-icon', new Uint8Array(await f.arrayBuffer()), f.type || 'image/jpeg', serverId);
    if (!r.ok) { err.textContent = r.status === 0 ? "Couldn't reach EverGlow." : (r.error || 'Upload failed'); return; }
    err.textContent = '';
    sv.icon_url = r.data.url + (r.data.url.includes('?') ? '&' : '?') + 't=' + Date.now();
    $('#ss-icon', node).innerHTML = `<img src="${esc(sv.icon_url)}" alt="">`;
    const listed = S.servers.find((x) => x.id === serverId); if (listed) listed.icon_url = sv.icon_url;
    renderRail();
  };
  $('#ss-save', node).onclick = async () => {
    try {
      const r = await api('PUT', `servers/${encodeURIComponent(serverId)}`, { name: $('#ss-name', node).value });
      sv.name = r.name; const listed = S.servers.find((x) => x.id === serverId); if (listed) listed.name = r.name;
      close(); renderRail(); renderSidebar(); renderView();
      toast('Server saved', icon('check'));
    } catch (ex) { err.textContent = ex.status === 0 ? "Couldn't reach EverGlow." : ex.message; }
  };
  $('#ss-del', node).onclick = async () => {
    if (!(await confirmModal({ title: `Delete ${esc(sv.name)}?`, body: 'The server, all its channels and every message in them will be deleted for everyone. This cannot be undone.', confirm: 'Delete Server' }))) return;
    try {
      await api('POST', `servers/${encodeURIComponent(serverId)}/delete`);
      close();
      S.servers = S.servers.filter((x) => x.id !== serverId); delete S.srv[serverId];
      leaveServerView(`Deleted ${sv.name}`);
    } catch (ex) { err.textContent = ex.message; }
  };
}

function toggleServerMenu() {
  if ($('.dropdown.srv-menu')) return closePopovers();
  closePopovers();
  const sv = curServer()?.server;
  if (!sv) return;
  const owner = sv.owner_id === meId();
  const menu = el(`<div class="dropdown srv-menu">
    <div class="dd-item" data-dd="invite">Invite People ${icon('userPlus')}</div>
    ${owner ? `<div class="dd-item" data-dd="settings">Server Settings ${icon('gear')}</div><div class="dd-item" data-dd="channel">Create Channel ${icon('plus')}</div>`
      : `<div class="dd-item danger" data-dd="leave">Leave Server ${icon('leave')}</div>`}</div>`);
  $('#sidebar').appendChild(menu);
  $('#sidebar-header').classList.add('open');
  menu.onclick = async (e) => {
    const it = e.target.closest('[data-dd]'); if (!it) return;
    e.stopPropagation(); closePopovers();
    const id = sv.id;
    if (it.dataset.dd === 'invite') inviteModal(id);
    if (it.dataset.dd === 'settings') serverSettingsModal(id);
    if (it.dataset.dd === 'channel') channelModal(id);
    if (it.dataset.dd === 'leave') {
      if (!(await confirmModal({ title: `Leave ${esc(sv.name)}?`, body: "You won't be able to rejoin unless you get a new invite code.", confirm: 'Leave Server' }))) return;
      try {
        await api('POST', `servers/${encodeURIComponent(id)}/leave`);
        S.servers = S.servers.filter((x) => x.id !== id); delete S.srv[id];
        leaveServerView(`Left ${sv.name}`);
      } catch (ex) { toast(esc(ex.message), icon('x')); }
    }
  };
}

// =========================================================
//  Settings
// =========================================================
function openSettings(tab = 'account') {
  closePopovers();
  const ov = el(`<div class="overlay settings-ov"><div class="settings">
    <div class="set-nav"><div>
      <h5>User Settings</h5>
      <button class="set-tab" data-tab="account">My Profile</button>
      <button class="set-tab" data-tab="security">Password & Security</button>
      <h5>App Settings</h5>
      <button class="set-tab" data-tab="appearance">Appearance</button>
      <button class="set-tab" data-tab="voice">Voice & Video</button>
      <button class="set-tab" data-tab="notifs">Notifications & Sounds</button>
      <button class="set-tab" data-tab="access">Accessibility</button>
      <h5>EverGlow</h5>
      <button class="set-tab" data-tab="about">About</button>
      <button class="set-tab" data-tab="logout" style="color:#f87171">Log Out</button>
    </div></div>
    <div class="set-content"></div>
    <div class="set-close"><div class="esc" data-close><span>${icon('x')}</span>ESC</div></div>
  </div></div>`);
  $('#modal-root').appendChild(ov);
  const content = $('.set-content', ov);
  let stopVoiceTab = () => {};
  const close = () => { stopVoiceTab(); ov.classList.add('closing'); document.removeEventListener('keydown', key); setTimeout(() => { ov.remove(); if (S.me) renderAll(); }, 200); };
  const key = (e) => { if (e.key === 'Escape' && !$('.overlay:not(.settings-ov)')) close(); };
  document.addEventListener('keydown', key);
  $('[data-close]', ov).onclick = close;

  const sw = (k) => `<button class="switch ${settings[k] ? 'on' : ''}" data-switch="${k}" aria-pressed="${!!settings[k]}"></button>`;
  const range = (id, min, max, step, val) => `<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" style="--pct:${((val - min) / (max - min)) * 100}%">`;
  const panes = {
    account: () => {
      const me = S.me || {};
      const badges = badgeList(meId());
      return `<h2>My Profile</h2>
      <div class="pe-card">
        <div class="pe-banner" id="pe-banner" data-tip="Change banner" style="${me.banner_url ? `background-image:url('${esc(me.banner_url)}')` : ''}">
          <div class="pe-pfp" id="pe-pfp" data-tip="Change avatar" style="${me.pfp_url ? `background-image:url('${esc(me.pfp_url)}')` : ''}">${me.pfp_url ? '' : esc(initials(nameOf(me)))}</div>
        </div>
        <div class="pe-meta"><div class="pc-name" style="margin:0">${esc(nameOf(me))}</div><div class="pc-sub">@${esc(me.username || '')}</div>
        <div class="badges">${badgeRow(meId())}</div></div>
      </div>
      <input type="file" id="pe-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      <div class="pe-grid">
        <label class="field"><span>Display name</span><input class="input" id="pe-name" maxlength="32" value="${esc(me.display_name || '')}"></label>
        <label class="field"><span>Username</span><input class="input" id="pe-user" maxlength="32" value="${esc(me.username || '')}"><div class="field-err" id="pe-user-err"></div></label>
      </div>
      <label class="field"><span>Pronouns</span><input class="input" id="pe-pro" maxlength="40" value="${esc(me.pronouns || '')}"></label>
      <label class="field"><span>About me</span><textarea class="input" id="pe-bio" maxlength="190">${esc(me.bio || '')}</textarea></label>
      <div class="btn-row" style="justify-content:flex-start"><button class="btn primary" id="pe-save">Save Changes</button><span id="pe-status" style="align-self:center;color:var(--text-muted);font-size:13.5px"></span></div>
      <div id="my-badges"></div>`;
    },
    security: () => `<h2>Password & Security</h2>
      <h3 class="set-h">Two-factor authentication</h3>
      <div class="row"><div class="row-text"><b>Authenticator app</b><small id="tfa-sub">Checking…</small></div><button class="btn" id="tfa-btn" disabled>…</button></div>
      <p class="set-note">With two-factor authentication on, logging in needs your password <b>and</b> a code from an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy, 2FAS and others all work). Someone who learns your password still can't get in.</p>
      <p class="set-note">The EverGlow phone app can't ask for codes yet, so with this on, log in with the desktop app or the website.</p>
      <h3 class="set-h">Password</h3>
      <p class="set-note">To change your password, log out and choose <b>Forgot your password?</b> on the login screen. We'll email you a link to set a new one, and every device you're logged in on will be logged out.</p>`,
    appearance: () => `<h2>Appearance</h2>
      <h3>Theme</h3>
      <div class="theme-grid">${THEMES.map((t) => `<button class="theme-card ${settings.theme === t.id ? 'sel' : ''}" data-theme="${t.id}" style="--p0:${t.p[0]};--p1:${t.p[1]};--p2:${t.p[2]};--pt:${t.p[3]};--pa:${t.p[4]};--pb:${t.p[5]}">
        <div class="tc-prev"><div class="p0"></div><div class="p1"></div><div class="p2"><div class="line a"></div><div class="line" style="width:85%"></div><div class="line" style="width:55%"></div><div class="line" style="width:70%"></div></div></div>
        <div class="tc-name">${t.name}<span class="check">${icon('check')}</span></div></button>`).join('')}</div>
      <h3>Message display</h3>
      <div class="row"><div class="row-text"><b>Density</b><small>Cozy shows big avatars, compact fits more on screen</small></div>
        <div class="seg" id="set-density"><button data-d="cozy" class="${settings.density === 'cozy' ? 'on' : ''}">Cozy</button><button data-d="compact" class="${settings.density === 'compact' ? 'on' : ''}">Compact</button></div></div>
      <div class="row"><div class="row-text"><b>Font size</b><small id="fs-label">${settings.fontSize}px</small></div>${range('set-fs', 13, 18, 1, settings.fontSize)}</div>`,
    voice: () => `<h2>Voice & Video</h2>
      <div class="pe-grid">
        <label class="field"><span>Input device</span><select class="input" id="vv-mic"><option>Loading…</option></select></label>
        <label class="field"><span>Output device</span><select class="input" id="vv-spk"><option>Loading…</option></select></label>
      </div>
      <h3>Mic test</h3>
      <div class="row" style="border:0;padding-bottom:6px"><div class="row-text"><b>Check your microphone</b><small>Start the test and say something. The bar moves when your mic hears you.</small></div><button class="btn" id="vv-test">Let's Check</button></div>
      <div class="vv-meter"><div id="vv-level"></div></div>
      <div class="row"><div class="row-text"><b>Test your output</b><small>Plays a short sound on the output device above</small></div><button class="btn" id="vv-play">▶ Play Test Sound</button></div>
      <h3>Video</h3>
      <label class="field"><span>Camera</span><select class="input" id="vv-cam"><option>Loading…</option></select></label>
      <p class="vv-note">Changes apply right away, even while you're in a call.</p>`,
    notifs: () => `<h2>Notifications & Sounds</h2>
      <div class="row"><div class="row-text"><b>Desktop notifications</b><small>Show a Windows notification when someone messages you or sends a friend request</small></div>${sw('desktopNotifs')}</div>
      ${WEB ? '' : `<div class="row"><div class="row-text"><b>Keep running in the tray</b><small>Closing the window keeps EverGlow in the system tray so notifications still arrive</small></div>${sw('closeToTray')}</div>`}
      <div class="row"><div class="row-text"><b>Message sounds</b><small>A short ping when a message or friend request arrives (Windows notifications already make their own sound)</small></div>${sw('msgSounds')}</div>
      <div class="row"><div class="row-text"><b>Voice channel sounds</b><small>A short tone when someone joins or leaves your call</small></div>${sw('voiceSounds')}</div>
      <div class="row"><div class="row-text"><b>Startup sound</b><small>Play the EverGlow chime when the app opens</small></div><div style="display:flex;gap:10px;align-items:center"><button class="btn" id="preview-chime">▶ Preview</button>${sw('startupSound')}</div></div>
      ${typeof ringtoneRowHTML === 'function' ? ringtoneRowHTML() : ''}
      <div class="row"><div class="row-text"><b>Sound volume</b><small id="vol-label">${Math.round(settings.volume * 100)}%</small></div>${range('set-vol', 0, 1, 0.01, settings.volume)}</div>`,
    access: () => `<h2>Accessibility</h2>
      <div class="row"><div class="row-text"><b>Reduce motion</b><small>Turns off the remaining animations</small></div>${sw('reducedMotion')}</div>`,
    about: () => `<h2>About EverGlow</h2>
      <div class="account-card" style="padding:20px;display:flex;gap:16px;align-items:center">
        <div class="welcome-icon logo-badge" style="margin:0">${LOGO}</div>
        <div><div class="pc-name" style="margin:0">EverGlow for ${WEB ? 'Web' : 'Desktop'}</div><div class="pc-sub">Version 1.6.6${WEB ? '' : ` · Electron ${navigator.userAgent.match(/Electron\/([\d.]+)/)?.[1] || ''}`}</div></div></div>
      <p style="color:var(--text-muted);line-height:1.6">Your account, friends, messages and profile live on the EverGlow servers — the same ones the EverGlow mobile app uses — so everything stays in sync. Theme, sounds and other app settings are saved on this computer only.</p>`,
  };

  const show = (t) => {
    if (t === 'logout') return doLogout();
    stopVoiceTab(); stopVoiceTab = () => {};
    $$('.set-tab', ov).forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
    content.innerHTML = `<div class="set-pane">${panes[t]()}</div>`;
    wire(t);
  };
  const setRangeFill = (r) => r.style.setProperty('--pct', ((r.value - r.min) / (r.max - r.min)) * 100 + '%');
  async function doLogout() {
    if (!(await confirmModal({ title: 'Log out?', body: 'You can log back in with your email and password any time.', confirm: 'Log Out' }))) return;
    close();
    await logout();
  }
  function wire(t) {
    $$('[data-switch]', content).forEach((b) => (b.onclick = () => {
      const k = b.dataset.switch; settings[k] = !settings[k]; saveSettings();
      b.classList.toggle('on', settings[k]); applyDisplaySettings(); Sound.toggle();
      if (k === 'closeToTray') EG.setCloseToTray(settings.closeToTray);
    }));
    if (t === 'account') { wireProfileEditor(content, () => show('account')); refreshMyBadges(); }
    if (t === 'security') wireSecurity(content, () => { if (ov.isConnected && $('.set-tab.active', ov)?.dataset.tab === 'security') show('security'); });
    if (t === 'appearance') {
      $('.theme-grid', content).onclick = (e) => { const c = e.target.closest('[data-theme]'); if (c) setTheme(c.dataset.theme); };
      $('#set-density', content).onclick = (e) => {
        const b = e.target.closest('[data-d]'); if (!b) return;
        settings.density = b.dataset.d; saveSettings(); applyDisplaySettings(); Sound.toggle();
        $$('#set-density button', content).forEach((x) => x.classList.toggle('on', x === b));
      };
      $('#set-fs', content).oninput = (e) => { settings.fontSize = +e.target.value; saveSettings(); applyDisplaySettings(); setRangeFill(e.target); $('#fs-label', content).textContent = settings.fontSize + 'px'; };
    }
    if (t === 'voice') stopVoiceTab = wireVoiceSettings(content);
    if (t === 'notifs') {
      $('#preview-chime', content).onclick = () => Sound.startup();
      if (typeof wireRingtoneSettings === 'function') wireRingtoneSettings(content);
      const v = $('#set-vol', content);
      v.oninput = () => { settings.volume = +v.value; saveSettings(); Sound.setVolume(settings.volume); setRangeFill(v); $('#vol-label', content).textContent = Math.round(settings.volume * 100) + '%'; };
    }
  }
  $('.set-nav', ov).onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); };
  show(tab);
}

// ---- Two-factor authentication (Settings → Password & Security)
async function wireSecurity(root, refresh) {
  const sub = $('#tfa-sub', root), btn = $('#tfa-btn', root);
  let st;
  try { st = await api('GET', 'security/2fa'); } catch (e) {
    sub.textContent = e.status === 404 ? 'Needs the updated EverGlow server code' : "Couldn't check right now";
    return;
  }
  if (!btn.isConnected) return;
  sub.innerHTML = st.enabled ? `<span class="tfa-on">On</span> · ${st.recoveryCodesLeft} recovery code${st.recoveryCodesLeft === 1 ? '' : 's'} left` : 'Off';
  btn.disabled = false;
  btn.className = st.enabled ? 'btn ghost' : 'btn primary';
  btn.textContent = st.enabled ? 'Turn off' : 'Turn on';
  btn.onclick = () => (st.enabled ? disable2faModal(refresh) : enable2faModal(refresh));
}
function enable2faModal(done) {
  const node = el(`<div class="modal tfa-modal"><button class="icon-btn x" data-close>${icon('x')}</button><div class="tfa-step"></div></div>`);
  const { close } = openModal(node, { onClose: done });
  $('[data-close]', node).onclick = close;
  const step = $('.tfa-step', node);
  const errMsg = (e) => (e && e.status === 0 ? "Couldn't reach the server. Check your connection." : (e && e.message) || 'Something went wrong. Try again.');

  // 1) confirm it's really you
  step.innerHTML = `<h2>Turn on two-factor</h2><p class="lead">First, enter your password.</p>
    <form id="tfa-f"><label class="field"><span>Password</span><input class="input" id="tfa-pw" type="password" autocomplete="current-password"></label>
    <p class="auth-error" id="tfa-err"></p><div class="btn-row"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn primary" id="tfa-go">Continue</button></div></form>`;
  $('[data-cancel]', step).onclick = close;
  setTimeout(() => $('#tfa-pw', step)?.focus(), 50);
  $('#tfa-f', step).onsubmit = async (e) => {
    e.preventDefault();
    const go = $('#tfa-go', step); go.disabled = true; $('#tfa-err', step).textContent = '';
    try { scan(await api('POST', 'security/2fa/setup', { password: $('#tfa-pw', step).value })); }
    catch (err) { go.disabled = false; $('#tfa-err', step).textContent = errMsg(err); }
  };

  // 2) scan the QR code and type the first code
  function scan({ secret, uri }) {
    let qr = '';
    try { const q = qrcode(0, 'M'); q.addData(uri); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch {}
    const pretty = secret.match(/.{1,4}/g).join(' ');
    step.innerHTML = `<h2>Scan this code</h2><p class="lead">Open your authenticator app, add an account and scan this QR code.</p>
      <div class="tfa-qr">${qr}</div>
      <div class="tfa-key"><span>Can't scan? Enter this key:</span><code>${esc(pretty)}</code><button type="button" class="btn ghost sm" id="tfa-copy">Copy</button></div>
      <form id="tfa-f2"><label class="field"><span>6-digit code from the app</span><input class="input tfa-input" id="tfa-code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456"></label>
      <p class="auth-error" id="tfa-err"></p><div class="btn-row"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn primary" id="tfa-go">Turn on</button></div></form>`;
    $('[data-cancel]', step).onclick = close;
    $('#tfa-copy', step).onclick = () => { EG.copy(secret); toast('Key copied', icon('check')); };
    setTimeout(() => $('#tfa-code', step)?.focus(), 50);
    $('#tfa-f2', step).onsubmit = async (e) => {
      e.preventDefault();
      const go = $('#tfa-go', step); go.disabled = true; $('#tfa-err', step).textContent = '';
      try { codes((await api('POST', 'security/2fa/enable', { code: $('#tfa-code', step).value.replace(/\s/g, '') })).recoveryCodes); }
      catch (err) { go.disabled = false; $('#tfa-err', step).textContent = errMsg(err); $('#tfa-code', step).select(); }
    };
  }

  // 3) recovery codes, shown once
  function codes(list) {
    $('[data-close]', node).hidden = true;
    step.innerHTML = `<h2>Two-factor is on</h2><p class="lead">Save these recovery codes somewhere safe. Each one logs you in once if you lose your phone. You won't see them again.</p>
      <div class="tfa-codes">${list.map((c) => `<code>${esc(c)}</code>`).join('')}</div>
      <div class="btn-row"><button type="button" class="btn ghost" id="tfa-copy">Copy codes</button><button type="button" class="btn primary" id="tfa-done">I saved them</button></div>`;
    $('#tfa-copy', step).onclick = () => { EG.copy(list.join('\n')); toast('Recovery codes copied', icon('check')); };
    $('#tfa-done', step).onclick = close;
    toast('Two-factor authentication is on', icon('check'));
  }
}
function disable2faModal(done) {
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon('x')}</button>
    <h2>Turn off two-factor?</h2><p class="lead">Your account will only need your password to log in.</p>
    <form id="tfa-f"><label class="field"><span>Password</span><input class="input" id="tfa-pw" type="password" autocomplete="current-password"></label>
    <label class="field"><span>Code from your app, or a recovery code</span><input class="input tfa-input" id="tfa-code" autocomplete="one-time-code" maxlength="11" spellcheck="false"></label>
    <p class="auth-error" id="tfa-err"></p><div class="btn-row"><button type="button" class="btn ghost" data-cancel>Cancel</button><button class="btn danger" id="tfa-go">Turn off</button></div></form></div>`);
  const { close } = openModal(node, { onClose: done });
  $('[data-close]', node).onclick = close;
  $('[data-cancel]', node).onclick = close;
  setTimeout(() => $('#tfa-pw', node)?.focus(), 50);
  $('#tfa-f', node).onsubmit = async (e) => {
    e.preventDefault();
    const go = $('#tfa-go', node); go.disabled = true; $('#tfa-err', node).textContent = '';
    try {
      await api('POST', 'security/2fa/disable', { password: $('#tfa-pw', node).value, code: $('#tfa-code', node).value.trim() });
      toast('Two-factor authentication is off', icon('check'));
      close();
    } catch (err) { go.disabled = false; $('#tfa-err', node).textContent = err.status === 0 ? "Couldn't reach the server." : err.message || 'Something went wrong.'; }
  };
}

function wireVoiceSettings(root) {
  const sel = { mic: $('#vv-mic', root), speaker: $('#vv-spk', root), cam: $('#vv-cam', root) };
  const key = { mic: 'micId', speaker: 'speakerId', cam: 'camId' };
  let test = null, alive = true;
  const fill = async () => {
    const d = await listDevices();
    if (!alive) return;
    for (const k of Object.keys(sel)) {
      const list = d[k];
      const cur = deviceOk(list, settings[key[k]]) ? settings[key[k]] : '';
      sel[k].innerHTML = `<option value="">Windows default</option>` + list.map((x, i) => `<option value="${esc(x.deviceId)}">${esc(x.label || `${k === 'cam' ? 'Camera' : k === 'mic' ? 'Microphone' : 'Speaker'} ${i + 1}`)}</option>`).join('');
      sel[k].value = cur;
      sel[k].disabled = false;
    }
    if (!d.speaker.length && !('setSinkId' in HTMLMediaElement.prototype)) sel.speaker.disabled = true;
  };
  const stopTest = () => {
    if (!test) return;
    cancelAnimationFrame(test.raf);
    test.stream.getTracks().forEach((t) => t.stop());
    try { test.ctx.close(); } catch {}
    test = null;
    const lvl = $('#vv-level', root); if (lvl) lvl.style.width = '0%';
    const b = $('#vv-test', root); if (b) { b.textContent = "Let's Check"; b.classList.remove('primary'); }
  };
  const startTest = async () => {
    stopTest();
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: settings.micId ? { deviceId: { exact: settings.micId } } : true }); }
    catch { return toast("Couldn't open that microphone", icon('micOff')); }
    if (!alive) return stream.getTracks().forEach((t) => t.stop());
    const ctx = new AudioContext();
    const an = ctx.createAnalyser(); an.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    test = { stream, ctx, raf: 0 };
    const b = $('#vv-test', root); b.textContent = 'Stop Testing'; b.classList.add('primary');
    const lvl = $('#vv-level', root);
    const tick = () => {
      an.getByteTimeDomainData(buf);
      let sum = 0; for (const v of buf) { const x = (v - 128) / 128; sum += x * x; }
      const pct = Math.min(100, Math.sqrt(sum / buf.length) * 400);
      lvl.style.width = pct + '%';
      lvl.classList.toggle('hot', pct > 12);
      test.raf = requestAnimationFrame(tick);
    };
    tick();
  };
  for (const k of Object.keys(sel)) sel[k].onchange = async () => {
    settings[key[k]] = sel[k].value; saveSettings();
    if (CALL?.call) await applyCallDevices(CALL.call);
    if (k === 'mic' && test) startTest();
  };
  $('#vv-test', root).onclick = () => (test ? stopTest() : startTest());
  $('#vv-play', root).onclick = () => Sound.file('test', playTestTune, { sinkId: settings.speakerId });
  async function playTestTune() {
    const ctx = new AudioContext();
    if (settings.speakerId && ctx.setSinkId) { try { await ctx.setSinkId(settings.speakerId); } catch {} }
    const g = ctx.createGain(); g.connect(ctx.destination);
    const now = ctx.currentTime;
    [[660, 0], [880, 0.16], [1175, 0.32]].forEach(([f, t]) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const e = ctx.createGain(); e.gain.setValueAtTime(0, now + t); e.gain.linearRampToValueAtTime(0.25 * settings.volume + 0.05, now + t + 0.02); e.gain.exponentialRampToValueAtTime(0.001, now + t + 0.5);
      o.connect(e).connect(g); o.start(now + t); o.stop(now + t + 0.55);
    });
    setTimeout(() => ctx.close().catch(() => {}), 1200);
  }
  const onChange = () => fill();
  navigator.mediaDevices.addEventListener('devicechange', onChange);
  fill();
  return () => { alive = false; stopTest(); navigator.mediaDevices.removeEventListener('devicechange', onChange); };
}

function wireProfileEditor(root, rerender) {
  const file = $('#pe-file', root);
  let kind = 'pfp';
  $('#pe-banner', root).onclick = (e) => { kind = e.target.closest('#pe-pfp') ? 'pfp' : 'banner'; file.click(); };
  file.onchange = async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) return toast('That image is over 8 MB', icon('x'));
    $('#pe-status', root).textContent = 'Uploading…';
    const r = await EG.upload(kind, new Uint8Array(await f.arrayBuffer()), f.type || 'image/jpeg');
    if (!r.ok) { $('#pe-status', root).textContent = r.status === 0 ? "Couldn't reach EverGlow." : `Upload failed (${r.error || r.status}).`; return; }
    const url = r.data?.url;
    if (url) {
      const busted = url + (url.includes('?') ? '&' : '?') + 't=' + Date.now();
      if (kind === 'pfp') { S.me.pfp_url = busted; cacheUser(meId(), { pfp: busted }); } else S.me.banner_url = busted;
    }
    toast(kind === 'pfp' ? 'Avatar updated' : 'Banner updated', icon('check'));
    rerender(); renderUserPanel();
  };
  $('#pe-user', root).oninput = () => { $('#pe-user-err', root).textContent = ''; };
  $('#pe-save', root).onclick = async () => {
    const username = $('#pe-user', root).value.trim();
    // Same rules as the Android app's EditProfileFragment.
    const err = !username ? "Username can't be blank" : username.length < 2 ? 'Username must be at least 2 characters'
      : /\s/.test(username) ? "Username can't contain spaces" : username !== username.toLowerCase() ? "Username can't contain uppercase letters" : '';
    if (err) { $('#pe-user-err', root).textContent = err; return; }
    const btn = $('#pe-save', root); btn.disabled = true; $('#pe-status', root).textContent = 'Saving…';
    try {
      const body = { displayName: $('#pe-name', root).value.trim(), username, pronouns: $('#pe-pro', root).value.trim(), bio: $('#pe-bio', root).value.trim() };
      await api('PUT', 'profile', body);
      Object.assign(S.me, { display_name: body.displayName, username, pronouns: body.pronouns, bio: body.bio });
      cacheUser(meId(), { name: nameOf(S.me), username });
      Sound.pop(); toast('Profile saved', icon('check'));
      rerender(); renderUserPanel();
    } catch (e) {
      btn.disabled = false;
      $('#pe-status', root).textContent = e.status === 409 ? 'That username is already taken.' : e.status === 0 ? "Couldn't reach EverGlow." : `Couldn't save (${e.message}).`;
      if (e.status === 409) $('#pe-user-err', root).textContent = 'That username is already taken';
    }
  };
}

// =========================================================
//  Auth
// =========================================================
function showAuth(mode = 'login', note = '') {
  const signup = mode === 'signup';
  const box = $('#auth');
  box.hidden = false;
  $('#app').style.visibility = 'hidden';
  box.innerHTML = `<form class="auth-card" id="auth-form" autocomplete="on">
      <img class="logo" src="assets/logo.webp" alt="">
      <h2>${signup ? 'Create an account' : 'Welcome back'}</h2>
      <p class="lead">${signup ? 'Create an account to get started' : 'Log in to continue'}</p>
      ${signup ? `<label class="field"><span>Display name</span><input class="input" id="auth-name" maxlength="64" autocomplete="nickname"></label>
      <label class="field"><span>Username <small class="opt">optional</small></span><input class="input" id="auth-user" maxlength="32" autocomplete="username" placeholder="lowercase letters, numbers, _ and ."></label>` : ''}
      <label class="field"><span>Email</span><input class="input" id="auth-email" type="email" autocomplete="email"></label>
      <label class="field"><span>Password</span><input class="input" id="auth-pass" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}"></label>
      ${signup ? '' : '<button type="button" class="auth-forgot" id="auth-forgot">Forgot your password?</button>'}
      <p class="auth-error" id="auth-error">${esc(note)}</p>
      <button class="btn primary" id="auth-submit">${signup ? 'Sign up' : 'Log in'}</button>
      <button type="button" class="auth-switch" id="auth-switch">${signup ? 'Already have an account? Log in' : "Don't have an account? Sign up"}</button>
    </form>`;
  $('#auth-switch').onclick = () => showAuth(signup ? 'login' : 'signup');
  if (!signup) $('#auth-forgot').onclick = () => showForgot($('#auth-email').value.trim());
  setTimeout(() => (signup ? $('#auth-name') : $('#auth-email'))?.focus(), 50);
  $('#auth-form').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('#auth-email').value.trim(), password = $('#auth-pass').value, errEl = $('#auth-error');
    // Same validation as the Android LoginFragment.
    if (!email.includes('@')) { errEl.textContent = 'Enter a valid email'; return; }
    if (password.length < 8) { errEl.textContent = 'Password must be at least 8 characters'; return; }
    const displayName = signup ? $('#auth-name').value.trim() : '';
    const username = signup ? $('#auth-user').value.trim().toLowerCase().replace(/^@/, '') : '';
    if (signup && !displayName) { errEl.textContent = 'Enter a display name'; return; }
    if (signup && username && !/^[a-z0-9_.]{3,32}$/.test(username)) { errEl.textContent = 'Username must be 3-32 lowercase letters, numbers, underscores or periods'; return; }
    const btn = $('#auth-submit'); btn.disabled = true; btn.textContent = signup ? 'Creating account…' : 'Logging in…'; errEl.textContent = '';
    const r = await EG.authSubmit(signup ? 'signup' : 'login', email, password, { displayName, username });
    if (r.ok) { box.hidden = true; box.innerHTML = ''; startSession(); return; }
    if (r.twoFactor) return showTwoFactor();
    btn.disabled = false; btn.textContent = signup ? 'Sign up' : 'Log in';
    errEl.textContent = [400, 409, 429].includes(r.status) && r.error ? r.error
      : ({ 401: 'Incorrect email or password', 409: 'An account with that email already exists', 400: 'Enter a valid email and a password of at least 8 characters' })[r.status]
      || (r.status === 0 ? "Couldn't reach the server. Check your connection." : 'Something went wrong. Try again.');
  };
}

function authCard(inner) {
  const box = $('#auth');
  box.hidden = false;
  $('#app').style.visibility = 'hidden';
  box.innerHTML = `<form class="auth-card" id="auth-form" autocomplete="on"><img class="logo" src="assets/logo.webp" alt="">${inner}</form>`;
  return box;
}
function showForgot(email = '') {
  authCard(`<h2>Forgot your password?</h2>
      <p class="lead">Enter the email you signed up with and we'll send you a link to set a new password.</p>
      <label class="field"><span>Email</span><input class="input" id="auth-email" type="email" autocomplete="email" value="${esc(email)}"></label>
      <p class="auth-error" id="auth-error"></p>
      <button class="btn primary" id="auth-submit">Send reset link</button>
      <button type="button" class="auth-switch" id="auth-back">Back to log in</button>`);
  $('#auth-back').onclick = () => showAuth('login');
  setTimeout(() => $('#auth-email')?.focus(), 50);
  $('#auth-form').onsubmit = async (e) => {
    e.preventDefault();
    const to = $('#auth-email').value.trim(), errEl = $('#auth-error');
    if (!to.includes('@')) { errEl.textContent = 'Enter a valid email'; return; }
    const btn = $('#auth-submit'); btn.disabled = true; btn.textContent = 'Sending…'; errEl.textContent = '';
    const r = await EG.authForgot(to);
    if (r.ok) {
      authCard(`<h2>Check your email</h2>
        <p class="lead">If <b>${esc(to)}</b> has an EverGlow account, a link to reset your password is on its way. It works once, for the next hour. Check your spam folder if you don't see it.</p>
        <button class="btn primary" id="auth-done">Back to log in</button>`);
      $('#auth-form').onsubmit = (ev) => { ev.preventDefault(); showAuth('login'); };
      return;
    }
    btn.disabled = false; btn.textContent = 'Send reset link';
    errEl.textContent = r.status === 0 ? "Couldn't reach the server. Check your connection." : r.error || 'Something went wrong. Try again.';
  };
}
function showTwoFactor() {
  authCard(`<h2>Two-factor authentication</h2>
      <p class="lead">Enter the 6-digit code from your authenticator app.</p>
      <label class="field"><span>Code</span><input class="input tfa-input" id="auth-code" autocomplete="one-time-code" maxlength="11" spellcheck="false" placeholder="123456"></label>
      <p class="auth-hint">Lost your phone? Enter one of your recovery codes instead.</p>
      <p class="auth-error" id="auth-error"></p>
      <button class="btn primary" id="auth-submit">Verify</button>
      <button type="button" class="auth-switch" id="auth-back">Back to log in</button>`);
  $('#auth-back').onclick = () => showAuth('login');
  setTimeout(() => $('#auth-code')?.focus(), 50);
  $('#auth-form').onsubmit = async (e) => {
    e.preventDefault();
    const code = $('#auth-code').value.trim(), errEl = $('#auth-error');
    if (!code) { errEl.textContent = 'Enter the code from your app'; return; }
    const btn = $('#auth-submit'); btn.disabled = true; btn.textContent = 'Checking…'; errEl.textContent = '';
    const r = await EG.authTwoFactor(code);
    if (r.ok) { const box = $('#auth'); box.hidden = true; box.innerHTML = ''; startSession(); return; }
    if (r.expired) return showAuth('login', 'That took too long. Log in again.');
    btn.disabled = false; btn.textContent = 'Verify';
    errEl.textContent = r.status === 0 ? "Couldn't reach the server. Check your connection." : r.error || "That code didn't work.";
    $('#auth-code').select();
  };
}

async function startSession() {
  $('#app').style.visibility = '';
  $('#app').classList.add('in');
  S.view = { kind: 'friends', tab: 'online' };
  renderAll();
  try {
    S.me = await api('GET', 'profile');
    cacheUser(meId(), { name: nameOf(S.me), username: S.me.username, pfp: S.me.pfp_url, status: 'online' });
    S.badges = {}; S.badgeNotes = {}; S.badgeHidden = {}; S.badgeAdmin = false;
    wantBadges(meId());
    await Promise.all([refreshLists(), refreshRequests(false), refreshServers().catch(() => {})]);
    if (!S.friends.some((f) => normStatus(f.status) !== 'offline')) S.view.tab = 'all';
  } catch (e) {
    if (e.status === 401) return; // the auth:expired handler takes over
    toast("Couldn't load everything from EverGlow — retrying in the background", icon('x'));
  }
  renderAll();
  startLoops();
}

function stopSession() {
  stopLoops(); closeSocket(); endCall(true);
  Object.assign(S, { servers: [], srv: {}, me: null, friends: [], requests: [], convos: [], unread: {}, users: {}, messages: {}, hasMore: {}, view: { kind: 'friends', tab: 'online' }, typing: null, baselined: false });
  $$('.overlay').forEach((o) => o.remove());
  closePopovers();
}
async function logout() { stopSession(); await EG.logout(); showAuth('login'); }
EG.onAuthExpired(() => { stopSession(); EG.logout(); showAuth('login', 'Your session expired. Please log in again.'); });
EG.onNotifyClick((convId) => { if (convId === 'requests') return S.me && showRequests(); const c = S.convos.find((x) => x.conversation_id === convId); if (c) openConversation(c.conversation_id, c.other_user_id); });

// =========================================================
//  Events
// =========================================================
document.addEventListener('click', (e) => {
  const t = e.target;
  if (!t.closest('.profile-card, .emoji-pop, #cmp-emoji, .dropdown, #sidebar-header')) closePopovers();
  if (t.closest('.overlay')) return; // modals handle their own clicks

  const del = t.closest('[data-del]'); if (del) return deleteMessage(del.dataset.del, e.shiftKey);
  const action = t.closest('[data-action]')?.dataset.action;
  if (action === 'home' || action === 'friends') { closeSocket(); S.view = { kind: 'friends', tab: S.view.tab || 'online' }; return renderAll(); }
  if (action === 'add-server') return S.serversMissing ? toast("Servers aren't switched on yet — the EverGlow backend needs its update first", icon('x')) : addServerModal();
  if (action === 'new-channel') return channelModal(S.view.serverId, null, 'text');
  if (action === 'new-voice') return channelModal(S.view.serverId, null, 'voice');
  if (action === 'voice-leave') return endCall();
  if (action === 'voice-mic') return toggleMic();
  if (action === 'voice-deaf') return toggleDeafen();
  if (action === 'voice-cam') return toggleCam();
  if (action === 'voice-screen') return toggleScreen();
  if (action === 'voice-view') return $('.call')?.classList.contains('hidden') ? showCallView() : hideCallView();
  if (action === 'voice-goto') {
    if (CALL?.kind === 'voice') return S.view.serverId === CALL.serverId ? showCallView() : openServer(CALL.serverId);
    if (CALL?.kind === 'dm') return showCallView();
    return;
  }
  if (action === 'toggle-members') { settings.showMembers = settings.showMembers === false; saveSettings(); renderMembers(); t.closest('button').classList.toggle('on', settings.showMembers); return; }
  if (S.view.kind === 'channel' && t.closest('#sidebar-header')) return toggleServerMenu();
  const srvBtn = t.closest('[data-server]'); if (srvBtn) return openServer(srvBtn.dataset.server);
  const editCh = t.closest('[data-edit-channel]'); if (editCh) { e.stopPropagation(); return channelModal(S.view.serverId, editCh.dataset.editChannel); }
  const chan = t.closest('[data-channel]'); if (chan) return openChannel(S.view.serverId, chan.dataset.channel);
  const vc = t.closest('[data-voice]'); if (vc) return joinVoice(S.view.serverId, vc.dataset.voice);
  const addF = t.closest('[data-add-friend]');
  if (addF) {
    closePopovers();
    return api('POST', 'friends/request', { username: addF.dataset.addFriend })
      .then((r) => toast(r?.status === 'accepted' ? 'You are now friends' : 'Friend request sent', icon('userPlus')))
      .catch((ex) => toast(esc(ex.message), icon('x')));
  }
  if (action === 'settings') return openSettings('account');
  if (action === 'new-dm') return newDmModal();

  const tab = t.closest('.fr-tabs [data-tab]');
  if (tab) { S.view.tab = tab.dataset.tab; return renderFriends(); }

  const acc = t.closest('[data-req-accept]'); if (acc) return respondRequest(acc.dataset.reqAccept, true);
  const dec = t.closest('[data-req-decline]'); if (dec) return respondRequest(dec.dataset.reqDecline, false);
  const msg = t.closest('[data-msg]'); if (msg) { closePopovers(); return openWithUser(msg.dataset.msg); }
  const call = t.closest('[data-call]'); if (call) { closePopovers(); return startCall(call.dataset.call); }
  const retry = t.closest('[data-retry]'); if (retry) return retryMessage(retry.dataset.retry);

  const conv = t.closest('[data-conv]');
  if (conv) return openConversation(conv.dataset.conv, conv.dataset.other);

  const friendRow = t.closest('[data-friend]');
  if (friendRow) return openWithUser(friendRow.dataset.friend);

  const u = t.closest('.msg .av, .msg-author, .up-me, .ch-title .av, .mem, .vc-user');
  if (u) { e.stopPropagation(); return showProfile(u.dataset.user || u.closest('[data-user]').dataset.user, u); }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closePopovers(); if (CALL && !$('.overlay') && !$('.call')?.classList.contains('hidden')) hideCallView(); }
  if ((e.ctrlKey || e.metaKey) && e.key === ',' && S.me) { e.preventDefault(); openSettings(); }
  if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1 && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !$('.overlay') && $('#input')) $('#input').focus();
});
window.addEventListener('focus', () => {
  if (S.view.kind === 'dm' && (S.unread[S.view.userId] || 0) > 0) markRead(S.view.convId, S.view.userId);
});

$('#tb-min').onclick = () => EG.minimize();
$('#tb-max').onclick = () => EG.maximize();
$('#tb-close').onclick = () => EG.close();

// =========================================================
//  Splash + boot
// =========================================================
function runSplash() {
  const splash = $('#splash');
  if (settings.startupSound) Sound.startup();
  let done = false;
  const statusP = EG.authStatus();
  const finish = async () => {
    if (done) return; done = true;
    const { loggedIn } = await statusP;
    splash.classList.add('out');
    if (loggedIn) startSession(); else showAuth('login');
    setTimeout(() => splash.remove(), 500);
  };
  setTimeout(finish, settings.reducedMotion ? 1000 : 2200);
  splash.addEventListener('click', finish);
}

applyDisplaySettings();
EG.setCloseToTray(settings.closeToTray);
runSplash();
