Object.assign(ICON_PATHS, {
  play: '<path d="M7 4v16l13-8z"/>',
  pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>',
  poll: '<path d="M4 20h16M7 16V9M12 16V4M17 16v-5"/>',
  smilePlus: '<path d="M22 11v1a10 10 0 1 1-9-10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01M16 5h6M19 2v6"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM15 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14"/>',
  film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4"/>',
  sparkle: '<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'
});
const BOT_ID = "everglow-updates";
const serverNow = () => Date.now() + (S.clockSkew || 0);
const lsGet = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v ?? d;
  } catch {
    return d;
  }
};
const lsSet = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
  }
};
const fmtDur = (s) => {
  s = Math.max(0, Math.round(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
function findMsg(id) {
  for (const list of Object.values(S.messages)) {
    const m = (list || []).find((x) => x.id === id);
    if (m) return m;
  }
  return null;
}
function redrawMsg(id) {
  const node = $(`#messages .msg[data-id="${CSS.escape(id)}"]`), m = findMsg(id);
  if (!node || !m) return;
  const fresh = el(msgHTML(m, node.classList.contains("cont")));
  node.replaceWith(fresh);
}
function botFix() {
  if (S.users[BOT_ID]) S.users[BOT_ID] = { ...S.users[BOT_ID], name: "EverGlow Updates", pfp: "assets/logo.webp", status: "offline", bot: true };
}
window.cacheSenders = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  botFix();
  return r;
})(cacheSenders);
window.receiveMessage = ((orig) => function(m, ...a) {
  if (m && m.sender_id === BOT_ID) cacheUser(BOT_ID, { name: "EverGlow Updates" });
  botFix();
  return orig.call(this, m, ...a);
})(receiveMessage);
function reactionsHTML(m) {
  const list = (m.reactions || []).filter((r) => r.users?.length);
  if (!list.length) return "";
  return `<div class="reacts">${list.map((r) => {
    const mine = r.users.includes(meId());
    const names = r.users.slice(0, 6).map((u) => user(u).name).join(", ") + (r.users.length > 6 ? ` and ${r.users.length - 6} more` : "");
    return `<button type="button" class="react ${mine ? "mine" : ""}" data-react-toggle="${esc(m.id)}" data-emoji="${esc(r.emoji)}" data-tip="${esc(names)}"><span class="re">${esc(r.emoji)}</span><span class="rc">${r.users.length}</span></button>`;
  }).join("")}<button type="button" class="react add" data-react="${esc(m.id)}" data-tip="Add Reaction">${icon("smilePlus")}</button></div>`;
}
function pollHTML(m) {
  const p = m.poll;
  if (!p || !Array.isArray(p.options)) return "";
  const votes = p.votes || p.options.map(() => []);
  const voters = new Set(votes.flat());
  const total = voters.size;
  const mine = votes.map((v) => (v || []).includes(meId()));
  const voted = mine.some(Boolean);
  const most = Math.max(0, ...votes.map((v) => (v || []).length));
  return `<div class="poll" data-poll="${esc(m.id)}">
    <div class="poll-q">${icon("poll")}<span>${esc(p.question)}</span></div>
    <div class="poll-sub">${p.multi ? "Pick one or more answers" : "Pick one answer"}</div>
    ${p.options.map((o, i) => {
    const n = (votes[i] || []).length, pct = total ? Math.round(n / total * 100) : 0;
    return `<button type="button" class="poll-opt ${mine[i] ? "mine" : ""} ${voted && n === most && n ? "top" : ""}" data-vote="${i}">
        <span class="po-fill" style="width:${voted ? pct : 0}%"></span>
        <span class="po-check">${mine[i] ? icon("check") : ""}</span><span class="po-text">${esc(o)}</span>
        ${voted ? `<span class="po-pct">${pct}%</span>` : ""}</button>`;
  }).join("")}
    <div class="poll-foot">${total} ${total === 1 ? "vote" : "votes"}${voted ? " · click your answer again to take it back" : ""}</div></div>`;
}
window.attHTML = ((orig) => function(m) {
  const list = m.attachments || [];
  const audio = list.filter((a) => a.type === "audio"), rest = list.filter((a) => a.type !== "audio");
  const top = rest.length ? orig.call(this, { ...m, attachments: rest }) : "";
  return top + audio.map((a) => `<div class="vm" data-vm>
    <button type="button" class="vm-play" data-vm-play data-tip="Play">${icon("play")}</button>
    <div class="vm-mid">${a.voice ? "" : `<div class="vm-name">${esc(a.name || "Audio")}</div>`}<div class="vm-bar" data-vm-seek><div class="vm-fill"></div></div></div>
    <span class="vm-time" data-dur="${a.dur || 0}">${fmtDur(a.dur)}</span>
    <audio src="${esc(a.url)}" preload="metadata"></audio></div>`).join("");
})(attHTML);
window.msgHTML = ((orig) => function(m, cont, preview) {
  let html = orig.call(this, m, cont, preview);
  if (preview || html.includes("blocked-msg")) return html;
  const live = !m.pending && !m.failed;
  if (m.sender_id === BOT_ID) html = html.replace(/(<span class="msg-author"[^>]*>[^<]*<\/span>)/, `$1<span class="bot-tag">${icon("check")}BOT</span>`);
  if (live) {
    const btn = `<button class="mt-btn" data-react="${esc(m.id)}" data-tip="Add Reaction">${icon("smilePlus")}</button>`;
    if (html.includes('<div class="msg-tools">')) html = html.replace('<div class="msg-tools">', `<div class="msg-tools">${btn}`);
    else html = html.replace(/^(<div class="msg [^>]*>)/, `$1<div class="msg-tools">${btn}</div>`);
  }
  const extra = pollHTML(m) + (live ? reactionsHTML(m) : "");
  if (extra) html = html.replace(/<\/div><\/div>\s*$/, `${extra}</div></div>`);
  return html;
})(msgHTML);
const QUICK = ["👍", "❤️", "😂", "😮", "😭", "🔥", "💀", "🙏"];
function reactPicker(msgId, anchor) {
  closePopovers();
  const all = [...new Set([...QUICK, ...EMOJIS])];
  const pop = el(`<div class="emoji-pop react-pop dropdown">${all.map((e) => `<button type="button" data-pick="${e}">${e}</button>`).join("")}</div>`);
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px";
  pop.style.top = (r.top - h - 6 > 8 ? r.top - h - 6 : Math.min(innerHeight - h - 8, r.bottom + 6)) + "px";
  pop.onclick = (e) => {
    const b = e.target.closest("[data-pick]");
    if (!b) return;
    e.stopPropagation();
    pop.remove();
    toggleReaction(msgId, b.dataset.pick);
  };
}
async function toggleReaction(msgId, emoji) {
  const m = findMsg(msgId);
  if (!m) return;
  const cur = (m.reactions || []).find((r) => r.emoji === emoji);
  const on = !(cur && cur.users.includes(meId()));
  const list = (m.reactions || []).map((r) => ({ ...r, users: [...r.users] }));
  let row = list.find((r) => r.emoji === emoji);
  if (!row) list.push(row = { emoji, users: [] });
  row.users = on ? [...new Set([...row.users, meId()])] : row.users.filter((u) => u !== meId());
  m.reactions = list.filter((r) => r.users.length);
  redrawMsg(msgId);
  try {
    const res = await api("POST", "reactions", { conversationId: m.conversation_id, messageId: msgId, emoji, on });
    m.reactions = res.reactions;
    redrawMsg(msgId);
  } catch (e) {
    toast(e.status === 404 && !e.message ? "Reactions need the updated EverGlow server" : esc(e.message || "Couldn't react"), icon("x"));
  }
}
async function vote(msgId, i) {
  const m = findMsg(msgId);
  if (!m?.poll) return;
  const votes = m.poll.votes || m.poll.options.map(() => []);
  const mine = votes.map((v, k) => v.includes(meId()) ? k : -1).filter((k) => k >= 0);
  let picks;
  if (m.poll.multi) picks = mine.includes(i) ? mine.filter((k) => k !== i) : [...mine, i];
  else picks = mine.includes(i) ? [] : [i];
  m.poll.votes = votes.map((v, k) => [...v.filter((u) => u !== meId()), ...picks.includes(k) ? [meId()] : []]);
  redrawMsg(msgId);
  try {
    const r = await api("POST", "polls/vote", { conversationId: m.conversation_id, messageId: msgId, options: picks });
    m.poll.votes = r.votes;
    redrawMsg(msgId);
  } catch (e) {
    toast(esc(e.message || "Couldn't vote"), icon("x"));
  }
}
let vmPlaying = null;
function vmUpdate(box) {
  const a = $("audio", box), d = isFinite(a.duration) && a.duration ? a.duration : +$(".vm-time", box).dataset.dur || 0;
  $(".vm-fill", box).style.width = d ? Math.min(100, a.currentTime / d * 100) + "%" : "0%";
  $(".vm-time", box).textContent = a.paused && !a.currentTime ? fmtDur(d) : fmtDur(a.currentTime);
  $(".vm-play", box).innerHTML = icon(a.paused ? "play" : "pause");
}
document.addEventListener("click", (e) => {
  const t = e.target;
  const play = t.closest("[data-vm-play]");
  if (play) {
    e.stopPropagation();
    const box = play.closest("[data-vm]"), a = $("audio", box);
    if (vmPlaying && vmPlaying !== a) vmPlaying.pause();
    if (a.paused) {
      vmPlaying = a;
      if (settings.speakerId && a.setSinkId) a.setSinkId(settings.speakerId).catch(() => {
      });
      a.play().catch(() => toast("Couldn't play that", icon("x")));
    } else a.pause();
    if (!a.dataset.wired) {
      a.dataset.wired = "1";
      ["timeupdate", "play", "pause", "ended", "loadedmetadata"].forEach((ev) => a.addEventListener(ev, () => {
        if (ev === "ended") a.currentTime = 0;
        vmUpdate(box);
      }));
    }
    return;
  }
  const seek = t.closest("[data-vm-seek]");
  if (seek) {
    e.stopPropagation();
    const a = $("audio", seek.closest("[data-vm]")), r = seek.getBoundingClientRect();
    if (isFinite(a.duration)) {
      a.currentTime = (e.clientX - r.left) / r.width * a.duration;
      vmUpdate(seek.closest("[data-vm]"));
    }
    return;
  }
  const add = t.closest("[data-react]");
  if (add) {
    e.stopPropagation();
    return reactPicker(add.dataset.react, add);
  }
  const tog = t.closest("[data-react-toggle]");
  if (tog) {
    e.stopPropagation();
    return toggleReaction(tog.dataset.reactToggle, tog.dataset.emoji);
  }
  const v = t.closest("[data-vote]");
  if (v) {
    e.stopPropagation();
    return vote(v.closest("[data-poll]").dataset.poll, +v.dataset.vote);
  }
  if (!t.closest(".plus-menu") && !t.closest("#cmp-attach")) $(".plus-menu")?.remove();
}, true);
EG.onWsEvent(({ conversationId, type, data }) => {
  if (type !== "frame" || !data) return;
  if (data.type === "reactions" && data.messageId) {
    const m = findMsg(data.messageId);
    if (m) {
      m.reactions = data.reactions || [];
      redrawMsg(m.id);
    }
  }
  if (data.type === "poll" && data.messageId) {
    const m = findMsg(data.messageId);
    if (m?.poll) {
      m.poll.votes = data.votes;
      redrawMsg(m.id);
    }
  }
  if (data.type === "send_error" && S.view.convId === conversationId) {
    const list = S.messages[conversationId] || [];
    const tmp = [...list].reverse().find((m) => m.pending);
    if (tmp) {
      clearTimeout(tmp.timer);
      markFailed(conversationId, tmp);
    }
    toast(esc(data.error || "Couldn't send that"), icon(data.retry_after ? "clock" : "x"));
    window.onSendBlocked?.(conversationId, data.error);
  }
});
window.decorateComposer = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  const btn = $("#cmp-attach");
  if (btn) {
    btn.dataset.tip = "More";
    btn.onclick = (e) => {
      e.stopPropagation();
      plusMenu(btn);
    };
  }
  return r;
})(decorateComposer);
function plusMenu(btn) {
  if ($(".plus-menu")) return $(".plus-menu").remove();
  closePopovers();
  const menu = el(`<div class="dropdown plus-menu">
    <button class="dd-item" data-pm="file">${icon("image")}<span>Image / Video</span></button>
    <button class="dd-item" data-pm="voice">${icon("mic")}<span>Voice Message</span></button>
    <button class="dd-item" data-pm="poll">${icon("poll")}<span>Poll</span></button></div>`);
  $("#composer").appendChild(menu);
  menu.onclick = (e) => {
    const b = e.target.closest("[data-pm]");
    if (!b) return;
    e.stopPropagation();
    menu.remove();
    if (b.dataset.pm === "file") $("#cmp-file")?.click();
    if (b.dataset.pm === "voice") startVoiceMessage();
    if (b.dataset.pm === "poll") pollModal();
  };
}
function pollModal() {
  if (!canSendHere()) return;
  const convId = S.view.convId;
  const node = el(`<div class="modal poll-modal"><button class="icon-btn x" data-close>${icon("x")}</button>
    <h2>Create a poll</h2><p class="lead">Everyone here can vote.</p>
    <form id="pl-form" autocomplete="off">
      <label class="field"><span>Question</span><input class="input" id="pl-q" maxlength="200" placeholder="What should we play tonight?"></label>
      <div class="field"><span>Answers</span><div id="pl-opts"></div><button type="button" class="link-btn" id="pl-add">+ Add another answer</button></div>
      <label class="pl-multi"><input type="checkbox" id="pl-multi"> Let people pick more than one answer</label>
      <p class="auth-error" id="pl-err"></p>
      <div class="btn-row"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Post Poll</button></div>
    </form></div>`);
  const { close } = openModal(node);
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  const box = $("#pl-opts", node);
  const addOpt = (focus) => {
    if ($$(".pl-opt", box).length >= 10) return;
    const row = el(`<div class="pl-opt"><input class="input" maxlength="80" placeholder="Answer ${$$(".pl-opt", box).length + 1}"><button type="button" class="icon-btn" data-tip="Remove">${icon("x")}</button></div>`);
    $("button", row).onclick = () => {
      if ($$(".pl-opt", box).length > 2) row.remove();
    };
    box.appendChild(row);
    $("#pl-add", node).hidden = $$(".pl-opt", box).length >= 10;
    if (focus) $("input", row).focus();
  };
  addOpt();
  addOpt();
  $("#pl-add", node).onclick = () => addOpt(true);
  setTimeout(() => $("#pl-q", node).focus(), 30);
  $("#pl-form", node).onsubmit = async (e) => {
    e.preventDefault();
    const poll = { question: $("#pl-q", node).value.trim(), options: $$(".pl-opt input", box).map((i) => i.value.trim()).filter(Boolean), multi: $("#pl-multi", node).checked };
    if (!poll.question) return $("#pl-err", node).textContent = "Write a question first.";
    if (poll.options.length < 2) return $("#pl-err", node).textContent = "Add at least 2 answers.";
    try {
      const saved = await api("POST", msgPath(convId), { content: "", poll });
      close();
      if (S.view.convId === convId) receiveMessage(saved);
    } catch (ex) {
      $("#pl-err", node).textContent = ex.status === 0 ? "Couldn't reach EverGlow." : ex.message;
    }
  };
}
let rec = null;
async function startVoiceMessage() {
  if (!canSendHere() || rec) return;
  if (!window.MediaRecorder) return toast("Recording isn't supported here", icon("micOff"));
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: settings.micId ? { deviceId: { exact: settings.micId }, echoCancellation: true, noiseSuppression: true } : { echoCancellation: true, noiseSuppression: true } });
  } catch {
    return toast("Couldn't use your microphone. Check it's allowed and plugged in.", icon("micOff"));
  }
  const type = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
  const mr = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 64e3 } : void 0);
  const chunks = [];
  const convId = S.view.convId;
  rec = { mr, stream, chunks, start: Date.now(), convId, send: false, timer: 0 };
  mr.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  mr.onstop = () => finishVoice();
  mr.start(250);
  const bar = el(`<div class="rec-bar"><span class="rec-dot"></span><span class="rec-time">0:00</span><span class="rec-note">Recording a voice message</span>
    <button type="button" class="btn ghost sm" data-rec="cancel">Cancel</button><button type="button" class="btn primary sm" data-rec="send">${icon("send")} Send</button></div>`);
  $("#composer")?.prepend(bar);
  bar.onclick = (e) => {
    const b = e.target.closest("[data-rec]");
    if (!b) return;
    rec.send = b.dataset.rec === "send";
    stopVoice();
  };
  rec.timer = setInterval(() => {
    const s = (Date.now() - rec.start) / 1e3;
    const t = $(".rec-time");
    if (t) t.textContent = fmtDur(s);
    if (s >= 300) {
      rec.send = true;
      stopVoice();
    }
    if (S.view.convId !== convId) {
      rec.send = false;
      stopVoice();
    }
  }, 250);
}
function stopVoice() {
  if (rec && rec.mr.state !== "inactive") rec.mr.stop();
}
async function finishVoice() {
  const r = rec;
  rec = null;
  clearInterval(r.timer);
  r.stream.getTracks().forEach((t) => t.stop());
  $(".rec-bar")?.remove();
  const dur = Math.round((Date.now() - r.start) / 1e3);
  if (!r.send) return;
  if (dur < 1) return toast("That was too short", icon("mic"));
  const mime = (r.mr.mimeType || "audio/webm").split(";")[0];
  const blob = new Blob(r.chunks, { type: mime });
  const up = await EG.upload("attachment", new Uint8Array(await blob.arrayBuffer()), mime);
  if (!up.ok || !up.data?.url) return toast(up.status === 415 ? "Voice messages need the updated EverGlow server" : `Couldn't send the voice message: ${esc(up.error || up.status)}`, icon("x"));
  if (S.view.convId !== r.convId) return;
  sendMessage("", { attachments: [{ url: up.data.url, type: "audio", name: "Voice message", size: blob.size, dur, voice: true }] });
}
let chanRead = null;
const readKey = () => "everglow.chanRead:" + meId();
function readMap() {
  if (!chanRead || chanRead.me !== meId()) chanRead = { me: meId(), map: lsGet(readKey(), {}) };
  return chanRead.map;
}
let saveT = 0;
function saveRead() {
  clearTimeout(saveT);
  saveT = setTimeout(() => lsSet(readKey(), readMap()), 400);
}
function markChanRead(id) {
  if (!id || !isChannelId(id)) return;
  const map = readMap(), now = serverNow();
  if ((map[id] || 0) < now) {
    map[id] = now;
    saveRead();
  }
}
function isUnread(sv, chId) {
  const last = sv?.channel_last?.[chId];
  if (!last) return false;
  const map = readMap();
  if (map[chId] === void 0) {
    map[chId] = last;
    saveRead();
    return false;
  }
  return last > map[chId];
}
const viewing = (id) => S.view.kind === "channel" && S.view.convId === id && !document.hidden;
function serverUnread(sv) {
  return Object.keys(sv?.channel_last || {}).some((id) => !viewing(id) && isUnread(sv, id));
}
window.renderServerSidebar = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  if (S.view.kind === "channel") markChanRead(S.view.convId);
  const sv = S.servers.find((x) => x.id === S.view.serverId);
  $$("#channel-list .ch[data-channel]").forEach((n) => {
    const on = !viewing(n.dataset.channel) && isUnread(sv, n.dataset.channel);
    n.classList.toggle("unread", on);
    if (on && !$(".unread-dot", n)) $(".label", n)?.insertAdjacentHTML("afterend", '<span class="unread-dot"></span>');
  });
  return r;
})(renderServerSidebar);
window.renderRail = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  $$("#servers .srv-btn[data-server]").forEach((b) => {
    const on = serverUnread(S.servers.find((x) => x.id === b.dataset.server));
    const srv = b.closest(".srv");
    if (on && !$(".srv-dot", srv)) srv.insertAdjacentHTML("beforeend", '<span class="srv-dot"></span>');
    if (!on) $(".srv-dot", srv)?.remove();
  });
  return r;
})(renderRail);
window.receiveMessage = ((orig) => function(m, ...a) {
  const r = orig.call(this, m, ...a);
  if (m && viewing(m.conversation_id)) markChanRead(m.conversation_id);
  return r;
})(receiveMessage);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && S.view.kind === "channel") {
    markChanRead(S.view.convId);
    renderRail();
    renderSidebar();
  }
});
window.renderThread = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  if (S.view.kind === "channel") {
    markChanRead(S.view.convId);
    const c = curServer()?.channels.find((x) => x.id === S.view.convId);
    const t = $("#chat-header .ch-topic");
    if (t && c?.topic) {
      t.textContent = c.topic;
      t.title = c.topic;
    }
  }
  paintCooldown();
  return r;
})(renderThread);
const statusLine = (p) => p && (p.status_text || p.status_emoji) ? `${p.status_emoji ? `<span class="cs-emoji">${esc(p.status_emoji)}</span>` : ""}${esc(p.status_text || "")}` : "";
window.renderUserPanel = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  const st = $("#user-panel .up-status");
  if (st && S.me) {
    const line = statusLine(S.me);
    st.innerHTML = line || `@${esc(S.me.username || "")}`;
    st.classList.add("up-cs");
    st.dataset.tip = line ? "Change custom status" : "Set a custom status";
  }
  return r;
})(renderUserPanel);
document.addEventListener("click", (e) => {
  if (e.target.closest("#user-panel .up-cs") || e.target.closest("[data-set-status]")) {
    e.stopPropagation();
    e.preventDefault();
    statusModal();
  }
}, true);
function statusModal() {
  closePopovers();
  const me = S.me || {};
  let emoji = me.status_emoji || "";
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon("x")}</button>
    <h2>Set a custom status</h2><p class="lead">Shows on your profile and in member lists.</p>
    <form id="cs-form" autocomplete="off">
      <div class="cs-row"><button type="button" class="cs-pick" id="cs-pick" data-tip="Pick an emoji">${emoji ? esc(emoji) : icon("smile")}</button>
        <input class="input" id="cs-text" maxlength="128" placeholder="What's happening?" value="${esc(me.status_text || "")}"></div>
      <div class="cs-emojis" id="cs-emojis" hidden></div>
      <p class="auth-error" id="cs-err"></p>
      <div class="btn-row"><button type="button" class="btn ghost" id="cs-clear" style="margin-right:auto">Clear Status</button><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div>
    </form></div>`);
  const { close } = openModal(node);
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  const box = $("#cs-emojis", node);
  box.appendChild(emojiPicker((e) => {
    emoji = emoji === e ? "" : e;
    $("#cs-pick", node).innerHTML = emoji ? esc(emoji) : icon("smile");
    box.hidden = true;
  }));
  box.addEventListener("ep-close", () => box.hidden = true);
  $("#cs-pick", node).onclick = () => {
    box.hidden = !box.hidden;
    if (!box.hidden) $(".ep-search input", box)?.focus();
  };
  setTimeout(() => $("#cs-text", node).focus(), 30);
  const save = async (status) => {
    try {
      const p = await api("PUT", "profile", { displayName: me.display_name || "", username: me.username || "", pronouns: me.pronouns || "", bio: me.bio || "", status });
      S.me = { ...S.me, ...p };
      close();
      renderUserPanel();
      renderMembers();
      toast(status.text || status.emoji ? "Custom status set" : "Custom status cleared", icon("smile"));
    } catch (ex) {
      $("#cs-err", node).textContent = ex.status === 0 ? "Couldn't reach EverGlow." : ex.message;
    }
  };
  $("#cs-clear", node).onclick = () => save({ text: "", emoji: "" });
  $("#cs-form", node).onsubmit = (e) => {
    e.preventDefault();
    save({ text: $("#cs-text", node).value.trim(), emoji });
  };
}
window.renderMembers = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  const d = curServer();
  if (d) $$("#members .mem[data-user]").forEach((n) => {
    const m = d.members.find((x) => x.user_id === n.dataset.user);
    const line = n.dataset.user === meId() ? statusLine(S.me) : statusLine(m);
    if (!line) return;
    const act = $(".mem-act", n);
    if (act) {
      act.innerHTML = line;
      act.classList.add("mem-cs");
    } else $(".mem-name", n)?.insertAdjacentHTML("afterend", `<div class="mem-act mem-cs">${line}</div>`);
  });
  return r;
})(renderMembers);
window.showProfile = ((orig) => function(id, ...a) {
  const r = orig.call(this, id, ...a);
  const card = $(".profile-card");
  if (!card) return r;
  const put = (p) => {
    if (!card.isConnected || $(".pc-cs", card)) return;
    const line = statusLine(p), mine = id === meId();
    const body = $(".pc-body", card);
    if (!body || !line && !mine) return;
    const tag = mine ? 'button type="button" data-set-status data-tip="' + (line ? "Change status" : "Set a custom status") + '"' : "div";
    const html = line ? `<span class="cs-t">${line}</span>` : `${icon("smilePlus")}<span>Add status</span>`;
    body.insertAdjacentHTML("afterbegin", `<${tag} class="pc-cs ${mine ? "mine" : ""} ${line ? "" : "empty"}">${html}</${mine ? "button" : "div"}>`);
  };
  if (id === meId()) put(S.me);
  else {
    const p = S.pubProfiles?.[id] || curServer()?.members.find((x) => x.user_id === id);
    if (p && "status_text" in p) put(p);
    else api("GET", `users/${encodeURIComponent(id)}/profile`).then((x) => {
      if (S.pubProfiles) S.pubProfiles[id] = { ...S.pubProfiles[id] || {}, ...x, at: Date.now() };
      put(x);
    }).catch(() => {
    });
  }
  return r;
})(showProfile);
const BG_KEY = "everglow.bg", BG_OPTS = "everglow.bgOpts";
function bgOpts() {
  return { dim: 35, see: 25, blur: 0, ...lsGet(BG_OPTS, {}) };
}
function applyBackground() {
  let img = null;
  try {
    img = localStorage.getItem(BG_KEY);
  } catch {
  }
  const root = document.documentElement;
  let layer = $("#app-bg");
  if (!img) {
    root.classList.remove("has-bg");
    layer?.remove();
    return;
  }
  const o = bgOpts();
  if (!layer) {
    layer = el('<div id="app-bg"><div class="bg-img"></div><div class="bg-dim"></div></div>');
    document.body.prepend(layer);
  }
  $(".bg-img", layer).style.backgroundImage = `url("${img}")`;
  $(".bg-img", layer).style.filter = o.blur ? `blur(${o.blur}px)` : "";
  $(".bg-dim", layer).style.opacity = o.dim / 100;
  root.style.setProperty("--bg-see", o.see + "%");
  root.classList.add("has-bg");
}
function shrinkImage(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = 0.88, out = c.toDataURL("image/jpeg", q);
      while (out.length > 32e5 && q > 0.4) {
        q -= 0.12;
        out = c.toDataURL("image/jpeg", q);
      }
      res(out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      rej(new Error("bad image"));
    };
    img.src = url;
  });
}
function backgroundEditor(pane) {
  if ($("#bg-box", pane)) return;
  const o = bgOpts();
  let has = false;
  try {
    has = !!localStorage.getItem(BG_KEY);
  } catch {
  }
  const box = el(`<div id="bg-box"><h3 class="set-h">App Background</h3>
    <div class="set-note">Put your own picture behind EverGlow. It's saved on this ${WEB ? "device" : "computer"} only.</div>
    <div class="bg-row"><div class="bg-prev" id="bg-prev"></div>
      <div class="bg-btns"><button type="button" class="btn primary" id="bg-pick">${has ? "Change Picture" : "Choose a Picture"}</button>
      <button type="button" class="btn ghost" id="bg-rm" ${has ? "" : "hidden"}>Remove</button>
      <input type="file" id="bg-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></div></div>
    <div class="bg-sliders" ${has ? "" : "hidden"}>
      <label class="bg-sl"><span>Darken</span><input type="range" min="0" max="85" value="${o.dim}" data-bgo="dim"><b>${o.dim}%</b></label>
      <label class="bg-sl"><span>See-through panels</span><input type="range" min="0" max="70" value="${o.see}" data-bgo="see"><b>${o.see}%</b></label>
      <label class="bg-sl"><span>Blur</span><input type="range" min="0" max="20" value="${o.blur}" data-bgo="blur"><b>${o.blur}px</b></label>
    </div></div>`);
  pane.appendChild(box);
  const prev = () => {
    let img = null;
    try {
      img = localStorage.getItem(BG_KEY);
    } catch {
    }
    $("#bg-prev", box).style.backgroundImage = img ? `url("${img}")` : "";
    $("#bg-prev", box).classList.toggle("empty", !img);
  };
  prev();
  $("#bg-pick", box).onclick = () => $("#bg-file", box).click();
  $("#bg-file", box).onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const data = await shrinkImage(f);
      localStorage.setItem(BG_KEY, data);
    } catch {
      return toast("Couldn't use that picture", icon("x"));
    }
    applyBackground();
    box.remove();
    backgroundEditor(pane);
  };
  $("#bg-rm", box).onclick = () => {
    try {
      localStorage.removeItem(BG_KEY);
    } catch {
    }
    applyBackground();
    box.remove();
    backgroundEditor(pane);
  };
  $$("[data-bgo]", box).forEach((r) => {
    r.style.setProperty("--pct", (r.value - r.min) / (r.max - r.min) * 100 + "%");
    r.oninput = () => {
      const cur = bgOpts();
      cur[r.dataset.bgo] = +r.value;
      lsSet(BG_OPTS, cur);
      r.nextElementSibling.textContent = r.value + (r.dataset.bgo === "blur" ? "px" : "%");
      r.style.setProperty("--pct", (r.value - r.min) / (r.max - r.min) * 100 + "%");
      applyBackground();
    };
  });
}
new MutationObserver(() => {
  const grid = $(".settings .set-pane .theme-grid");
  if (grid) backgroundEditor(grid.closest(".set-pane"));
  addSettingsTabs();
}).observe(document.getElementById("modal-root") || document.body, { childList: true, subtree: true });
applyBackground();
settings.userVol = settings.userVol || {};
function tileUser(tile) {
  return $(".av[data-user]", tile)?.dataset.user || null;
}
function applyUserVolumes() {
  $$("#call-grid .tile").forEach((t) => {
    const uid = tileUser(t), a = $("audio", t);
    if (!a) return;
    if (CALL?.stage && (!uid || t.classList.contains("screen") || !stageIsSpeaker(uid))) {
      if (a.volume !== 0) a.volume = 0;
      return;
    }
    if (!uid) return;
    const v = settings.userVol[uid];
    const want = v === void 0 ? 1 : v;
    if (Math.abs(a.volume - want) > 1e-3) a.volume = want;
  });
}
setInterval(() => {
  if (CALL) applyUserVolumes();
}, 1e3);
function voiceSettingsModal() {
  closePopovers();
  const people = [...new Set($$("#call-grid .tile:not(.local):not(.screen)").map(tileUser).filter((u) => u && u !== meId()))];
  const node = el(`<div class="modal vs-modal"><button class="icon-btn x" data-close>${icon("x")}</button>
    <h2>Voice Settings</h2><p class="lead">Changes apply right away.</p>
    <div class="vv-grid">
      <label class="field"><span>Microphone</span><select class="input" id="vv-mic" disabled><option>Loading…</option></select></label>
      <label class="field"><span>Speaker</span><select class="input" id="vv-spk" disabled><option>Loading…</option></select></label>
      <label class="field" hidden><span>Camera</span><select class="input" id="vv-cam" disabled></select></label>
    </div>
    <div class="vv-test-row" hidden><button type="button" id="vv-test"></button><div id="vv-level"></div><button type="button" id="vv-play"></button></div>
    <h3 class="set-h">People in this call</h3>
    ${people.length ? people.map((u) => {
    const v = Math.round((settings.userVol[u] ?? 1) * 100);
    return `<div class="vs-person">${avatar(u, { status: false })}<span class="vs-name">${esc(user(u).name)}</span>
        <input type="range" min="0" max="100" value="${v}" data-uvol="${esc(u)}"><b>${v}%</b></div>`;
  }).join("") : '<div class="set-note">Nobody else is here yet.</div>'}
    <div class="btn-row"><button type="button" class="btn ghost" id="vs-all" style="margin-right:auto">All Voice & Video Settings</button><button type="button" class="btn primary" data-close>Done</button></div></div>`);
  let stop = () => {
  };
  const { close } = openModal(node, { onClose: () => stop() });
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  stop = wireVoiceSettings(node);
  $("#vs-all", node).onclick = () => {
    close();
    openSettings("voice");
  };
  $$("[data-uvol]", node).forEach((r) => {
    r.style.setProperty("--pct", r.value + "%");
    r.oninput = () => {
      settings.userVol[r.dataset.uvol] = +r.value / 100;
      saveSettings();
      r.nextElementSibling.textContent = r.value + "%";
      r.style.setProperty("--pct", r.value + "%");
      applyUserVolumes();
    };
  });
}
window.renderVoicePanel = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  const leave = $('#voice-panel [data-action="voice-leave"]');
  if (leave && !$("#voice-panel [data-vs]")) leave.insertAdjacentHTML("beforebegin", `<button class="icon-btn" data-vs data-tip="Voice Settings">${icon("sliders")}</button>`);
  return r;
})(renderVoicePanel);
new MutationObserver(() => {
  const bar = $("#call-root .call-bar");
  if (bar && !$("[data-vs]", bar)) $("#call-end", bar)?.insertAdjacentHTML("beforebegin", `<button data-vs data-tip="Voice Settings">${icon("sliders")}</button>`);
}).observe(document.getElementById("call-root") || document.body, { childList: true, subtree: true });
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-vs]")) {
    e.stopPropagation();
    voiceSettingsModal();
  }
}, true);
const EVENT_THEMES = { rainbow: "🌈 Rainbow", christmas: "🎄 Christmas", halloween: "🎃 Halloween", valentines: "💘 Valentine's", galaxy: "🌌 Galaxy" };
let liveTheme = null, liveMedia = null;
const doneMedia = new Set(lsGet("everglow.liveDone", []));
function applyLive(live) {
  if (!live) return;
  const theme = EVENT_THEMES[live.theme] ? live.theme : null;
  if (theme !== liveTheme) {
    const root = document.documentElement;
    Object.keys(EVENT_THEMES).forEach((k) => root.classList.remove("event-" + k));
    $("#ev-fx")?.remove();
    liveTheme = theme;
    if (theme) {
      root.classList.add("event-" + theme);
      if (theme === "christmas" || theme === "valentines" || theme === "galaxy") document.body.appendChild(el(`<div id="ev-fx" class="fx-${theme}"></div>`));
    }
  }
  const m = live.media;
  if (!m) {
    if (liveMedia) stopLiveMedia();
    return;
  }
  if (liveMedia?.id === m.id || doneMedia.has(m.id)) return;
  playLiveMedia(m);
}
window.applyLive = applyLive;
function markDone(id) {
  doneMedia.add(id);
  lsSet("everglow.liveDone", [...doneMedia].slice(-30));
}
function playLiveMedia(m) {
  stopLiveMedia();
  liveMedia = m;
  const video = m.type !== "audio";
  const node = el(video ? `<div id="live-media" class="lm-video"><video src="${esc(m.url)}" playsinline autoplay></video><button class="lm-x" data-tip="Close">${icon("x")}</button><button class="lm-tap" hidden>${icon("play")} Tap to play</button></div>` : `<div id="live-media" class="lm-audio"><span class="lm-eq"><i></i><i></i><i></i><i></i></span><span>Playing audio from EverGlow</span><audio src="${esc(m.url)}" autoplay></audio><button class="lm-tap" hidden>${icon("play")} Play</button><button class="lm-x" data-tip="Close">${icon("x")}</button></div>`);
  document.body.appendChild(node);
  const media = $("video, audio", node);
  media.volume = 1;
  if (settings.speakerId && media.setSinkId) media.setSinkId(settings.speakerId).catch(() => {
  });
  media.addEventListener("loadedmetadata", () => {
    const at = (serverNow() - m.started_at) / 1e3;
    if (at > 1.5 && isFinite(media.duration)) {
      if (at >= media.duration) {
        markDone(m.id);
        return stopLiveMedia();
      }
      media.currentTime = at;
    }
  }, { once: true });
  media.addEventListener("ended", () => {
    markDone(m.id);
    stopLiveMedia();
  });
  media.addEventListener("error", () => stopLiveMedia());
  const tryPlay = () => media.play().then(() => {
    $(".lm-tap", node).hidden = true;
  }).catch((e) => {
    if (e?.name === "NotAllowedError" && node.isConnected) $(".lm-tap", node).hidden = false;
  });
  tryPlay();
  $(".lm-tap", node).onclick = tryPlay;
  $(".lm-x", node).onclick = () => {
    markDone(m.id);
    stopLiveMedia();
  };
}
function stopLiveMedia() {
  const node = $("#live-media");
  if (node) {
    const media = $("video, audio", node);
    try {
      media.pause();
      media.removeAttribute("src");
      media.load();
    } catch {
    }
    node.remove();
  }
  liveMedia = null;
}
setTimeout(() => {
  if (S.me) api("GET", "live").then(applyLive).catch(() => {
  });
}, 2500);
function addSettingsTabs() {
  const nav = $(".settings-ov .set-nav > div");
  if (!nav || !S.badgeAdmin || $('[data-xtab="admin"]', nav)) return;
  const about = $('[data-tab="about"]', nav);
  about?.insertAdjacentHTML("beforebegin", `<button class="set-tab" data-xtab="admin">${icon("sparkle")} Admin Tools</button>`);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest(".set-nav [data-xtab]");
  if (b) {
    e.stopPropagation();
    const ov = b.closest(".settings-ov");
    $$(".set-tab", ov).forEach((x) => x.classList.toggle("active", x === b));
    const content = $(".set-content", ov);
    content.innerHTML = '<div class="set-pane" id="admin-pane"></div>';
    adminPane($("#admin-pane", content));
  }
}, true);
async function adminPane(pane) {
  pane.innerHTML = `<h2>Admin Tools</h2>
    <div class="set-note">Only EverGlow admins see this. Everything here affects everyone using EverGlow.</div>
    <h3 class="set-h">${icon("megaphone")} Post an update</h3>
    <div class="set-note" id="ad-ch">Finding the updates channel…</div>
    <textarea class="input ad-text" id="ad-text" maxlength="2000" rows="5" placeholder="**EverGlow 1.9.0** is out! What's new: …"></textarea>
    <div class="btn-row"><button type="button" class="btn primary" id="ad-post">Post as EverGlow Updates</button></div>
    <h3 class="set-h">${icon("palette")} Live theme</h3>
    <div class="set-note">Changes everyone's colors until you turn it off.</div>
    <div class="ev-grid" id="ad-themes"><button type="button" data-evt="">None</button>${Object.entries(EVENT_THEMES).map(([k, l]) => `<button type="button" data-evt="${k}" class="ev-${k}">${l}</button>`).join("")}</div>
    <h3 class="set-h">${icon("film")} Play a video or sound</h3>
    <div class="set-note">Plays an MP4 full screen, or an MP3, for one person or everyone who has EverGlow open. They can close it.</div>
    <div class="ad-media">
      <button type="button" class="btn ghost" id="ad-file">Choose MP4 or MP3</button><span id="ad-fname" class="set-note">No file chosen</span>
      <input type="file" id="ad-input" accept="video/mp4,video/webm,audio/mpeg,audio/mp4,audio/ogg,audio/wav,.mp3,.m4a" hidden>
    </div>
    <div class="ad-target"><label><input type="radio" name="ad-to" value="all" checked> Everyone</label><label><input type="radio" name="ad-to" value="one"> One person</label>
      <div class="ad-who" hidden><input class="input" id="ad-q" placeholder="Search by username"><div id="ad-res"></div></div></div>
    <div class="btn-row"><span class="set-note" id="ad-now" style="margin-right:auto"></span><button type="button" class="btn danger" id="ad-stop" hidden>Stop</button><button type="button" class="btn primary" id="ad-play" disabled>Play</button></div>`;
  let file = null, target = "all", who = null;
  const refresh = async () => {
    try {
      const cur = await api("GET", "admin/live");
      $$("#ad-themes [data-evt]", pane).forEach((b) => b.classList.toggle("on", (cur.theme?.theme || "") === b.dataset.evt));
      const m = cur.media;
      $("#ad-now", pane).textContent = m ? `Playing ${m.name || (m.type === "audio" ? "audio" : "a video")} for ${m.target === "all" ? "everyone" : user(m.target).name || "one person"}` : "";
      $("#ad-stop", pane).hidden = !m;
    } catch {
    }
  };
  api("GET", "admin/announce").then((r) => {
    $("#ad-ch", pane).innerHTML = r.channel ? `Posts in <b>#${esc(r.channel.name)}</b> in the EverGlow server.` : "Make a text channel called <b>updates</b> in the EverGlow server first.";
  }).catch((e) => {
    $("#ad-ch", pane).textContent = e.status === 404 ? "Admin tools need the updated EverGlow server." : e.message;
  });
  refresh();
  $("#ad-post", pane).onclick = async () => {
    const content = $("#ad-text", pane).value.trim();
    if (!content) return;
    if (!await confirmModal({ title: "Post this update?", body: "Everyone in the EverGlow server will see it in the updates channel.", confirm: "Post", danger: false })) return;
    try {
      const r = await api("POST", "admin/announce", { content });
      $("#ad-text", pane).value = "";
      toast(`Posted in #${esc(r.channel.name)}`, icon("megaphone"));
    } catch (e) {
      toast(esc(e.message), icon("x"));
    }
  };
  $("#ad-themes", pane).onclick = async (e) => {
    const b = e.target.closest("[data-evt]");
    if (!b) return;
    try {
      await api("POST", "admin/live", { theme: b.dataset.evt || null });
      applyLive({ theme: b.dataset.evt || null, media: liveMedia });
      refresh();
      toast(b.dataset.evt ? `${EVENT_THEMES[b.dataset.evt]} theme is on for everyone` : "Live theme turned off", icon("palette"));
    } catch (ex) {
      toast(esc(ex.message), icon("x"));
    }
  };
  $("#ad-file", pane).onclick = () => $("#ad-input", pane).click();
  $("#ad-input", pane).onchange = (e) => {
    file = e.target.files[0] || null;
    e.target.value = "";
    $("#ad-fname", pane).textContent = file ? `${file.name} (${(file.size / 1048576).toFixed(1)} MB)` : "No file chosen";
    $("#ad-play", pane).disabled = !file;
  };
  pane.addEventListener("change", (e) => {
    if (e.target.name !== "ad-to") return;
    target = e.target.value;
    $(".ad-who", pane).hidden = target !== "one";
  });
  let qT = 0;
  $("#ad-q", pane).oninput = (e) => {
    clearTimeout(qT);
    qT = setTimeout(async () => {
      const q = e.target.value.trim();
      if (!q) {
        $("#ad-res", pane).innerHTML = "";
        return;
      }
      const list = await api("GET", `admin/users?q=${encodeURIComponent(q)}`).catch(() => []);
      list.forEach((u) => cacheUser(u.user_id, { name: u.display_name || u.username, username: u.username, pfp: u.pfp_url }));
      $("#ad-res", pane).innerHTML = list.map((u) => `<button type="button" class="ad-u ${who === u.user_id ? "on" : ""}" data-who="${esc(u.user_id)}">${avatar(u.user_id, { status: false })}<span>${esc(u.display_name || u.username)} <small>@${esc(u.username || "")}</small></span></button>`).join("") || '<div class="set-note">Nobody found</div>';
    }, 250);
  };
  $("#ad-res", pane).onclick = (e) => {
    const b = e.target.closest("[data-who]");
    if (!b) return;
    who = b.dataset.who;
    $$(".ad-u", pane).forEach((x) => x.classList.toggle("on", x === b));
  };
  $("#ad-play", pane).onclick = async () => {
    if (!file) return;
    if (target === "one" && !who) return toast("Pick who to play it for", icon("x"));
    const btn = $("#ad-play", pane);
    btn.disabled = true;
    btn.textContent = "Uploading…";
    const mime = file.type || (/\.mp3$/i.test(file.name) ? "audio/mpeg" : /\.m4a$/i.test(file.name) ? "audio/mp4" : "");
    try {
      const up = await EG.upload("attachment", new Uint8Array(await file.arrayBuffer()), mime);
      if (!up.ok || !up.data?.url) throw new Error(up.status === 413 ? "That file is over 25 MB" : up.error || `Upload failed (${up.status})`);
      await api("POST", "admin/live", { media: { url: up.data.url, type: mime.startsWith("audio/") ? "audio" : "video", target: target === "one" ? who : "all", name: file.name } });
      toast(`Playing for ${target === "one" ? esc(user(who).name) : "everyone"}`, icon("film"));
      refresh();
    } catch (ex) {
      toast(esc(ex.message), icon("x"));
    }
    btn.disabled = false;
    btn.textContent = "Play";
  };
  $("#ad-stop", pane).onclick = async () => {
    try {
      await api("POST", "admin/live", { media: null });
      stopLiveMedia();
      refresh();
      toast("Stopped", icon("x"));
    } catch (ex) {
      toast(esc(ex.message), icon("x"));
    }
  };
}
let editing = null;
const canEdit = (m) => m && m.sender_id === meId() && !m.pending && !m.failed && !m.poll && !String(m.id).startsWith("tmp-") && (m.content || "").length > 0 && !(typeof gifOnly === "function" && gifOnly(m)) && canSendHere();
window.msgHTML = ((orig) => function(m, cont, preview) {
  let html = orig.call(this, m, cont, preview);
  if (preview || html.includes("blocked-msg")) return html;
  if (m.edited_at) html = html.replace('<div class="msg-body ', '<div class="msg-body edited ');
  if (canEdit(m)) {
    const btn = `<button class="mt-btn" data-edit="${esc(m.id)}" data-tip="Edit">${icon("pencil")}</button>`;
    html = html.includes('<div class="msg-tools">') ? html.replace(/(<div class="msg-tools">[\s\S]*?)(<button class="mt-btn danger"|<\/div>)/, `$1${btn}$2`) : html;
  }
  if (editing && editing.id === m.id) {
    const box = `<div class="msg-edit"><textarea class="input me-input" maxlength="2000" rows="1">${esc(editing.text)}</textarea>
      <div class="me-hint">escape to <button type="button" class="link-btn" data-edit-cancel>cancel</button> · enter to <button type="button" class="link-btn" data-edit-save>save</button></div></div>`;
    html = html.replace(/<div class="msg-body[^"]*">/, `${box}<div class="msg-body" hidden>`);
  }
  return html;
})(msgHTML);
window.messageMenuItems = ((orig) => function(m, ...a) {
  const items = orig.call(this, m, ...a);
  if (canEdit(m)) items.splice(Math.max(0, items.findIndex((x) => x && x.label === "Reply") + 1), 0, { label: "Edit Message", icon: "pencil", run: () => startEdit(m) });
  return items;
})(messageMenuItems);
function keepInView(node) {
  const box = $("#messages");
  if (!box || !node) return;
  const b = box.getBoundingClientRect(), r = node.getBoundingClientRect();
  if (r.bottom > b.bottom - 8) box.scrollTop += r.bottom - b.bottom + 8;
  else if (r.top < b.top + 8) box.scrollTop -= b.top + 8 - r.top;
}
function fitEditor(t) {
  t.style.height = "auto";
  t.style.height = Math.min(t.scrollHeight, 300) + "px";
}
function startEdit(m) {
  if (!canEdit(m)) return;
  if (editing && editing.id !== m.id) {
    const prev = editing.id;
    editing = null;
    redrawMsg(prev);
  }
  editing = { id: m.id, convId: m.conversation_id, text: m.content || "" };
  redrawMsg(m.id);
  const t = $(`#messages .msg[data-id="${CSS.escape(m.id)}"] .me-input`);
  if (!t) return;
  fitEditor(t);
  t.focus();
  t.setSelectionRange(t.value.length, t.value.length);
  keepInView(t.closest(".msg"));
}
function cancelEdit() {
  if (!editing) return;
  const id = editing.id;
  editing = null;
  redrawMsg(id);
  $("#input")?.focus();
}
async function saveEdit() {
  if (!editing) return;
  const { id, convId } = editing, m = findMsg(id);
  const text = editing.text.trim();
  if (!m || text === (m.content || "").trim()) return cancelEdit();
  if (!text && !(m.attachments || []).length) {
    cancelEdit();
    if (canDelete(m) && await confirmModal({ title: "Delete Message", body: "An empty message is a deleted message. Delete this one?", confirm: "Delete", danger: true })) deleteMessage(id, true);
    return;
  }
  const before = { content: m.content, edited_at: m.edited_at };
  m.content = text;
  m.edited_at = serverNow();
  editing = null;
  redrawMsg(id);
  $("#input")?.focus();
  try {
    const r = await api("POST", "messages/edit", { conversationId: convId, messageId: id, content: text });
    if (r.edited_at) {
      m.content = r.content;
      m.edited_at = r.edited_at;
      redrawMsg(id);
    }
  } catch (e) {
    Object.assign(m, before);
    redrawMsg(id);
    toast(e.status === 404 && !e.message ? "Editing needs the updated EverGlow server" : esc(e.message || "Couldn't edit that"), icon("x"));
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-edit]");
  if (b) {
    e.stopPropagation();
    return startEdit(findMsg(b.dataset.edit));
  }
  if (e.target.closest("[data-edit-cancel]")) {
    e.stopPropagation();
    return cancelEdit();
  }
  if (e.target.closest("[data-edit-save]")) {
    e.stopPropagation();
    return saveEdit();
  }
}, true);
document.addEventListener("input", (e) => {
  if (!e.target.classList?.contains("me-input") || !editing) return;
  editing.text = e.target.value;
  fitEditor(e.target);
  keepInView(e.target.closest(".msg"));
});
document.addEventListener("keydown", (e) => {
  const t = e.target;
  if (t.classList?.contains("me-input") && editing) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cancelEdit();
    } else if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !document.documentElement.classList.contains("mobile")) {
      e.preventDefault();
      saveEdit();
    }
    return;
  }
  if (t.id === "input" && e.key === "ArrowUp" && !t.value && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
    const last = [...S.messages[S.view.convId] || []].reverse().find((m) => m.sender_id === meId() && !m.pending && !m.failed);
    if (last && canEdit(last)) {
      e.preventDefault();
      startEdit(last);
    }
  }
}, true);
EG.onWsEvent(({ conversationId, type, data }) => {
  if (type !== "frame" || data?.type !== "edit" || !data.messageId) return;
  const m = (S.messages[conversationId] || []).find((x) => x.id === data.messageId);
  if (!m) return;
  m.content = data.content;
  m.edited_at = data.edited_at;
  if (editing?.id === m.id) editing.text = editing.text;
  else redrawMsg(m.id);
});
window.renderThread = ((orig) => function(...a) {
  if (editing && editing.convId !== S.view.convId) editing = null;
  return orig.apply(this, a);
})(renderThread);
const PC_GAP = 10;
function fitCard(card) {
  if (!card.isConnected) return;
  const topMin = (document.getElementById("titlebar")?.offsetHeight || 0) + 8;
  const room = innerHeight - topMin - PC_GAP;
  card.style.maxHeight = room + "px";
  card.classList.toggle("pc-scroll", card.scrollHeight > room + 1);
  const r = card.getBoundingClientRect();
  let top = r.top;
  if (r.bottom > innerHeight - PC_GAP) top = innerHeight - PC_GAP - r.height;
  if (top < topMin) top = topMin;
  if (Math.abs(top - r.top) > 0.5) card.style.top = top + "px";
  if (r.right > innerWidth - PC_GAP) card.style.left = Math.max(PC_GAP, innerWidth - PC_GAP - r.width) + "px";
}
const pcObserver = new ResizeObserver((list) => list.forEach((entry) => fitCard(entry.target)));
new MutationObserver((muts) => {
  for (const m of muts) for (const n of m.addedNodes) {
    if (n.nodeType !== 1 || !n.classList.contains("profile-card")) continue;
    pcObserver.observe(n);
    fitCard(n);
    for (const ms of [60, 300, 1e3, 2500]) setTimeout(() => fitCard(n), ms);
    n.addEventListener("load", () => fitCard(n), true);
  }
}).observe(document.body, { childList: true });
addEventListener("resize", () => $$(".profile-card").forEach(fitCard));
const EP_GROUPS = (typeof EMOJI_DATA !== "undefined" ? EMOJI_DATA : []).map(([name, tab, lines]) => ({
  name,
  tab,
  list: lines.split("\n").map((l) => {
    const i = l.indexOf("	");
    return { e: l.slice(0, i), n: l.slice(i + 1) };
  })
}));
const EP_ALL = EP_GROUPS.flatMap((g) => g.list);
const EP_NAME = new Map(EP_ALL.map((x) => [x.e, x.n]));
const RECENT_KEY = "everglow.recentEmoji";
const recentEmoji = () => lsGet(RECENT_KEY, []).filter((e) => EP_NAME.has(e) || QUICK.includes(e));
function useEmoji(e) {
  lsSet(RECENT_KEY, [e, ...recentEmoji().filter((x) => x !== e)].slice(0, 32));
}
function emojiPicker(onPick, { title = "" } = {}) {
  const recent = recentEmoji();
  const groups = [{ name: "Frequently Used", tab: "🕘", list: (recent.length ? recent : QUICK).map((e) => ({ e, n: EP_NAME.get(e) || "" })) }, ...EP_GROUPS];
  const btn = (x) => `<button type="button" class="ep-e" data-pick="${x.e}" aria-label="${esc(x.n)}">${x.e}</button>`;
  const node = el(`<div class="ep">
    <div class="ep-top">${title ? `<div class="ep-title">${esc(title)}</div>` : ""}<div class="ep-search">${icon("search")}<input type="text" placeholder="Search emoji" spellcheck="false" autocomplete="off"></div></div>
    <div class="ep-tabs">${groups.map((g, i) => `<button type="button" data-ep-tab="${i}" data-tip="${esc(g.name)}">${g.tab}</button>`).join("")}</div>
    <div class="ep-grid">${groups.map((g, i) => `<div class="ep-sec" data-ep-sec="${i}"><div class="ep-h">${esc(g.name)}</div><div class="ep-row">${g.list.map(btn).join("")}</div></div>`).join("")}
      <div class="ep-sec ep-results" hidden><div class="ep-h">Results</div><div class="ep-row"></div><div class="ep-none" hidden>No emoji found</div></div></div>
    <div class="ep-foot"><span class="ep-big">${groups[0].list[0]?.e || "😀"}</span><span class="ep-name">Pick an emoji</span></div></div>`);
  const input = $(".ep-search input", node), grid = $(".ep-grid", node), res = $(".ep-results", node);
  let first = null;
  const search = () => {
    const words = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    $$(".ep-sec:not(.ep-results)", node).forEach((s) => s.hidden = words.length > 0);
    $(".ep-tabs", node).classList.toggle("dim", words.length > 0);
    res.hidden = !words.length;
    if (!words.length) {
      first = null;
      return;
    }
    const hits = EP_ALL.filter((x) => words.every((w) => x.n.includes(w))).slice(0, 400);
    const w0 = words[0];
    const score = (n) => n === w0 ? 0 : n.split(/[\s:-]+/).includes(w0) ? 1 : n.startsWith(w0) || n.includes(" " + w0) ? 2 : 3;
    hits.sort((a, b) => score(a.n) - score(b.n) || a.n.length - b.n.length);
    $(".ep-row", res).innerHTML = hits.map(btn).join("");
    $(".ep-none", res).hidden = hits.length > 0;
    first = hits[0]?.e || null;
    grid.scrollTop = 0;
  };
  const pick = (e) => {
    useEmoji(e);
    onPick(e);
  };
  input.addEventListener("input", search);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (first) pick(first);
    }
    if (e.key === "Escape") {
      e.stopPropagation();
      if (input.value) {
        input.value = "";
        search();
      } else node.dispatchEvent(new CustomEvent("ep-close", { bubbles: true }));
    }
  });
  node.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pick]");
    if (b) {
      e.stopPropagation();
      return pick(b.dataset.pick);
    }
    const t = e.target.closest("[data-ep-tab]");
    if (t) {
      e.stopPropagation();
      if (input.value) {
        input.value = "";
        search();
      }
      const sec = $(`[data-ep-sec="${t.dataset.epTab}"]`, node);
      grid.scrollTop = sec.offsetTop - grid.offsetTop;
    }
  });
  node.addEventListener("mouseover", (e) => {
    const b = e.target.closest("[data-pick]");
    if (!b) return;
    $(".ep-big", node).textContent = b.dataset.pick;
    $(".ep-name", node).textContent = b.getAttribute("aria-label") || "";
  });
  grid.addEventListener("scroll", () => {
    let cur = 0;
    $$(".ep-sec:not(.ep-results)", node).forEach((s, i) => {
      if (s.offsetTop - grid.offsetTop <= grid.scrollTop + 8) cur = i;
    });
    $$("[data-ep-tab]", node).forEach((b, i) => b.classList.toggle("on", i === cur));
  }, { passive: true });
  $('[data-ep-tab="0"]', node).classList.add("on");
  return node;
}
function floatPicker(anchor, onPick, opts) {
  closePopovers();
  const pop = el('<div class="emoji-pop ep-pop"></div>');
  const close = () => pop.remove();
  pop.appendChild(emojiPicker((e) => {
    if (onPick(e) !== false) close();
  }, opts));
  pop.addEventListener("ep-close", close);
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + "px";
  pop.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : Math.max(8, Math.min(innerHeight - h - 8, r.bottom + 8))) + "px";
  if (!document.documentElement.classList.contains("mobile")) setTimeout(() => $(".ep-search input", pop)?.focus(), 0);
  return pop;
}
window.toggleEmojiPicker = function() {
  if ($(".ep-pop.for-input")) return closePopovers();
  const anchor = $("#cmp-emoji") || $("#composer");
  const pop = floatPicker(anchor, (emoji) => {
    const inp = $("#input");
    if (!inp) return;
    const s = inp.selectionStart ?? inp.value.length;
    inp.value = inp.value.slice(0, s) + emoji + inp.value.slice(inp.selectionEnd ?? s);
    inp.setSelectionRange(s + emoji.length, s + emoji.length);
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    if (typeof autosize === "function") autosize();
    return false;
  });
  pop.classList.add("for-input");
};
reactPicker = function(msgId, anchor) {
  floatPicker(anchor, (e) => {
    toggleReaction(msgId, e);
  }, { title: "Add a reaction" });
};
const SPAM_BURST = 5, SPAM_WINDOW = 5e3;
const coolUntil = {};
const sentAt = {};
let coolTimer = null;
const slowFor = (convId) => {
  if (S.view.kind !== "channel" || canHere(PERM.MANAGE_MESSAGES)) return 0;
  return curServer()?.channels.find((c) => c.id === convId)?.slowmode || 0;
};
const clockText = (ms) => {
  const s = Math.max(1, Math.ceil(ms / 1e3)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
};
const longText = (s) => s % 3600 === 0 ? `${s / 3600 === 1 ? "" : s / 3600 + " "}hour${s / 3600 === 1 ? "" : "s"}` : s % 60 === 0 ? `${s / 60 === 1 ? "" : s / 60 + " "}minute${s / 60 === 1 ? "" : "s"}` : `${s} seconds`;
function coolLeft(convId) {
  return Math.max(0, (coolUntil[convId] || 0) - Date.now());
}
function startCooldown(convId, ms) {
  if (!(ms > 0)) return;
  coolUntil[convId] = Math.max(coolUntil[convId] || 0, Date.now() + ms);
  paintCooldown();
}
function paintCooldown() {
  clearTimeout(coolTimer);
  const box = $("#composer .composer-box");
  if (!box || !inThread()) return;
  const convId = S.view.convId, slow = slowFor(convId), left = coolLeft(convId);
  let tag = $(".slow-tag", box);
  box.classList.toggle("cooling", left > 0);
  if (!slow && !left) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = el('<span class="slow-tag"></span>');
    box.appendChild(tag);
  }
  tag.classList.toggle("on", left > 0);
  tag.innerHTML = `${icon("clock")}${left ? `<b>${clockText(left)}</b>` : ""}`;
  tag.dataset.tip = left ? slow ? `Slowmode is on. You can send again in ${clockText(left)}` : `Slow down! You can send again in ${clockText(left)}` : `Slowmode is on: one message every ${longText(slow)}`;
  if (left) coolTimer = setTimeout(paintCooldown, left % 1e3 || 1e3);
}
function coolBlocked(convId) {
  const left = coolLeft(convId);
  const box = $("#composer .composer-box");
  if (box) {
    box.classList.remove("shake");
    void box.offsetWidth;
    box.classList.add("shake");
  }
  toast(slowFor(convId) ? `Slowmode is on. You can send again in ${clockText(left)}.` : `You're sending messages too quickly. Wait ${clockText(left)}.`, icon("clock"));
}
function takeSendSlot(convId) {
  if (coolLeft(convId)) {
    coolBlocked(convId);
    return false;
  }
  const now = Date.now();
  const list = (sentAt[convId] || []).filter((t) => t > now - SPAM_WINDOW);
  if (list.length >= SPAM_BURST) {
    startCooldown(convId, list[list.length - SPAM_BURST] + SPAM_WINDOW - now);
    coolBlocked(convId);
    return false;
  }
  list.push(now);
  sentAt[convId] = list;
  const slow = slowFor(convId);
  if (slow) startCooldown(convId, slow * 1e3);
  return true;
}
window.onSendBlocked = (convId, why) => {
  const m = /(?:in|Wait) (\d+)s\./.exec(why || "");
  if (m) startCooldown(convId, +m[1] * 1e3);
};
window.submitComposer = ((orig) => function(...a) {
  const i = $("#input");
  if (i && !i.disabled && inThread() && coolLeft(S.view.convId) && (i.value.trim() || draft.atts.some((x) => x.url))) return coolBlocked(S.view.convId);
  return orig.apply(this, a);
})(submitComposer);
window.sendMessage = ((orig) => function(text, extra = {}) {
  const has = String(text || "").trim() || (extra.attachments || []).length;
  if (has && inThread() && !takeSendSlot(S.view.convId)) {
    const i = $("#input");
    if (i && !i.value && String(text || "").trim() && !extra.attachments?.some((x) => x.type === "gif")) setTimeout(() => {
      if (!i.value) {
        i.value = text;
        autosize();
      }
    }, 0);
    return Promise.resolve();
  }
  return orig.call(this, text, extra);
})(sendMessage);
window.retryMessage = ((orig) => function(...a) {
  if (inThread() && coolLeft(S.view.convId)) return coolBlocked(S.view.convId);
  return orig.apply(this, a);
})(retryMessage);
ICON_PATHS.stage = '<circle cx="12" cy="11" r="2"/><path d="M8.5 14.5a5 5 0 0 1 0-7M15.5 7.5a5 5 0 0 1 0 7M5.6 17.4a9 9 0 0 1 0-12.8M18.4 4.6a9 9 0 0 1 0 12.8M12 13v8"/>';
ICON_PATHS.hand = '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>';
ICON_PATHS.stageUp = '<path d="M12 19V5M5 12l7-7 7 7"/>';
ICON_PATHS.stageDown = '<path d="M12 5v14M19 12l-7 7-7-7"/>';
const stageMine = () => CALL?.stageState?.speakers.some((v) => v.user_id === meId()) || false;
function stageIsSpeaker(uid) {
  return !!CALL?.stageState?.speakers.some((v) => v.user_id === uid);
}
const stagePath = (what) => `channels/${encodeURIComponent(CALL.channelId)}/stage${what ? "/" + what : ""}`;
window.connectCall = ((orig) => function(opts, ...rest) {
  const p = orig.call(this, opts, ...rest);
  if (opts?.stage) {
    const box = $("#call-root .call");
    if (box && !$("#stage-view", box)) {
      box.classList.add("stage-call");
      $(".call-top", box).insertAdjacentHTML("afterend", '<div class="stage-view" id="stage-view"><div class="side-empty">Loading the stage…</div></div>');
      $("#call-cam", box)?.remove();
      $("#call-screen", box)?.remove();
      $("#call-mic", box).insertAdjacentHTML("beforebegin", `<button id="stage-hand" data-tip="Raise your hand">${icon("hand")}</button><button id="stage-move" hidden></button>`);
      $("#stage-hand", box).onclick = () => stageAct("hand", { up: !(CALL.stageState?.hands || []).includes(meId()) });
      $("#stage-move", box).onclick = () => stageAct(stageMine() ? "audience" : "speak", {});
      $("#stage-view", box).onclick = (e) => stageClick(e);
    }
    stageLoad();
  }
  return p;
})(connectCall);
async function stageAct(what, body) {
  if (!CALL?.stage) return;
  try {
    stageApply(await api("POST", stagePath(what), body), true);
  } catch (e) {
    toast(esc(e.status === 0 ? "Couldn't reach EverGlow" : e.message), icon("x"));
  }
}
async function stageLoad() {
  const c = CALL;
  if (!c?.stage) return;
  try {
    const st = await api("GET", stagePath());
    if (CALL === c) stageApply(st);
  } catch (e) {
    if (e.status === 400 || e.status === 404) {
      if (CALL === c) {
        endCall();
        toast("That stage was closed", icon("stage"));
      }
    }
  }
}
function stageApply(st, byMe) {
  const c = CALL;
  if (!c?.stage || !st) return;
  const was = c.stageState, wasUp = was ? stageMine() : null;
  const oldHands = new Set(was?.hands || []);
  c.stageState = st;
  const up = stageMine();
  if (wasUp !== null && wasUp !== up) {
    if (up) {
      toast(byMe ? "You're on stage. Unmute when you're ready to talk." : "You've been invited up to speak! Unmute when you're ready to talk.", icon("stage"));
      Sound.join();
    } else {
      try {
        c.call?.microphone.disable();
      } catch {
      }
      toast(byMe ? "You moved to the audience" : "You were moved to the audience", icon("headphones"));
    }
    voiceBeat();
  }
  if (was && st.can_moderate) {
    const fresh = st.hands.filter((u) => !oldHands.has(u) && u !== meId());
    if (fresh.length && $(".call")?.classList.contains("hidden")) toast(`${esc(user(fresh[0]).name)} raised their hand to speak`, icon("hand"), () => showCallView());
    if (fresh.length) Sound.toggle();
  }
  const missing = [...st.speakers, ...st.audience].map((v) => v.user_id).filter((u) => !user(u).name || user(u).name === "Unknown");
  if (missing.length && c.serverId) refreshServer(c.serverId).then(() => renderStage()).catch(() => {
  });
  applyUserVolumes();
  renderStage();
  syncCallButtons();
  const d = S.srv[c.serverId];
  if (d?.voice) {
    const on = new Map([...st.speakers, ...st.audience].map((v) => [v.user_id, v]));
    d.voice = d.voice.filter((v) => v.channel_id !== c.channelId || on.has(v.user_id)).map((v) => on.has(v.user_id) ? { ...v, speaker: on.get(v.user_id).speaker, hand_at: on.get(v.user_id).hand_at } : v);
    renderSidebar();
  }
}
function renderStage() {
  const view = $("#stage-view");
  const st = CALL?.stageState;
  if (!view || !st) return;
  const speaking = CALL.speaking || new Set();
  const ch = S.srv[CALL.serverId]?.channels.find((x) => x.id === CALL.channelId);
  const person = (v, big) => `<div class="st-person ${big ? "big" : ""} ${speaking.has(v.user_id) ? "speaking" : ""}" data-st-user="${esc(v.user_id)}">
      <div class="st-av">${avatar(v.user_id, { status: false })}${!big && v.hand_at ? `<span class="st-hand-badge">${icon("hand")}</span>` : ""}${big && v.muted ? `<span class="st-mute">${icon("micOff")}</span>` : ""}</div>
      <span class="st-name">${esc(v.user_id === meId() ? "You" : user(v.user_id).name)}</span></div>`;
  const hands = st.hands.map((u) => `<div class="st-req" data-st-user="${esc(u)}">${avatar(u, { status: false })}<span class="st-req-name">${esc(user(u).name)}</span>
      <button class="st-yes" data-st-up="${esc(u)}" data-tip="Invite to speak">${icon("check")}</button><button class="st-no" data-st-no="${esc(u)}" data-tip="Dismiss">${icon("x")}</button></div>`).join("");
  view.innerHTML = `
    <div class="st-head">
      <div class="st-live">${icon("stage")} Stage</div>
      <h2 class="st-topic">${esc(st.topic || ch?.topic || ch?.name || CALL.title)}</h2>
      <div class="st-sub">${st.speakers.length} speaking · ${st.audience.length} listening</div>
    </div>
    <div class="st-body">
      <div class="st-main">
        <div class="st-label">Speakers</div>
        <div class="st-speakers">${st.speakers.length ? st.speakers.map((v) => person(v, true)).join("") : `<div class="st-empty">${st.can_moderate ? "Nobody is speaking yet. Click <b>Speak</b> below to go up, or invite someone with a raised hand." : "Nobody is speaking yet. Hang tight!"}</div>`}</div>
        <div class="st-label">In the audience · ${st.audience.length}</div>
        <div class="st-audience">${st.audience.length ? st.audience.map((v) => person(v, false)).join("") : '<div class="st-empty">No one is listening yet.</div>'}</div>
      </div>
      ${st.can_moderate ? `<div class="st-side"><div class="st-label">${icon("hand")} Requests to speak · ${st.hands.length}</div>
        ${hands || '<div class="st-empty">When listeners raise their hand, they show up here.</div>'}
        ${st.hands.length > 1 ? '<button class="link-btn st-clear" data-st-clear>Lower all hands</button>' : ""}</div>` : ""}
    </div>`;
  const up = stageMine(), raised = st.hands.includes(meId());
  const hand = $("#stage-hand"), move = $("#stage-move");
  if (hand) {
    hand.hidden = up || st.can_moderate;
    hand.classList.toggle("on", raised);
    hand.dataset.tip = raised ? "Lower your hand" : "Raise your hand to ask to speak";
  }
  if (move) {
    move.hidden = !up && !st.can_moderate;
    move.innerHTML = icon(up ? "stageDown" : "stageUp");
    move.dataset.tip = up ? "Move to the audience" : "Speak (go up on stage)";
  }
}
function stageClick(e) {
  const st = CALL?.stageState;
  if (!st) return;
  const yes = e.target.closest("[data-st-up]"), no = e.target.closest("[data-st-no]");
  if (yes) return stageAct("speak", { userId: yes.dataset.stUp });
  if (no) return stageAct("hand-dismiss", { userId: no.dataset.stNo });
  if (e.target.closest("[data-st-clear]")) return stageAct("lower-all", {});
  const p = e.target.closest(".st-person[data-st-user]");
  if (!p) return;
  const uid = p.dataset.stUser, isUp = stageIsSpeaker(uid), me = uid === meId();
  showMenu(e.clientX, e.clientY, [
    { label: "Profile", icon: "user", run: () => showProfile(uid, pointAnchor(e.clientX, e.clientY)) },
    st.can_moderate && !isUp && { label: me ? "Speak" : "Invite to speak", icon: "stageUp", run: () => stageAct("speak", { userId: uid }) },
    (st.can_moderate || me) && isUp && { label: "Move to audience", icon: "stageDown", run: () => stageAct("audience", { userId: uid }) }
  ]);
}
setInterval(() => {
  if (CALL?.stage && CALL.call && !document.hidden) stageLoad();
}, 2500);
window.toggleMic = ((orig) => function(...a) {
  if (CALL?.stage && !stageMine()) return toast((CALL.stageState?.hands || []).includes(meId()) ? "Your hand is raised. A moderator will invite you up to speak." : "You're in the audience. Raise your hand to ask to speak.", icon("hand"));
  return orig.apply(this, a);
})(toggleMic);
window.toggleDeafen = ((orig) => function(...a) {
  if (CALL?.stage && !stageMine()) {
    CALL.deaf = !CALL.deaf;
    applyDeafen();
    Sound.toggle();
    syncCallButtons();
    voiceBeat();
    return;
  }
  return orig.apply(this, a);
})(toggleDeafen);
window.toggleCam = ((orig) => function(...a) {
  if (CALL?.stage) return toast("Stages are voice only", icon("stage"));
  return orig.apply(this, a);
})(toggleCam);
window.toggleScreen = ((orig) => function(...a) {
  if (CALL?.stage) return toast("Stages are voice only", icon("stage"));
  return orig.apply(this, a);
})(toggleScreen);
window.syncCallButtons = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  if (CALL?.stage) {
    const listener = !stageMine();
    $$("#call-mic, #vp-mic").forEach((b) => {
      b.classList.toggle("st-locked", listener);
      if (listener) b.dataset.tip = "Listeners are muted";
    });
    $("#voice-panel")?.classList.add("on-stage");
  } else $("#voice-panel")?.classList.remove("on-stage");
  return r;
})(syncCallButtons);
window.renderTiles = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  if (CALL?.stage) {
    applyUserVolumes();
    renderStage();
  }
  return r;
})(renderTiles);
ICON_PATHS.expand = '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>';
ICON_PATHS.chevUp = '<path d="m18 15-6-6-6 6"/>';
const openFullCall = showCallView;
window.showCallView = function(force) {
  if (!CALL) return;
  if (force === true || CALL.stage) return openFullCall();
  CALL.stripOpen = true;
  if (CALL.kind === "dm" && !callHere()) {
    if (CALL.group && CALL.convId && typeof openGroup === "function") openGroup(CALL.convId);
    else if (CALL.friendId) openWithUser(CALL.friendId);
  }
  renderCallStrip(true);
  renderVoicePanel();
};
function callHere() {
  if (!CALL || CALL.stage) return false;
  if (CALL.kind === "dm") return CALL.group ? S.view.convId === CALL.convId : S.view.kind === "dm" && !S.view.group && S.view.userId === CALL.friendId;
  return CALL.kind === "voice" && S.view.kind === "channel" && S.view.serverId === CALL.serverId && CALL.stripOpen !== false;
}
function callPeople() {
  if (CALL.kind === "voice") {
    const list = (S.srv[CALL.serverId]?.voice || []).filter((v) => v.channel_id === CALL.channelId);
    if (!list.some((v) => v.user_id === meId())) list.unshift({ user_id: meId() });
    return list.map((v) => ({ id: v.user_id, here: true, muted: v.user_id === meId() ? !micOn() || CALL.deaf : !!v.muted }));
  }
  const present = new Set($$("#call-grid .tile:not(.screen) .av[data-user]").map((a) => a.dataset.user));
  present.add(meId());
  const members = CALL.group && typeof groupById === "function" ? (groupById(CALL.convId)?.members || []).map((m) => m.user_id || m) : [];
  const ids = CALL.group ? [...new Set([meId(), ...present, ...members])] : [meId(), CALL.friendId];
  return ids.filter(Boolean).map((id) => ({ id, here: present.has(id), muted: id === meId() ? !micOn() || CALL.deaf : false }));
}
const clock = (ms) => {
  const s = Math.floor(ms / 1e3);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
function renderCallStrip(force) {
  const view = $("#view");
  let bar = $("#call-strip");
  if (!CALL || !view || !callHere()) {
    if (bar) bar.outerHTML = "";
    return;
  }
  if (CALL.state === "Connected" && !CALL.connectedAt) CALL.connectedAt = Date.now();
  const people = callPeople(), speaking = CALL.speaking || new Set();
  const live = CALL.live || new Set(), cams = CALL.cams || new Set();
  const video = [...live, ...cams].filter((u) => u !== meId()).length > 0;
  const voice = CALL.kind === "voice";
  const waiting = !people.some((p) => p.here && p.id !== meId());
  const sig = JSON.stringify([voice, people, [...speaking], [...live], [...cams], micOn(), CALL.deaf, camOn(), shareOn(), CALL.state, waiting, CALL.title]);
  const time = CALL.connectedAt ? clock(Date.now() - CALL.connectedAt) : "Connecting…";
  if (bar && !force && bar.dataset.sig === sig) {
    const t = $(".cb-time", bar);
    if (t && t.textContent !== time) t.textContent = time;
    return;
  }
  const person = (p) => `<div class="cb-p ${speaking.has(p.id) ? "speaking" : ""} ${p.here ? "" : "away"}" data-user="${esc(p.id)}" data-tip="${esc(p.id === meId() ? "You" : user(p.id).name)}${p.here ? "" : " (not in the call)"}">
      <div class="cb-av">${avatar(p.id, { status: false })}${p.muted && p.here ? `<span class="cb-mute">${icon("micOff")}</span>` : ""}${live.has(p.id) ? '<span class="cb-live">LIVE</span>' : cams.has(p.id) ? `<span class="cb-cam">${icon("video")}</span>` : ""}</div>
      ${voice ? `<span class="cb-name">${esc(p.id === meId() ? "You" : user(p.id).name)}</span>` : ""}</div>`;
  const status = CALL.state !== "Connected" ? "Connecting…" : waiting ? voice ? "Waiting for others to join" : CALL.group ? "Ringing…" : `Calling ${esc(user(CALL.friendId).name)}…` : "";
  const btn = (action, on, iOn, iOff, tipOn, tipOff) => `<button class="cb-btn ${on ? "" : "off"}" data-action="${action}" data-tip="${on ? tipOn : tipOff}">${icon(on ? iOn : iOff)}</button>`;
  const html = `
    <div class="cb-head">
      <div class="cb-title">${icon(voice ? "speaker" : CALL.group ? "users" : "phone")}<b>${esc(CALL.title)}</b><span class="cb-time">${time}</span></div>
      ${status ? `<div class="cb-status">${status}</div>` : ""}
    </div>
    <div class="cb-people ${voice ? "named" : ""}">${people.map(person).join("")}</div>
    <div class="cb-ctrls">
      ${btn("voice-mic", micOn() && !CALL.deaf, "mic", "micOff", "Mute", "Unmute")}
      ${btn("voice-deaf", !CALL.deaf, "headphones", "headphonesOff", "Deafen", "Undeafen")}
      <button class="cb-btn ${camOn() ? "on" : ""}" data-action="voice-cam" data-tip="${camOn() ? "Turn off camera" : "Turn on camera"}">${icon(camOn() ? "video" : "videoOff")}</button>
      <button class="cb-btn ${shareOn() ? "on" : ""}" data-action="voice-screen" data-tip="${shareOn() ? "Stop sharing" : "Share your screen"}">${icon("screen")}</button>
      ${video ? `<button class="cb-watch" data-cb-full>${icon("expand")} Watch</button>` : `<button class="cb-btn" data-cb-full data-tip="Full view">${icon("expand")}</button>`}
      ${voice ? `<button class="cb-btn" data-cb-hide data-tip="Hide this bar">${icon("chevUp")}</button>` : ""}
      <button class="cb-btn hang" data-action="voice-leave" data-tip="${voice ? "Disconnect" : "Leave call"}">${icon("phoneOff")}</button>
    </div>`;
  if (!bar) {
    bar = el('<div id="call-strip" class="call-bar-strip"></div>');
    view.prepend(bar);
  } else if (view.firstElementChild !== bar) view.prepend(bar);
  bar.classList.toggle("voice", voice);
  bar.dataset.sig = sig;
  bar.innerHTML = html;
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-cb-full]")) {
    e.stopPropagation();
    return openFullCall();
  }
  if (e.target.closest("[data-cb-hide]")) {
    e.stopPropagation();
    if (CALL) CALL.stripOpen = false;
    return renderCallStrip(true);
  }
  if (e.target.closest('[data-action="voice-view"]') && CALL && !CALL.stage) {
    e.stopPropagation();
    return $(".call")?.classList.contains("hidden") ? openFullCall() : hideCallView();
  }
}, true);
window.connectCall = ((orig) => function(opts, ...rest) {
  if (opts && !opts.stage) opts = { ...opts, minimized: true };
  const p = orig.call(this, opts, ...rest);
  if (CALL && !CALL.stage) {
    CALL.stripOpen = true;
    renderCallStrip(true);
  }
  return p;
})(connectCall);
window.endCall = ((orig) => async function(...a) {
  const r = await orig.apply(this, a);
  renderCallStrip();
  return r;
})(endCall);
window.renderTiles = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  if (CALL && !CALL.stage) renderCallStrip();
  return r;
})(renderTiles);
window.syncCallButtons = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  if (CALL && !CALL.stage) renderCallStrip();
  return r;
})(syncCallButtons);
window.renderSidebar = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  if (CALL && !CALL.stage) renderCallStrip();
  return r;
})(renderSidebar);
window.renderThread = ((orig) => function(...a) {
  const r = orig.apply(this, a);
  renderCallStrip(true);
  return r;
})(renderThread);
setInterval(() => renderCallStrip(), 1e3);
