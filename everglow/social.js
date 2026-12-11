"use strict";
Object.assign(ICON_PATHS, {
  reply: '<path d="M9 17 4 12l5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  pin: '<path d="M12 17v5M9 10.8V5h6v5.8l2.5 3.2H6.5z"/><path d="M8 5h8"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  bellOff: '<path d="M13.7 21a2 2 0 0 1-3.4 0M18.6 13A17.9 17.9 0 0 1 18 8M6.3 6.3A6 6 0 0 0 6 8c0 7-3 9-3 9h14M18 8a6 6 0 0 0-9.3-5M2 2l20 20"/>',
  userX: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="m18 8 5 5M23 8l-5 5"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  paperclip: '<path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  gamepad: '<path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.3 5H6.7a4 4 0 0 0-3.96 3.43l-.7 4.95A3 3 0 0 0 7.2 15.8L9 14h6l1.8 1.8a3 3 0 0 0 5.16-2.42l-.7-4.95A4 4 0 0 0 17.3 5z"/>',
  spotify: '<circle cx="12" cy="12" r="10"/><path d="M7 9.5c3.5-1 7-.7 10 1M7.6 12.6c2.9-.8 5.8-.5 8.3.9M8.3 15.5c2.3-.6 4.5-.4 6.5.7"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c1 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-1 .8-1.7 1.7-1.7h2A5.6 5.6 0 0 0 22 11c0-5-4.5-9-10-9z"/>'
});
S.blocked = new Set();
S.blocksLoaded = false;
S.showBlocked = new Set();
S.prefs = null;
const draft = { convId: null, reply: null, atts: [] };
function prefs() {
  const id = meId() || "_";
  if (!S.prefs || S.prefs._id !== id) S.prefs = { nick: {}, mute: [], pin: [], ...store.get("prefs:" + id, {}), _id: id };
  return S.prefs;
}
function savePrefs() {
  const { _id, ...p } = prefs();
  store.set("prefs:" + _id, p);
}
function nickFor(id) {
  return S.me ? prefs().nick[id] || "" : "";
}
const isMuted = (id) => prefs().mute.includes(id);
const isPinned = (id) => prefs().pin.includes(id);
const isFriend = (id) => S.friends.some((f) => f.user_id === id);
function togglePref(list, id) {
  const p = prefs(), i = p[list].indexOf(id);
  if (i >= 0) p[list].splice(i, 1);
  else p[list].push(id);
  savePrefs();
  return i < 0;
}
function redrawPeople() {
  renderSidebar();
  renderMembers();
  if (inThread()) {
    renderMessages(($("#msg-search")?.value || "").trim().toLowerCase());
    if (S.view.kind === "dm" && !S.view.group) {
      const name = user(S.view.userId).name, t = $(".ch-title > span:not([data-tagfor])"), i = $("#input");
      if (t) t.textContent = name;
      if (i && !i.disabled) i.placeholder = `Message @${name}`;
      decorateComposer();
    }
  } else if (S.view.kind === "friends") renderFriends();
}
async function loadBlocks() {
  try {
    const list = await api("GET", "blocks");
    S.blocked = new Set((list || []).map((b) => b.user_id));
    S.blocksLoaded = true;
    redrawPeople();
  } catch {
  }
}
{
  const origRefresh = refreshLists;
  window.refreshLists = async function() {
    await origRefresh();
    if (!S.blocksLoaded) {
      S.blocksLoaded = true;
      loadBlocks();
      startGameWatch();
      loadGifFavs(true).then(() => inThread() && renderMessages(($("#msg-search")?.value || "").trim().toLowerCase()));
    }
  };
  const origStop = stopSession;
  window.stopSession = function() {
    origStop();
    S.blocked = new Set();
    S.blocksLoaded = false;
    S.prefs = null;
    S.gifKey = void 0;
    S.gifFavs = null;
    S.spotify = {};
    S.activity = {};
    stopGameWatch();
    resetDraft();
  };
}
function notifyNewMessages(prev) {
  for (const [userId, count] of Object.entries(S.unread)) {
    if (count <= (prev[userId] || 0)) continue;
    const c = S.convos.find((x) => x.other_user_id === userId);
    const viewing = S.view.kind === "dm" && S.view.userId === userId;
    if (viewing && document.hasFocus()) {
      if (c) markRead(c.conversation_id, userId);
      continue;
    }
    if (isMuted(userId) || S.blocked.has(userId)) continue;
    const name = user(userId).name, body = c?.last_message || "Sent you a message";
    const extra = count - (prev[userId] || 0);
    Sound.notify();
    if (settings.desktopNotifs) EG.notify(name, extra > 1 ? `${body}  (+${extra - 1} more)` : body, c?.conversation_id || "");
    else toast(`<div><b>${esc(name)}</b><small>${esc(body)}</small></div>`, avatar(userId, { status: false }), () => c && openConversation(c.conversation_id, userId));
  }
}
const isGifUrl = (t) => /^https:\/\/[^\s]*klipy\.com\/\S*$/i.test(String(t || "").trim());
const lastText = (c) => isGifUrl(c.last_message) ? "Sent a GIF" : c.last_message || (c.last_message_at ? "Sent an attachment" : "No messages yet");
function renderSidebar() {
  if (S.view.kind === "channel") return renderServerSidebar();
  const head = $("#sidebar-header");
  if (!$("#dm-filter", head)) {
    head.className = "static";
    head.style.backgroundImage = "";
    head.innerHTML = `<div class="search" style="width:100%">${icon("search")}<input id="dm-filter" placeholder="Find a conversation"></div>`;
    $("#dm-filter").oninput = (e) => {
      S.filter = e.target.value;
      renderSidebar();
    };
  }
  const q = S.filter.trim().toLowerCase();
  const items = [
    ...S.convos.filter((c) => !q || user(c.other_user_id).name.toLowerCase().includes(q) || (c.other_username || "").toLowerCase().includes(q)).map((c) => ({ at: c.last_message_at || 0, c, pin: isPinned(c.other_user_id) })),
    ...S.groups.filter((g) => !q || groupName(g).toLowerCase().includes(q)).map((g) => ({ at: g.last_message_at || g.created_at || 0, g, pin: isPinned(g.id) }))
  ].sort((a, b) => b.pin - a.pin || b.at - a.at);
  const active = S.view.kind === "dm" ? S.view.convId : null;
  const pinMark = `<span class="pin-mark" data-tip="Pinned">${icon("pin")}</span>`;
  const muteMark = `<span class="pin-mark" data-tip="Muted">${icon("bellOff")}</span>`;
  const list = items.map(({ c, g, pin }) => {
    if (g) {
      const n2 = g.unread || 0;
      return `<div class="ch dm ${g.id === active ? "active" : ""} ${n2 ? "unread" : ""}" data-group="${esc(g.id)}">
        ${groupAvatar(g)}<span class="label">${esc(groupName(g))}<span class="sub">${g.members.length} Members</span></span>${pin ? pinMark : ""}${n2 ? `<span class="count">${n2 > 99 ? "99+" : n2}</span>` : ""}</div>`;
    }
    const u = user(c.other_user_id), n = S.unread[c.other_user_id] || 0, muted = isMuted(c.other_user_id);
    return `<div class="ch dm ${c.conversation_id === active ? "active" : ""} ${n && !muted ? "unread" : ""} ${muted ? "muted" : ""}" data-conv="${esc(c.conversation_id)}" data-other="${esc(c.other_user_id)}">
      ${avatar(c.other_user_id)}<span class="label">${esc(u.name)}<span class="sub">${S.blocked.has(c.other_user_id) ? "Blocked" : esc(lastText(c))}</span></span>${muted ? muteMark : ""}${pin ? pinMark : ""}${n && !muted ? `<span class="count">${n > 99 ? "99+" : n}</span>` : ""}</div>`;
  }).join("");
  $("#channel-list").innerHTML = `
    <div class="nav-item ${S.view.kind === "friends" ? "active" : ""}" data-action="friends">${icon("users")}<span>Friends</span>${S.requests.length ? `<span class="count">${S.requests.length}</span>` : ""}</div>
    <div class="dm-title"><span>Direct Messages</span><button data-action="new-dm" data-tip="Create DM or group">${icon("plus")}</button></div>
    ${list || `<div class="side-empty">${q ? "No conversations match." : "No conversations yet. Add a friend, then say hi!"}</div>`}`;
}
function closePopovers() {
  $$(".profile-card, .dropdown, .emoji-pop, .gif-pop").forEach((p) => p.remove());
  $("#sidebar-header")?.classList.remove("open");
}
const pointAnchor = (x, y) => ({ getBoundingClientRect: () => ({ left: x, right: x, top: y, bottom: y, width: 0, height: 0 }) });
function showMenu(x, y, items) {
  closePopovers();
  const rows = items.filter(Boolean);
  const menu = el(`<div class="dropdown ctx-menu">${rows.map((it, i) => it === "-" ? '<div class="dd-sep"></div>' : `<div class="dd-item ${it.danger ? "danger" : ""}" data-i="${i}"><span>${esc(it.label)}</span>${it.icon ? icon(it.icon) : ""}</div>`).join("")}</div>`);
  document.body.appendChild(menu);
  const mr = menu.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(x, innerWidth - mr.width - 8)) + "px";
  menu.style.top = Math.max(8, Math.min(y, innerHeight - mr.height - 8)) + "px";
  menu.addEventListener("click", (e) => {
    e.stopPropagation();
    const row = e.target.closest("[data-i]");
    if (!row) return;
    menu.remove();
    rows[+row.dataset.i].run();
  });
  menu.addEventListener("contextmenu", (e) => e.preventDefault());
}
function userMenuItems(id, x, y) {
  const me = id === meId(), u = user(id), friend = isFriend(id), blocked = S.blocked.has(id);
  return [
    { label: "Profile", icon: "user", run: () => showProfile(id, pointAnchor(x, y)) },
    !me && !blocked && { label: "Message", icon: "chat", run: () => openWithUser(id) },
    !me && friend && { label: "Call", icon: "phone", run: () => startCall(id) },
    !me && { label: isPinned(id) ? "Unpin DM" : "Pin DM", icon: "pin", run: () => {
      const on = togglePref("pin", id);
      renderSidebar();
      toast(on ? `Pinned your DM with ${esc(u.name)}` : "Unpinned", icon("pin"));
      if (on && !S.convos.some((c) => c.other_user_id === id) && !blocked) openWithUser(id);
    } },
    !me && friend && { label: nickFor(id) ? "Change Friend Nickname" : "Add Friend Nickname", icon: "pencil", run: () => nicknameModal(id) },
    "-",
    { label: "View Profile Picture", icon: "image", run: () => u.pfp ? viewMedia(u.pfp, "image") : toast(`${esc(u.name)} has no profile picture`, icon("image")) },
    { label: "View Banner", icon: "image", run: () => viewBanner(id) },
    !me && "-",
    !me && { label: isMuted(id) ? "Unmute" : "Mute", icon: isMuted(id) ? "bell" : "bellOff", run: () => {
      const on = togglePref("mute", id);
      renderSidebar();
      toast(on ? `Muted ${esc(u.name)}. You won't get notifications from them.` : `Unmuted ${esc(u.name)}`, icon(on ? "bellOff" : "bell"));
    } },
    !me && friend && { label: "Remove Friend", icon: "userX", danger: true, run: () => removeFriend(id) },
    !me && (blocked ? { label: "Unblock", icon: "ban", run: () => setBlocked(id, false) } : { label: "Block", icon: "ban", danger: true, run: () => setBlocked(id, true) })
  ];
}
function messageMenuItems(m, x, y) {
  const live = !m.pending && !m.failed && !String(m.id).startsWith("tmp-");
  const a = (m.attachments || [])[0];
  return [
    live && canSendHere() && { label: "Reply", icon: "reply", run: () => startReply(m) },
    m.content && !gifOnly(m) && { label: "Copy Text", icon: "copy", run: () => {
      EG.copy(m.content);
      toast("Copied", icon("copy"));
    } },
    gifFromMsg(m) && { label: isFavGif(gifFromMsg(m).url) ? "Remove from Favorite GIFs" : "Add to Favorite GIFs", icon: "star", run: async () => toast(await toggleFavGif(gifFromMsg(m)) ? "Added to your favorite GIFs" : "Removed from your favorite GIFs", icon("star")) },
    a && { label: a.type === "video" ? "Open Video" : "Open Image", icon: "image", run: () => viewMedia(a.url, a.type === "video" ? "video" : "image") },
    canDelete(m) && { label: "Delete Message", icon: "trash", danger: true, run: () => deleteMessage(m.id) },
    "-",
    ...userMenuItems(m.sender_id, x, y)
  ];
}
let lastLongPress = 0;
function contextAt(target, x, y) {
  if (target.closest(".overlay, input, textarea, .ctx-menu")) return false;
  const msgEl = target.closest(".msg[data-id]");
  const who = target.closest(".msg .av, .msg-author, [data-user], [data-other], [data-friend], .msg-reply [data-ruser]");
  if (msgEl && (!who || !who.closest(".msg-head, .msg > .av, .msg-reply"))) {
    const m = (S.messages[S.view.convId] || []).find((x2) => x2.id === msgEl.dataset.id);
    if (m) {
      showMenu(x, y, messageMenuItems(m, x, y));
      return true;
    }
  }
  if (!who) return false;
  const id = who.dataset.ruser || who.dataset.user || who.dataset.other || who.dataset.friend || who.closest("[data-user]")?.dataset.user;
  if (!id || !S.me) return false;
  showMenu(x, y, userMenuItems(id, x, y));
  return true;
}
document.addEventListener("contextmenu", (e) => {
  if (Date.now() - lastLongPress < 900) {
    e.preventDefault();
    return;
  }
  if (contextAt(e.target, e.clientX, e.clientY)) e.preventDefault();
});
{
  let timer = 0, start = null;
  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY, target: e.target };
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (start && contextAt(start.target, start.x, start.y)) {
        lastLongPress = Date.now();
        navigator.vibrate?.(15);
      }
    }, 500);
  }, { passive: true });
  const cancel = () => {
    clearTimeout(timer);
    start = null;
  };
  document.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) cancel();
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (Date.now() - lastLongPress < 600) e.preventDefault();
    cancel();
  });
  document.addEventListener("touchcancel", cancel);
}
function nicknameModal(id) {
  const u = user(id), real = S.users[id]?.name || u.name;
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon("x")}</button><h2>Friend nickname</h2>
    <p class="lead">Only you can see this. It shows instead of <b>${esc(real)}</b> everywhere in EverGlow on this device.</p>
    <label class="field"><span>Nickname</span><input class="input" id="nick-in" maxlength="32" placeholder="${esc(real)}" value="${esc(nickFor(id))}"></label>
    <div class="btn-row">${nickFor(id) ? '<button class="btn ghost" data-reset>Reset</button>' : ""}<button class="btn primary" data-save>Save</button></div></div>`);
  const { close } = openModal(node);
  const inp = $("#nick-in", node);
  setTimeout(() => {
    inp.focus();
    inp.select();
  }, 30);
  const save = (v) => {
    const p = prefs();
    if (v) p.nick[id] = v;
    else delete p.nick[id];
    savePrefs();
    close();
    redrawPeople();
  };
  $("[data-close]", node).onclick = close;
  $("[data-save]", node).onclick = () => save(inp.value.trim());
  inp.onkeydown = (e) => {
    if (e.key === "Enter") save(inp.value.trim());
  };
  const r = $("[data-reset]", node);
  if (r) r.onclick = () => save("");
}
async function removeFriend(id) {
  const name = user(id).name;
  if (!await confirmModal({ title: `Remove ‘${esc(name)}’`, body: `Are you sure you want to remove <b>${esc(name)}</b> from your friends?`, confirm: "Remove Friend" })) return;
  try {
    await api("POST", "friends/remove", { userId: id });
    S.friends = S.friends.filter((f) => f.user_id !== id);
    toast(`Removed ${esc(name)} from your friends`, icon("userX"));
    await refreshLists().catch(() => {
    });
    redrawPeople();
  } catch (e) {
    toast(e.status === 404 ? "Removing friends needs the updated EverGlow server code" : esc(e.message), icon("x"));
  }
}
async function setBlocked(id, on) {
  const name = user(id).name;
  if (on && !await confirmModal({ title: `Block ${esc(name)}?`, body: `They won't be able to message you or send you friend requests, and they'll be removed from your friends. Their messages in servers and groups are hidden for you.`, confirm: "Block" })) return;
  try {
    await api("POST", "blocks", { userId: id, blocked: on });
    if (on) {
      S.blocked.add(id);
      S.friends = S.friends.filter((f) => f.user_id !== id);
    } else S.blocked.delete(id);
    toast(on ? `Blocked ${esc(name)}` : `Unblocked ${esc(name)}`, icon("ban"));
    await refreshLists().catch(() => {
    });
    redrawPeople();
  } catch (e) {
    toast(e.status === 404 ? "Blocking needs the updated EverGlow server code" : esc(e.message), icon("x"));
  }
}
function viewMedia(url, type = "image") {
  closePopovers();
  const media = type === "video" ? `<video src="${esc(url)}" controls autoplay playsinline></video>` : `<img src="${esc(url)}" alt="">`;
  const node = el(`<div class="media-view">${media}<div class="mv-bar"><a href="${esc(url)}" target="_blank" rel="noreferrer">${icon("link")} Open original</a><button class="icon-btn" data-close>${icon("x")}</button></div></div>`);
  const { ov, close } = openModal(node);
  ov.classList.add("media-overlay");
  $("[data-close]", node).onclick = close;
  node.addEventListener("mousedown", (e) => {
    if (e.target === node) close();
  });
}
async function viewBanner(id) {
  let p = id === meId() ? S.me : S.pubProfiles[id];
  if (!p || id !== meId() && Date.now() - (p.at || 0) > 6e4) {
    try {
      const r = await api("GET", `users/${encodeURIComponent(id)}/profile`);
      p = S.pubProfiles[id] = { ...r, at: Date.now() };
    } catch {
    }
  }
  if (p?.banner_url) return viewMedia(p.banner_url, "image");
  toast(`${esc(user(id).name)} has no banner`, icon("image"));
}
document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.closest(".overlay")) return;
  const banner = t.closest(".profile-card .pc-banner.img");
  if (banner) {
    e.stopPropagation();
    const id = $(".ub", banner.closest(".profile-card"))?.dataset.ub;
    return id && viewBanner(id);
  }
  const pic = t.closest(".profile-card .pc-body > .av.has-pic");
  if (pic) {
    e.stopPropagation();
    return viewMedia(user(pic.dataset.user).pfp, "image");
  }
  const att = t.closest("[data-view]");
  if (att && !t.closest("[data-favgif]")) {
    e.stopPropagation();
    return viewMedia(att.dataset.view, att.dataset.kind || "image");
  }
  const rp = t.closest("[data-jump]");
  if (rp) {
    e.stopPropagation();
    return jumpTo(rp.dataset.jump);
  }
  const sb = t.closest("[data-showblocked]");
  if (sb) {
    e.stopPropagation();
    S.showBlocked.add(sb.dataset.showblocked);
    return renderMessages(($("#msg-search")?.value || "").trim().toLowerCase());
  }
  const rb = t.closest("[data-reply]");
  if (rb) {
    e.stopPropagation();
    const m = (S.messages[S.view.convId] || []).find((x) => x.id === rb.dataset.reply);
    return m && startReply(m);
  }
  const ub = t.closest("[data-unblock]");
  if (ub) {
    e.stopPropagation();
    return setBlocked(ub.dataset.unblock, false);
  }
}, true);
function jumpTo(id) {
  const n = $(`.msg[data-id="${CSS.escape(id)}"]`);
  if (!n) return toast("That message isn't loaded. Scroll up to find it.", icon("reply"));
  n.scrollIntoView({ behavior: "smooth", block: "center" });
  n.classList.remove("flash");
  void n.offsetWidth;
  n.classList.add("flash");
}
const gifOnly = (m) => (m.attachments || []).some((a) => a.type === "gif" && a.url === m.content);
function attHTML(m) {
  const list = m.attachments || [];
  if (!list.length) return "";
  const maxW = list.length > 1 ? 255 : a0max(list[0]), maxH = list.length > 1 ? 240 : 360;
  return `<div class="atts ${list.length > 1 ? "multi" : ""}">${list.map((a) => {
    const ratio = a.w && a.h ? `style="aspect-ratio:${a.w}/${a.h};width:${Math.round(Math.min(a.w, maxW, maxH * a.w / a.h))}px"` : "";
    if (a.type === "video") return `<div class="att att-video" ${ratio}><video src="${esc(a.url)}" controls preload="metadata" playsinline></video></div>`;
    if (a.type === "gif" && /\.(mp4|webm)(\?|$)/i.test(a.url)) return `<div class="att att-gif" ${ratio}><video src="${esc(a.url)}" autoplay loop muted playsinline></video><button type="button" class="att-fav ${isFavGif(a.url) ? "on" : ""}" data-favgif="${esc(a.url)}" data-tip="Favorite">${icon("star")}</button></div>`;
    return `<div class="att ${a.type === "gif" ? "att-gif" : ""}" ${ratio} data-view="${esc(a.url)}"><img src="${esc(a.url)}" alt="${esc(a.name || "")}" loading="lazy">${a.type === "gif" ? `<button type="button" class="att-fav ${isFavGif(a.url) ? "on" : ""}" data-favgif="${esc(a.url)}" data-tip="Favorite">${icon("star")}</button>` : ""}</div>`;
  }).join("")}${list.some((a) => a.type === "gif") ? '<span class="klipy-mark">via KLIPY</span>' : ""}</div>`;
}
const a0max = (a) => a.type === "gif" ? 300 : 420;
document.addEventListener("load", (e) => {
  if (!e.target.matches?.(".att img, .att video")) return;
  const box = $("#messages");
  if (box && box.contains(e.target) && box.scrollHeight - box.scrollTop - box.clientHeight < e.target.clientHeight + 160) box.scrollTop = box.scrollHeight;
}, true);
function replyHTML(m) {
  if (!m.reply_to) return "";
  const known = m.reply_sender_id;
  const who = known ? user(m.reply_sender_id) : null;
  const text = !known ? "Original message was deleted" : S.blocked.has(m.reply_sender_id) ? "Blocked message" : m.reply_content ? isGifUrl(m.reply_content) ? "GIF" : m.reply_content : m.reply_has_att ? "Click to see attachment" : "";
  return `<div class="msg-reply" ${known ? `data-jump="${esc(m.reply_to)}"` : ""}>${icon("reply")}${known ? `${avatar(m.reply_sender_id, { status: false, cls: "rp-av" })}<b data-ruser="${esc(m.reply_sender_id)}">${esc(who.name)}</b>` : ""}<span>${esc(text)}</span></div>`;
}
function msgHTML(m, cont, preview) {
  if (!preview && S.blocked.has(m.sender_id) && !S.showBlocked.has(m.id)) {
    return `<div class="msg blocked-msg" data-id="${esc(m.id)}"><div class="gutter"></div><div class="msg-main"><span class="bm-text">${icon("ban")} Blocked message</span> <button class="link-btn" data-showblocked="${esc(m.id)}">Show</button></div></div>`;
  }
  const u = user(m.sender_id);
  const state = m.pending ? "pending" : m.failed ? "failed" : "";
  const live = !preview && !m.pending && !m.failed;
  const btns = [
    live && canSendHere() ? `<button class="mt-btn" data-reply="${esc(m.id)}" data-tip="Reply">${icon("reply")}</button>` : "",
    !preview && canDelete(m) ? `<button class="mt-btn danger" data-del="${esc(m.id)}" data-tip="Delete">${icon("trash")}</button>` : ""
  ].join("");
  const tools = btns ? `<div class="msg-tools">${btns}</div>` : "";
  const color = isChannelId(m.conversation_id) ? roleColor(curServer(), m.sender_id) : "";
  const reply = m.reply_to && !preview ? replyHTML(m) : "";
  const mentionsMe = m.reply_sender_id && m.reply_sender_id === meId() && m.sender_id !== meId();
  const showText = m.content && !gifOnly(m);
  return `<div class="msg ${cont && !reply ? "cont" : ""} ${state} ${reply ? "has-reply" : ""} ${mentionsMe ? "mentions-me" : ""}" data-id="${esc(m.id)}">${tools}${reply}
    ${cont && !reply ? `<div class="gutter">${timeFmt.format(new Date(ms(m.created_at)))}</div>` : avatar(m.sender_id, { status: false })}
    <div class="msg-main">
      ${cont && !reply ? "" : `<div class="msg-head"><span class="msg-author" data-user="${esc(m.sender_id)}" ${color ? `style="color:${esc(color)}"` : ""}>${esc(u.name)}</span><span data-tagfor="${esc(m.sender_id)}">${tagHTML(m.sender_id)}</span><span class="msg-time">${stamp(m.created_at)}</span></div>`}
      ${showText ? `<div class="msg-body ${isJumbo(m.content) ? "jumbo" : ""}">${fmt(m.content)}</div>` : ""}
      ${preview ? "" : attHTML(m)}
      ${m.pending && m.attachments ? '<span class="att-sending">Sending…</span>' : ""}
      ${m.failed ? `<span class="retry" data-retry="${esc(m.id)}">Couldn't send — click to retry</span>` : ""}
    </div></div>`;
}
function canSendHere() {
  if (!inThread()) return false;
  if (S.view.kind === "channel") return canHere(PERM.SEND);
  if (S.view.kind === "dm" && !S.view.group && S.blocked.has(S.view.userId)) return false;
  return !S.timeout;
}
async function sendMessage(text, extra = {}) {
  text = String(text || "").trim();
  const atts = extra.attachments || [];
  if (!text && !atts.length || !inThread()) return;
  const convId = S.view.convId, r = extra.reply;
  const tmp = {
    id: "tmp-" + uid(),
    conversation_id: convId,
    sender_id: meId(),
    content: text,
    created_at: Date.now(),
    pending: true,
    attachments: atts.length ? atts : null,
    reply_to: r ? r.id : null,
    reply_sender_id: r ? r.sender_id : null,
    reply_content: r ? String(r.content || "").slice(0, 140) : null,
    reply_has_att: r && r.attachments ? 1 : 0
  };
  const list = S.messages[convId] ||= [];
  list.push(tmp);
  appendMessage(tmp);
  Sound.send();
  const payload = { content: text, ...atts.length && { attachments: atts }, ...r && { reply_to: r.id } };
  if (S.sock?.open && S.sock.convId === convId && await EG.wsSend(convId, { type: "send", ...payload })) {
    tmp.timer = setTimeout(() => reconcile(convId, tmp), 8e3);
    return;
  }
  try {
    const saved = await api("POST", msgPath(convId), payload);
    receiveMessage(saved);
  } catch (e) {
    markFailed(convId, tmp);
    if (e.status === 403 || e.status === 429) toast(esc(e.message), icon(e.status === 429 ? "clock" : "x"));
    if (e.status === 429) window.onSendBlocked?.(convId, e.message);
  }
}
function retryMessage(id) {
  const convId = S.view.convId, list = S.messages[convId] || [];
  const i = list.findIndex((m2) => m2.id === id);
  if (i < 0) return;
  const [m] = list.splice(i, 1);
  $(`.msg[data-id="${id}"]`)?.remove();
  const reply = m.reply_to ? { id: m.reply_to, sender_id: m.reply_sender_id, content: m.reply_content, attachments: m.reply_has_att ? [1] : null } : null;
  sendMessage(m.content, { attachments: m.attachments || [], reply });
}
function resetDraft() {
  draft.atts.forEach((a) => a.preview && URL.revokeObjectURL(a.preview));
  draft.convId = null;
  draft.reply = null;
  draft.atts = [];
}
window.renderThread = (function(orig) {
  return function(...args) {
    const r = orig.apply(this, args);
    decorateComposer();
    return r;
  };
})(renderThread);
function decorateComposer() {
  const form = $("#composer");
  if (!form || !inThread()) return;
  if (draft.convId !== S.view.convId) {
    resetDraft();
    draft.convId = S.view.convId;
  }
  const box = $(".composer-box", form), input = $("#input");
  const dmBlocked = S.view.kind === "dm" && !S.view.group && S.blocked.has(S.view.userId);
  if (dmBlocked) {
    input.disabled = true;
    input.value = "";
    input.placeholder = "You blocked this person, so you can't message them.";
    box.classList.add("locked");
    $$(".cmp-btn", box).forEach((b) => b.disabled = true);
    if (!$(".blocked-bar", form)) form.insertAdjacentHTML("afterbegin", `<div class="blocked-bar">${icon("ban")} You blocked ${esc(user(S.view.userId).name)}. <button type="button" class="link-btn" data-unblock="${esc(S.view.userId)}">Unblock</button></div>`);
    $("#cmp-extra")?.remove();
    return;
  }
  $(".blocked-bar", form)?.remove();
  const locked = input.disabled;
  if (!$("#cmp-attach", box)) {
    box.insertAdjacentHTML("afterbegin", `<button type="button" class="cmp-btn" id="cmp-attach" data-tip="Upload a photo or video" ${locked ? "disabled" : ""}>${icon("plus")}</button><input type="file" id="cmp-file" accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime" multiple hidden>`);
    $("#cmp-emoji", box).insertAdjacentHTML("beforebegin", `<button type="button" class="cmp-btn gif-btn" id="cmp-gif" data-tip="GIFs" ${locked ? "disabled" : ""}><span>GIF</span></button>`);
    form.insertAdjacentHTML("afterbegin", '<div id="cmp-extra"></div>');
    $("#cmp-attach").onclick = (e) => {
      e.stopPropagation();
      $("#cmp-file").click();
    };
    $("#cmp-file").onchange = (e) => {
      addFiles([...e.target.files]);
      e.target.value = "";
    };
    $("#cmp-gif").onclick = (e) => {
      e.stopPropagation();
      toggleGifPicker();
    };
    input.addEventListener("paste", (e) => {
      const files = [...e.clipboardData?.files || []];
      if (files.length) {
        e.preventDefault();
        addFiles(files);
      }
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && draft.reply) {
        e.stopPropagation();
        draft.reply = null;
        renderDraft();
      }
    });
  }
  renderDraft();
}
function renderDraft() {
  const box = $("#cmp-extra");
  if (!box) return;
  const r = draft.reply;
  box.innerHTML = (r ? `<div class="reply-bar"><span>Replying to <b>${esc(user(r.sender_id).name)}</b></span><button type="button" class="icon-btn" data-cancel-reply data-tip="Cancel reply">${icon("x")}</button></div>` : "") + (draft.atts.length ? `<div class="att-tray">${draft.atts.map((a, i) => `<div class="att-chip ${a.url ? "" : a.error ? "error" : "busy"}">
        ${a.type === "video" ? `<video src="${esc(a.preview)}" muted></video>` : `<img src="${esc(a.preview)}" alt="">`}
        <span class="ac-name">${esc(a.error || a.name)}</span>${a.url || a.error ? "" : '<span class="ac-spin"></span>'}
        <button type="button" class="ac-x" data-unatt="${i}" data-tip="Remove">${icon("trash")}</button></div>`).join("")}</div>` : "");
  const c = $("[data-cancel-reply]", box);
  if (c) c.onclick = (e) => {
    e.stopPropagation();
    draft.reply = null;
    renderDraft();
  };
  $$("[data-unatt]", box).forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const [a] = draft.atts.splice(+b.dataset.unatt, 1);
    if (a?.preview) URL.revokeObjectURL(a.preview);
    renderDraft();
  });
  autosize();
}
function startReply(m) {
  if (!canSendHere()) return;
  draft.reply = m;
  draft.convId = S.view.convId;
  renderDraft();
  $("#input")?.focus();
}
const MAX_FILE = 25 * 1024 * 1024;
const OK_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
function mediaSize(a) {
  return new Promise((res) => {
    if (a.type === "video") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => res([v.videoWidth, v.videoHeight]);
      v.onerror = () => res([0, 0]);
      v.src = a.preview;
    } else {
      const i = new Image();
      i.onload = () => res([i.naturalWidth, i.naturalHeight]);
      i.onerror = () => res([0, 0]);
      i.src = a.preview;
    }
  });
}
function addFiles(files) {
  if (!canSendHere()) return;
  for (const f of files) {
    if (draft.atts.length >= 4) {
      toast("You can send up to 4 files at once", icon("x"));
      break;
    }
    if (!OK_TYPES.includes(f.type)) {
      toast(`${esc(f.name)}: you can send photos (PNG, JPG, GIF, WebP) and videos (MP4, WebM, MOV)`, icon("x"));
      continue;
    }
    if (f.size > MAX_FILE) {
      toast(`${esc(f.name)} is over 25 MB`, icon("x"));
      continue;
    }
    const a = { name: f.name.slice(0, 100), size: f.size, type: f.type.startsWith("video/") ? "video" : "image", preview: URL.createObjectURL(f), url: null, error: null };
    draft.atts.push(a);
    uploadAtt(a, f);
  }
  renderDraft();
}
async function uploadAtt(a, f) {
  const [w, h] = await mediaSize(a);
  a.w = w || null;
  a.h = h || null;
  const r = await EG.upload("attachment", new Uint8Array(await f.arrayBuffer()), f.type);
  if (!draft.atts.includes(a)) return;
  if (r.ok && r.data?.url) a.url = r.data.url;
  else a.error = r.status === 0 ? "Couldn't reach EverGlow" : r.status === 404 ? "Needs the updated server" : `Upload failed: ${r.error || r.status}`;
  renderDraft();
}
function autosize() {
  const i = $("#input");
  if (!i) return;
  i.style.height = "auto";
  i.style.height = Math.min(i.scrollHeight, 200) + "px";
  $("#cmp-send")?.classList.toggle("ready", !!i.value.trim() || draft.atts.some((a) => a.url));
}
function submitComposer() {
  const i = $("#input");
  if (!i || i.disabled) return;
  if (draft.atts.some((a) => !a.url && !a.error)) return toast("Wait for your files to finish uploading", icon("clock"));
  const ready = draft.atts.filter((a) => a.url).map(({ url, type, name, w, h, size }) => ({ url, type, name, w, h, size }));
  if (!i.value.trim() && !ready.length) return;
  sendMessage(i.value, { attachments: ready, reply: draft.reply });
  i.value = "";
  draft.atts.forEach((a) => a.preview && URL.revokeObjectURL(a.preview));
  draft.atts = [];
  draft.reply = null;
  renderDraft();
}
document.addEventListener("dragover", (e) => {
  if ($("#composer") && [...e.dataTransfer?.types || []].includes("Files")) {
    e.preventDefault();
    $("#chat")?.classList.add("drop");
  }
});
document.addEventListener("dragleave", (e) => {
  if (!e.relatedTarget) $("#chat")?.classList.remove("drop");
});
document.addEventListener("drop", (e) => {
  $("#chat")?.classList.remove("drop");
  if (!$("#composer") || !e.dataTransfer?.files?.length) return;
  e.preventDefault();
  addFiles([...e.dataTransfer.files]);
});
S.gifKey = void 0;
let gifCustomer = "";
async function gifSetup() {
  if (S.gifKey === void 0) {
    try {
      S.gifKey = (await api("GET", "gifs/config"))?.key || null;
    } catch {
      S.gifKey = null;
    }
  }
  if (!gifCustomer && meId()) {
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("everglow:" + meId()));
    gifCustomer = [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  return S.gifKey;
}
const KLIPY = "https://api.klipy.com/api/v1/";
function gifItems(r) {
  const list = Array.isArray(r?.data?.data) ? r.data.data : Array.isArray(r?.data) ? r.data : [];
  const pickFmt = (s) => s && (s.webp || s.gif || s.mp4);
  return list.map((it) => {
    const f = it?.file || {};
    const thumb = pickFmt(f.sm) || pickFmt(f.xs) || pickFmt(f.md) || pickFmt(f.hd);
    const full = pickFmt(f.md) || pickFmt(f.hd) || thumb;
    if (!thumb?.url || !full?.url) return null;
    return { slug: it.slug || it.id, title: it.title || "", thumb: thumb.url, url: full.url, w: full.width || thumb.width, h: full.height || thumb.height };
  }).filter(Boolean);
}
S.gifFavs = null;
async function loadGifFavs(force) {
  if (S.gifFavs && !force) return S.gifFavs;
  try {
    S.gifFavs = await api("GET", "gifs/favorites") || [];
  } catch {
    S.gifFavs = S.gifFavs || [];
  }
  return S.gifFavs;
}
const isFavGif = (url) => !!S.gifFavs?.some((g) => g.url === url);
async function toggleFavGif(g) {
  await loadGifFavs();
  const on = !isFavGif(g.url);
  try {
    await api("POST", "gifs/favorites", on ? { url: g.url, thumb: g.thumb || g.url, w: g.w || null, h: g.h || null, title: g.title || "", slug: g.slug || "" } : { url: g.url, on: false });
    if (on) S.gifFavs.unshift({ url: g.url, thumb: g.thumb || g.url, w: g.w || null, h: g.h || null, title: g.title || "", slug: g.slug || "" });
    else S.gifFavs = S.gifFavs.filter((x) => x.url !== g.url);
    $$(`[data-favgif="${CSS.escape(g.url)}"]`).forEach((b) => b.classList.toggle("on", on));
    return on;
  } catch (e) {
    toast(e.status === 404 ? "Favorite GIFs need the updated EverGlow server code" : esc(e.message), icon("x"));
    return !on;
  }
}
const isVid = (u) => /\.(mp4|webm)(\?|$)/i.test(u);
function gifTile(g, i) {
  return `<div class="gp-item" role="button" tabindex="0" data-g="${i}" title="${esc(g.title || "")}" style="${g.w && g.h ? `aspect-ratio:${g.w}/${g.h}` : ""}">${isVid(g.thumb) ? `<video src="${esc(g.thumb)}" autoplay loop muted playsinline></video>` : `<img src="${esc(g.thumb)}" alt="" loading="lazy">`}
    <button type="button" class="gp-fav ${isFavGif(g.url) ? "on" : ""}" data-favgif="${esc(g.url)}" data-tip="Favorite">${icon("star")}</button></div>`;
}
function toggleGifPicker() {
  if ($(".gif-pop")) return closePopovers();
  closePopovers();
  const pop = el(`<div class="gif-pop"><div class="gp-head"><div class="search">${icon("search")}<input id="gif-q" placeholder="Search KLIPY" maxlength="60"></div>
      <button type="button" class="icon-btn gp-tab" id="gif-favs" data-tip="Favorites">${icon("star")}</button></div>
    <div class="gp-grid" id="gif-grid"><div class="gp-note">Loading…</div></div><div class="gp-foot">Powered by <b>KLIPY</b></div></div>`);
  $("#composer").appendChild(pop);
  pop.addEventListener("click", (e) => e.stopPropagation());
  const q = $("#gif-q", pop), grid = $("#gif-grid", pop), favBtn = $("#gif-favs", pop);
  let seq = 0, timer = 0, items = [], term = "", key = null, showFavs = false;
  const send = (g) => {
    closePopovers();
    if (!canSendHere()) return;
    sendMessage(g.url, { attachments: [{ url: g.url, type: "gif", name: (g.title || "").slice(0, 100), w: g.w || null, h: g.h || null }], reply: draft.reply });
    draft.reply = null;
    renderDraft();
    if (g.slug && key) EG.gifFetch(`${KLIPY}${encodeURIComponent(key)}/gifs/share/${encodeURIComponent(g.slug)}`, { customer_id: gifCustomer, q: showFavs ? "" : term }).catch(() => {
    });
  };
  grid.onclick = async (e) => {
    const star = e.target.closest("[data-favgif]");
    if (star) {
      const g = items[+star.closest("[data-g]").dataset.g];
      await toggleFavGif(g);
      if (showFavs && !isFavGif(g.url)) star.closest("[data-g]").remove();
      return;
    }
    const b = e.target.closest("[data-g]");
    if (b) send(items[+b.dataset.g]);
  };
  const paint = (list, empty) => {
    items = list;
    grid.innerHTML = list.length ? list.map(gifTile).join("") : `<div class="gp-note">${empty}</div>`;
  };
  const load = async () => {
    const my = ++seq;
    term = q.value.trim();
    [key] = await Promise.all([gifSetup(), loadGifFavs()]);
    if (my !== seq || !pop.isConnected) return;
    favBtn.classList.toggle("on", showFavs);
    if (showFavs) {
      const t = term.toLowerCase();
      return paint(S.gifFavs.filter((g) => !t || (g.title || "").toLowerCase().includes(t)), term ? `No favorites match “${esc(term)}”.` : "No favorites yet. Click the star on any GIF to save it here.");
    }
    if (!key) {
      grid.innerHTML = `<div class="gp-note">GIFs aren't set up yet. The EverGlow server needs a KLIPY API key (KLIPY_API_KEY).</div>`;
      return;
    }
    grid.innerHTML = '<div class="gp-note">Loading…</div>';
    const params = new URLSearchParams({ page: "1", per_page: "30", customer_id: gifCustomer, content_filter: "medium", locale: (navigator.language || "en-US").slice(-2).toLowerCase() });
    if (term) params.set("q", term);
    const r = await EG.gifFetch(`${KLIPY}${encodeURIComponent(key)}/gifs/${term ? "search" : "trending"}?${params}`);
    if (my !== seq || !pop.isConnected) return;
    if (!r.ok) {
      const why = r.data?.errors?.message?.[0] || r.error || r.status;
      grid.innerHTML = `<div class="gp-note">Couldn't load GIFs${r.status === 0 ? ". Check your connection." : ` (${esc(why)})`}</div>`;
      return;
    }
    paint(gifItems(r.data), `No GIFs found for “${esc(term)}”.`);
  };
  favBtn.onclick = () => {
    showFavs = !showFavs;
    q.placeholder = showFavs ? "Search your favorites" : "Search KLIPY";
    load();
  };
  q.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(load, showFavs ? 0 : 300);
  };
  q.onkeydown = (e) => {
    if (e.key === "Escape") closePopovers();
  };
  setTimeout(() => q.focus(), 30);
  load();
}
const gifFromMsg = (m) => {
  const a = (m.attachments || []).find((x) => x.type === "gif");
  return a && { url: a.url, thumb: a.url, w: a.w, h: a.h, title: a.name || "" };
};
document.addEventListener("click", async (e) => {
  const star = e.target.closest(".atts [data-favgif]");
  if (!star) return;
  e.stopPropagation();
  const m = (S.messages[S.view.convId] || []).find((x) => x.id === star.closest(".msg")?.dataset.id);
  const g = m && gifFromMsg(m);
  if (g) toast(await toggleFavGif(g) ? "Added to your favorite GIFs" : "Removed from your favorite GIFs", icon("star"));
}, true);
function applyCardTheme(card, p) {
  const a = p?.theme_primary, b = p?.theme_accent;
  card.classList.toggle("themed", !!(a && b));
  if (a && b) {
    card.style.setProperty("--pc-1", a);
    card.style.setProperty("--pc-2", b);
  }
}
window.fillProfileCard = (function(orig) {
  return function(card, id, p) {
    orig(card, id, p);
    applyCardTheme(card, p);
  };
})(fillProfileCard);
window.showProfile = (function(orig) {
  return function(id, anchor) {
    orig(id, anchor);
    const card = $(".profile-card");
    if (!card) return;
    const nick = nickFor(id);
    if (nick && S.users[id]) {
      const n = $(".pc-name", card);
      if (n?.firstChild?.nodeType === 3) n.firstChild.textContent = nick;
      $(".pc-sub", card)?.insertAdjacentHTML("beforebegin", `<div class="pc-real">${esc(S.users[id].name)}</div>`);
    }
    showGameOnCard(card, id);
    showSpotifyOnCard(card, id);
    if (S.blocked.has(id)) $(".pc-msg", card)?.closest("div")?.insertAdjacentHTML("beforebegin", `<div class="pc-blocked">${icon("ban")} You blocked this person</div>`);
  };
})(showProfile);
window.refreshMyBadges = (function(orig) {
  return function(...args) {
    const r = orig.apply(this, args);
    themeEditor();
    spotifyEditor();
    gameEditor();
    return r;
  };
})(refreshMyBadges);
let ptState = null;
function profileThemeValue() {
  return ptState ? ptState.on ? { primary: ptState.p1, accent: ptState.p2 } : null : void 0;
}
function themeEditor() {
  const saveRow = $("#pe-save")?.closest(".btn-row");
  if (!saveRow || $("#pt-box")) return;
  const me = S.me || {};
  ptState = { on: !!(me.theme_primary && me.theme_accent), p1: me.theme_primary || "#5b2a86", p2: me.theme_accent || "#1f7a8c" };
  saveRow.insertAdjacentHTML("beforebegin", `<div id="pt-box"><h3 class="set-h">Profile theme</h3>
    <p class="set-note" style="margin:0 0 8px">Pick two colors. Your profile card fades from one to the other for everyone who opens it.</p>
    <div class="pt-row">
      <label class="pt-swatch"><input type="color" id="pt-1" value="${esc(ptState.p1)}"><span>Primary</span></label>
      <label class="pt-swatch"><input type="color" id="pt-2" value="${esc(ptState.p2)}"><span>Accent</span></label>
      <div class="pt-preview" id="pt-prev"><div class="pt-pb"></div><div class="pt-pa">${avatar(meId(), { status: false })}<b>${esc(nameOf(me))}</b><small>@${esc(me.username || "")}</small></div></div>
      <button type="button" class="btn ghost" id="pt-toggle"></button>
    </div></div>`);
  const prev = $("#pt-prev"), c1 = $("#pt-1"), c2 = $("#pt-2"), tog = $("#pt-toggle");
  const paint = () => {
    prev.style.setProperty("--pc-1", ptState.on ? c1.value : "var(--bg-3)");
    prev.style.setProperty("--pc-2", ptState.on ? c2.value : "var(--bg-3)");
    tog.textContent = ptState.on ? "Remove Theme" : "Use Theme";
  };
  c1.oninput = c2.oninput = () => {
    ptState.on = true;
    ptState.p1 = c1.value;
    ptState.p2 = c2.value;
    paint();
  };
  tog.onclick = () => {
    ptState.on = !ptState.on;
    paint();
  };
  paint();
}
S.spotify = {};
const fmtTime = (msv) => {
  const t = Math.max(0, Math.floor(msv / 1e3));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
async function spotifyFor(id) {
  const c = S.spotify[id];
  if (c && Date.now() - c.at < 15e3) return c.playing;
  try {
    const r = await api("GET", `users/${encodeURIComponent(id)}/spotify`);
    S.spotify[id] = { playing: r?.playing || null, at: Date.now() };
  } catch {
    S.spotify[id] = { playing: null, at: Date.now() };
  }
  return S.spotify[id].playing;
}
async function showSpotifyOnCard(card, id) {
  const p = await spotifyFor(id);
  if (!p || !card.isConnected || $(".pc-spotify", card)) return;
  const start = Date.now() - (p.progress_ms + (Date.now() - p.at));
  const box = el(`<div class="pc-sec pc-spotify"><h4>Listening to Spotify</h4>
    <div class="sp-row">${p.art ? `<img class="sp-art" src="${esc(p.art)}" alt="">` : `<div class="sp-art">${icon("spotify")}</div>`}
      <div class="sp-info"><a class="sp-title" ${p.url ? `href="${esc(p.url)}" target="_blank" rel="noreferrer"` : ""}>${esc(p.title)}</a>
        <div class="sp-sub">by ${esc(p.artists.join(", "))}</div>${p.album ? `<div class="sp-sub">on ${esc(p.album)}</div>` : ""}</div></div>
    <div class="sp-bar"><i></i></div><div class="sp-times"><span class="sp-now"></span><span>${fmtTime(p.duration_ms)}</span></div></div>`);
  const about = $(".pc-about", card);
  about.parentNode.insertBefore(box, about.nextSibling);
  const tickBar = () => {
    if (!box.isConnected) return clearInterval(timer);
    const at = Math.min(p.duration_ms, Date.now() - start);
    $(".sp-bar i", box).style.width = (p.duration_ms ? at / p.duration_ms * 100 : 0) + "%";
    $(".sp-now", box).textContent = fmtTime(at);
  };
  const timer = setInterval(tickBar, 1e3);
  tickBar();
  const cb = card.getBoundingClientRect();
  if (cb.bottom > innerHeight - 10) card.style.top = Math.max(40, innerHeight - cb.height - 10) + "px";
}
async function spotifyEditor() {
  const anchor = $("#my-badges");
  if (!anchor || $("#sp-box")) return;
  const box = el('<div id="sp-box"><h3 class="set-h">Connections</h3><div class="sp-conn"><div class="set-note">Loading…</div></div></div>');
  anchor.parentNode.insertBefore(box, anchor);
  let st;
  try {
    st = await api("GET", "spotify/me");
  } catch (e) {
    st = { error: e.status === 404 ? "Spotify needs the updated EverGlow server code." : "Couldn't reach EverGlow." };
  }
  if (!box.isConnected) return;
  const row = $(".sp-conn", box);
  const head = "";
  if (st.error || !st.configured) {
    row.innerHTML = `${head}<div class="row-text"><b>Spotify</b><small>${esc(st.error || "Spotify isn't set up on the EverGlow server yet.")}</small></div>`;
    return;
  }
  if (!st.connected) {
    row.innerHTML = `${head}<div class="row-text"><b>Spotify</b><small>Show what you're listening to on your profile.</small></div><button class="btn primary" id="sp-connect">Connect</button>`;
    $("#sp-connect", row).onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        const r = await api("GET", "spotify/connect");
        window.open(r.url, "_blank", "noopener");
        btn.textContent = "Waiting for Spotify…";
        for (let i = 0; i < 60 && box.isConnected; i++) {
          await new Promise((res) => setTimeout(res, 3e3));
          const now = await api("GET", "spotify/me").catch(() => null);
          if (now?.connected) {
            toast(`Connected Spotify as ${esc(now.display_name || "you")}`, icon("spotify"));
            box.remove();
            return spotifyEditor();
          }
        }
        if (box.isConnected) {
          btn.disabled = false;
          btn.textContent = "Connect";
        }
      } catch (ex) {
        btn.disabled = false;
        toast(esc(ex.message), icon("x"));
      }
    };
    return;
  }
  row.innerHTML = `${head}<div class="row-text"><b>Spotify</b><small>Connected as ${esc(st.display_name || "you")}</small></div>
    <label class="sp-show"><span>Show on profile</span><button class="switch ${st.show ? "on" : ""}" id="sp-show" aria-pressed="${!!st.show}"></button></label>
    <button class="btn ghost" id="sp-off">Disconnect</button>
    <div class="sp-check" id="sp-check">Asking Spotify what you're playing…</div>`;
  const runCheck = async () => {
    const out = $("#sp-check", row);
    if (!out) return;
    out.textContent = "Asking Spotify what you're playing…";
    let c;
    try {
      c = (await api("GET", "spotify/me?check=1"))?.check;
    } catch {
      c = null;
    }
    if (!out.isConnected) return;
    const again = ' <button type="button" class="link-btn" id="sp-again">Check again</button>';
    let msg;
    if (!c) msg = "Couldn't ask Spotify just now.";
    else if (c.playing) msg = `${icon("check")} Now playing <b>${esc(c.playing.title)}</b> by ${esc(c.playing.artists.join(", "))}. It's on your profile card${st.show ? "" : ' once "Show on profile" is on'}.`;
    else if (c.state === "expired") msg = "Spotify stopped accepting this connection. Disconnect, then connect again.";
    else if (c.status === 204 || c.state === "nothing") msg = "Spotify says nothing is playing on this account right now. Start a song in Spotify. If you're in a <b>Private Session</b>, turn it off, because Spotify hides what you play then.";
    else if (c.state === "paused") msg = "Spotify says your music is paused. Press play and check again.";
    else if (c.state === "podcast") msg = "You're playing a podcast. Only songs show on your profile.";
    else if (c.state === "ad") msg = "Spotify is playing an ad right now. Check again after it.";
    else if (c.status === 403) msg = `Spotify refused: <b>${esc(c.error || "forbidden")}</b>. In your Spotify app on developer.spotify.com, add this Spotify account under User Management.`;
    else if (c.status === 429) msg = "Spotify is busy. Wait a minute and check again.";
    else msg = `Spotify answered with an error (${esc(c.status ?? "?")})${c.error ? `: <b>${esc(c.error)}</b>` : ""}.`;
    out.innerHTML = msg + again;
    $("#sp-again", out).onclick = runCheck;
    if (c?.playing) delete S.spotify[meId()];
  };
  runCheck();
  $("#sp-show", row).onclick = async (e) => {
    const b = e.currentTarget, on = !b.classList.contains("on");
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
    try {
      await api("POST", "spotify/settings", { show: on });
      delete S.spotify[meId()];
    } catch (ex) {
      b.classList.toggle("on", !on);
      toast(esc(ex.message), icon("x"));
    }
  };
  $("#sp-off", row).onclick = async () => {
    if (!await confirmModal({ title: "Disconnect Spotify?", body: "Your profile will stop showing what you're listening to.", confirm: "Disconnect" })) return;
    try {
      await api("POST", "spotify/disconnect");
      delete S.spotify[meId()];
      box.remove();
      spotifyEditor();
    } catch (ex) {
      toast(esc(ex.message), icon("x"));
    }
  };
}
S.activity = {};
const canSeeGames = () => typeof EG.gameNow === "function";
const showGamePref = () => localStorage.getItem("everglow.showGame:" + meId()) !== "0";
let gameWatch = null;
function startGameWatch() {
  if (!canSeeGames() || gameWatch) return;
  let sent = null, sentAt = 0;
  const tick = async () => {
    const g = showGamePref() ? await EG.gameNow().catch(() => null) : null;
    S.myGame = g;
    const name = g?.name || null;
    if (name === sent && (!name || Date.now() - sentAt < 6e4)) return;
    try {
      await api("POST", "activity", { game: name ? { name, started_at: g.since, appid: g.appid || null } : null });
      sent = name;
      sentAt = Date.now();
      delete S.activity[meId()];
    } catch {
    }
    const st = $("#game-now");
    if (st) st.innerHTML = gameStatusText();
  };
  gameWatch = setInterval(tick, 2e4);
  tick();
}
function stopGameWatch() {
  clearInterval(gameWatch);
  gameWatch = null;
  S.myGame = null;
}
async function activityFor(id) {
  const c = S.activity[id];
  if (c && Date.now() - c.at < 15e3) return c.game;
  try {
    const r = await api("GET", `users/${encodeURIComponent(id)}/activity`);
    S.activity[id] = { game: r?.game || null, at: Date.now() };
  } catch {
    S.activity[id] = { game: null, at: Date.now() };
  }
  return S.activity[id].game;
}
const playedFor = (ms2) => {
  const m = Math.max(0, Math.floor(ms2 / 6e4));
  return m < 1 ? "just started" : m < 60 ? `for ${m} minute${m === 1 ? "" : "s"}` : `for ${Math.floor(m / 60)}h ${m % 60}m`;
};
async function showGameOnCard(card, id) {
  const g = await activityFor(id);
  if (!g || !card.isConnected || $(".pc-game", card)) return;
  const box = el(`<div class="pc-sec pc-game"><h4>Playing a game</h4>
    <div class="gm-row">${g.appid ? `<img class="gm-art" alt="" src="https://cdn.cloudflare.steamstatic.com/steam/apps/${encodeURIComponent(g.appid)}/header.jpg" onerror="this.remove()">` : ""}<div class="gm-info"><div class="gm-title">${esc(g.name)}</div><div class="gm-sub"></div></div></div></div>`);
  const about = $(".pc-about", card);
  const before = $(".pc-spotify", card) || about?.nextSibling;
  if (about) about.parentNode.insertBefore(box, before);
  else return;
  const tick = () => {
    if (!box.isConnected) return clearInterval(timer);
    $(".gm-sub", box).textContent = playedFor(Date.now() - g.started_at);
  };
  const timer = setInterval(tick, 3e4);
  tick();
  const cb = card.getBoundingClientRect();
  if (cb.bottom > innerHeight - 10) card.style.top = Math.max(40, innerHeight - cb.height - 10) + "px";
}
function gameStatusText() {
  if (!showGamePref()) return "Turned off. Nobody sees what you play.";
  return S.myGame ? `${icon("check")} Playing <b>${esc(S.myGame.name)}</b> right now. It's on your profile card.` : "No game running right now. Start one and it shows up within about 20 seconds.";
}
function gameEditor() {
  const sp = $("#sp-box");
  const anchor = sp || $("#my-badges");
  if (!anchor || $("#gm-box")) return;
  const box = el(`<div id="gm-box" class="sp-conn gm-conn">
    <div class="row-text"><b>Game activity</b><small>${canSeeGames() ? "Show the game you're playing on your profile." : "Works in the EverGlow desktop app, which can see what games are running."}</small></div>
    ${canSeeGames() ? `<label class="sp-show"><span>Show on profile</span><button class="switch ${showGamePref() ? "on" : ""}" id="gm-show" aria-pressed="${showGamePref()}"></button></label>
    <div class="sp-check" id="game-now"></div>` : ""}</div>`);
  if (sp) sp.after(box);
  else anchor.parentNode.insertBefore(box, anchor);
  if (!canSeeGames()) return;
  $("#game-now", box).innerHTML = gameStatusText();
  $("#gm-show", box).onclick = async (e) => {
    const b = e.currentTarget, on = !b.classList.contains("on");
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
    localStorage.setItem("everglow.showGame:" + meId(), on ? "1" : "0");
    if (!on) {
      S.myGame = null;
      await api("POST", "activity", { game: null }).catch(() => {
      });
      delete S.activity[meId()];
    }
    stopGameWatch();
    startGameWatch();
    $("#game-now", box).innerHTML = gameStatusText();
  };
}
(() => {
  if (!EG?.onUpdateReady) return;
  const show = (info) => {
    if (!info || $("#upd-note")) return;
    const v = String(info.version || "").replace(/[^0-9A-Za-z.\-]/g, "");
    const n = el(`<div id="upd-note" class="upd-note"><div><b>Update ready</b><small>EverGlow ${v} is downloaded.</small></div><button class="btn primary" type="button">Restart</button><button class="upd-x" type="button" aria-label="Later">×</button></div>`);
    n.querySelector(".btn").onclick = () => {
      n.querySelector(".btn").textContent = "Restarting…";
      EG.installUpdate();
    };
    n.querySelector(".upd-x").onclick = () => n.remove();
    document.body.appendChild(n);
  };
  EG.onUpdateReady(show);
  EG.updateStatus?.().then(show).catch(() => {
  });
})();
