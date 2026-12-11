"use strict";
Object.assign(ICON_PATHS, {
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  boot: '<path d="M16 17l5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  pencil: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>'
});
S.groups = [];
S.tags = {};
S.timeout = null;
S.clockSkew = 0;
S.pubProfiles = {};
S.badgeAt = {};
const PERM = { ADMIN: 1, MANAGE_SERVER: 2, MANAGE_CHANNELS: 4, MANAGE_ROLES: 8, KICK: 16, BAN: 32, MANAGE_MESSAGES: 64, INVITE: 128, SEND: 256, CONNECT: 512 };
const PERM_INFO = [
  ["ADMIN", "Administrator", "Every permission, and can change anything. Only give this to people you really trust."],
  ["MANAGE_SERVER", "Manage Server", "Change the server name, icon, banner, tag and invite code."],
  ["MANAGE_CHANNELS", "Manage Channels", "Create, edit, move and delete channels and categories."],
  ["MANAGE_ROLES", "Manage Roles", "Create and edit roles below their highest role, and give them to people."],
  ["KICK", "Kick Members", "Remove people from the server. They can come back with an invite."],
  ["BAN", "Ban Members", "Remove people and stop them coming back. See and lift bans."],
  ["MANAGE_MESSAGES", "Manage Messages", "Delete other people's messages."],
  ["INVITE", "Create Invite", "See the server's invite code."],
  ["SEND", "Send Messages", "Send messages in text channels."],
  ["CONNECT", "Connect", "Join voice channels."]
];
const srvData = (serverId) => S.srv[serverId || S.view.serverId];
const canIn = (d, perm) => !!d && ((d.my_perms ?? (d.server?.owner_id === meId() ? 1023 : 896)) & perm) === perm;
const chanPerms = (d, chId) => d?.channels?.find((c) => c.id === chId)?.my_perms;
const canHere = (perm) => {
  const p = S.view.kind === "channel" ? chanPerms(curServer(), S.view.convId) : void 0;
  return p !== void 0 ? (p & perm) === perm : canIn(curServer(), perm);
};
const managesAny = (d) => canIn(d, PERM.MANAGE_SERVER) || canIn(d, PERM.MANAGE_ROLES) || canIn(d, PERM.KICK) || canIn(d, PERM.BAN) || canIn(d, PERM.MANAGE_CHANNELS);
function memberOf(d, uid) {
  return d?.members.find((m) => m.user_id === uid);
}
function rolesOf(d, uid) {
  const ids = memberOf(d, uid)?.roles || [];
  return (d?.roles || []).filter((r) => ids.includes(r.id));
}
function roleColor(d, uid) {
  return rolesOf(d, uid).find((r) => r.color)?.color || "";
}
function topPos(d, uid) {
  if (!d) return -1e9;
  if (d.server.owner_id === uid) return 1e9;
  const rs = rolesOf(d, uid);
  return rs.length ? Math.max(...rs.map((r) => r.position)) : -1e9;
}
const outranks = (d, uid) => d.server.owner_id === meId() || uid !== d.server.owner_id && topPos(d, uid) < (d.my_top ?? topPos(d, meId()));
const tagHTML = (uid) => {
  const t = S.tags[uid];
  return t ? `<span class="srv-tag" data-tip="${esc(t.serverName)}">${t.icon ? `<img src="${esc(t.icon)}" alt="">` : icon("tag")}${esc(t.tag)}</span>` : "";
};
function wantTags(ids) {
  const fresh = ids.filter((id) => id && !(id in S.badges));
  if (fresh.length) wantBadges(...fresh);
}
async function fetchBadges() {
  badgeTimer = 0;
  const ids = [...badgeQueue].slice(0, 100);
  ids.forEach((id) => badgeQueue.delete(id));
  if (!ids.length) return;
  ids.forEach((id) => S.badges[id] = S.badges[id] || []);
  let tagsChanged = false;
  try {
    const r = await api("GET", `badges?ids=${ids.map(encodeURIComponent).join(",")}`);
    S.badgeAdmin = !!r.admin;
    for (const id of ids) {
      setBadges(id, r.badges[id] || [], (r.notes || {})[id] || {}, (r.hidden || {})[id] || []);
      S.badgeAt[id] = Date.now();
      const t = (r.tags || {})[id] || null;
      if (JSON.stringify(S.tags[id] || null) !== JSON.stringify(t)) {
        tagsChanged = true;
        if (t) S.tags[id] = t;
        else delete S.tags[id];
      }
    }
  } catch {
  }
  if (tagsChanged) {
    $$("[data-tagfor]").forEach((n) => n.innerHTML = tagHTML(n.dataset.tagfor));
    if (inThread()) renderMessages();
    renderMembers();
  }
  if (badgeQueue.size) wantBadges();
}
function refreshTag(uid) {
  delete S.badges[uid];
  wantBadges(uid);
}
const groupById = (id) => S.groups.find((g) => g.id === id);
const isGroupConv = (id) => String(id || "").startsWith("gc_");
function groupName(g) {
  if (!g) return "Group";
  if (g.name) return g.name;
  const others = g.members.filter((m) => m.user_id !== meId()).map((m) => user(m.user_id).name);
  return others.length ? others.slice(0, 4).join(", ") + (others.length > 4 ? ` +${others.length - 4}` : "") : "Just you";
}
function groupAvatar(g, cls = "") {
  const hue = hash(g.id) % 360;
  return `<div class="av grp-av ${cls}" style="--av:${avBg(hue)};--av-gray:${avGray(hue)}">${icon("users")}</div>`;
}
async function refreshGroups() {
  try {
    const list = await api("GET", "groups") || [];
    for (const g of list) for (const m of g.members) cacheUser(m.user_id, { name: nameOf(m), username: m.username, pfp: m.pfp_url, status: m.status });
    const prev = S.groups;
    S.groups = list;
    if (S.baselinedGroups) notifyGroupMessages(prev);
    S.baselinedGroups = true;
    if (S.view.group && !groupById(S.view.group)) {
      closeSocket();
      S.view = { kind: "friends", tab: "online" };
      renderAll();
      toast("You're no longer in that group", icon("leave"));
    }
  } catch (e) {
    if (e.status !== 404) throw e;
  }
}
function notifyGroupMessages(prev) {
  for (const g of S.groups) {
    const before = prev.find((x) => x.id === g.id)?.unread || 0;
    if (g.unread <= before) continue;
    const viewing = S.view.group === g.id;
    if (viewing && document.hasFocus()) {
      markRead(g.id);
      continue;
    }
    Sound.notify();
    const body = g.last_message || "New message";
    if (settings.desktopNotifs) EG.notify(groupName(g), body, g.id);
    else toast(`<div><b>${esc(groupName(g))}</b><small>${esc(body)}</small></div>`, groupAvatar(g), () => openGroup(g.id));
  }
}
async function openGroup(gid) {
  if (S.view.group === gid) return;
  closeSocket();
  closePopovers();
  S.view = { kind: "dm", convId: gid, group: gid };
  S.typing = null;
  renderRail();
  renderSidebar();
  renderMembers();
  renderThread(true);
  try {
    await loadLatest(gid);
    if (S.view.convId !== gid) return;
    renderMessages();
    openSocket(gid);
    markRead(gid);
  } catch (e) {
    if (S.view.convId === gid) $("#messages").innerHTML = `<div class="welcome"><p>Couldn't load messages${e.status === 0 ? " — you seem to be offline" : ""}.</p></div>`;
  }
}
function markRead(convId, otherId) {
  clearTimeout(readTimer);
  readTimer = setTimeout(async () => {
    try {
      await api("POST", `dm/conversations/${encodeURIComponent(convId)}/read`);
    } catch {
    }
    const g = groupById(convId);
    if (g) g.unread = 0;
    else if (otherId) S.unread[otherId] = 0;
    renderRail();
    renderSidebar();
  }, 300);
}
function friendPicker({ title, lead, exclude = [], max = GROUP_MAX - 1, button, onDone, allowName = false }) {
  const friends = S.friends.filter((f) => !exclude.includes(f.user_id));
  if (!friends.length) return toast(exclude.length ? "All your friends are already here" : "Add a friend first", icon("userPlus"));
  const chosen = new Set();
  const node = el(`<div class="modal fp-modal"><button class="icon-btn x" data-close>${icon("x")}</button><h2>${esc(title)}</h2><p class="lead">${lead}</p>
    <div class="search fp-search">${icon("search")}<input id="fp-q" placeholder="Type the username of a friend"></div>
    <div class="fp-list">${friends.map((f) => `<label class="fr-row fp-row" data-pick="${esc(f.user_id)}">${avatar(f.user_id)}<div class="fr-info"><div class="fr-name">${esc(nameOf(f))}<small>@${esc(f.username || "")}</small></div></div><span class="fp-box">${icon("check")}</span></label>`).join("")}</div>
    ${allowName ? `<label class="field fp-name" hidden><span>Group name (optional)</span><input class="input" id="fp-name" maxlength="64" placeholder="Name your group"></label>` : ""}
    <p class="auth-error" id="fp-err"></p>
    <div class="btn-row"><span class="fp-count" id="fp-count"></span><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="fp-go" disabled></button></div></div>`);
  const { close } = openModal(node);
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  const paint = () => {
    $$(".fp-row", node).forEach((r) => r.classList.toggle("on", chosen.has(r.dataset.pick)));
    $("#fp-go", node).disabled = !chosen.size;
    $("#fp-go", node).textContent = button(chosen.size);
    $("#fp-count", node).textContent = max < 50 ? `${chosen.size}/${max} picked` : "";
    const nm = $(".fp-name", node);
    if (nm) nm.hidden = chosen.size < 2;
  };
  $(".fp-list", node).onclick = (e) => {
    const r = e.target.closest("[data-pick]");
    if (!r) return;
    e.preventDefault();
    const id = r.dataset.pick;
    if (chosen.has(id)) chosen.delete(id);
    else if (chosen.size >= max) {
      $("#fp-err", node).textContent = `A group chat can have at most ${GROUP_MAX} people`;
      return;
    } else chosen.add(id);
    $("#fp-err", node).textContent = "";
    paint();
  };
  $("#fp-q", node).oninput = (e) => {
    const q = e.target.value.trim().toLowerCase();
    $$(".fp-row", node).forEach((r) => {
      const f = S.friends.find((x) => x.user_id === r.dataset.pick);
      r.hidden = !!q && !`${nameOf(f)} ${f.username || ""}`.toLowerCase().includes(q);
    });
  };
  $("#fp-go", node).onclick = async () => {
    $("#fp-go", node).disabled = true;
    try {
      await onDone([...chosen], $("#fp-name", node)?.value || "");
      close();
    } catch (ex) {
      $("#fp-err", node).textContent = ex.status === 0 ? "Couldn't reach EverGlow." : ex.message;
      $("#fp-go", node).disabled = false;
    }
  };
  paint();
  setTimeout(() => $("#fp-q", node).focus(), 30);
}
const GROUP_MAX = 10;
function newDmModal() {
  if (!S.friends.length) {
    closeSocket();
    S.view = { kind: "friends", tab: "add" };
    renderAll();
    return toast("Add a friend first, then you can message them", icon("userPlus"));
  }
  friendPicker({
    title: "Select Friends",
    lead: `Pick one friend to message them, or up to ${GROUP_MAX - 1} to start a group chat.`,
    allowName: true,
    button: (n) => n > 1 ? "Create Group" : "Create DM",
    onDone: async (ids, name) => {
      if (ids.length === 1) return openWithUser(ids[0]);
      const g = await api("POST", "groups", { members: ids, name });
      await refreshGroups().catch(() => {
      });
      if (!groupById(g.id)) S.groups.unshift({ ...g, unread: 0, last_message_at: g.created_at });
      Sound.join();
      openGroup(g.id);
    }
  });
}
function addToGroupModal(gid) {
  const g = groupById(gid);
  if (!g) return;
  const left = GROUP_MAX - g.members.length;
  if (left <= 0) return toast(`This group is full (${GROUP_MAX} people)`, icon("users"));
  friendPicker({
    title: `Add friends to ${groupName(g)}`,
    lead: `This group can take ${left} more ${left === 1 ? "person" : "people"}.`,
    exclude: g.members.map((m) => m.user_id),
    max: left,
    button: (n) => n ? `Add ${n}` : "Add",
    onDone: async (ids) => {
      await api("POST", `groups/${encodeURIComponent(gid)}/add`, { userIds: ids });
      await refreshGroups();
      renderAll();
    }
  });
}
async function renameGroup(gid) {
  const g = groupById(gid);
  if (!g) return;
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon("x")}</button><h2>Rename group</h2><p class="lead">Everyone in the group sees the new name.</p>
    <form id="rg-form"><label class="field"><span>Group name</span><input class="input" id="rg-name" maxlength="64" value="${esc(g.name || "")}" placeholder="${esc(groupName(g))}"></label>
    <p class="auth-error" id="rg-err"></p><div class="btn-row"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">Save</button></div></form></div>`);
  const { close } = openModal(node);
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  setTimeout(() => $("#rg-name", node).select(), 30);
  $("#rg-form", node).onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = await api("PUT", `groups/${encodeURIComponent(gid)}`, { name: $("#rg-name", node).value });
      g.name = r.name;
      close();
      renderAll();
    } catch (ex) {
      $("#rg-err", node).textContent = ex.message;
    }
  };
}
async function leaveGroup(gid) {
  const g = groupById(gid);
  if (!g) return;
  if (!await confirmModal({ title: `Leave ${esc(groupName(g))}?`, body: "You won't get its messages any more unless someone adds you back.", confirm: "Leave Group" })) return;
  try {
    await api("POST", `groups/${encodeURIComponent(gid)}/leave`);
    if (CALL?.convId === gid) endCall();
    S.groups = S.groups.filter((x) => x.id !== gid);
    closeSocket();
    S.view = { kind: "friends", tab: "online" };
    renderAll();
    toast(`Left ${esc(groupName(g))}`, icon("leave"));
  } catch (ex) {
    toast(esc(ex.message), icon("x"));
  }
}
async function removeFromGroup(gid, uid) {
  const g = groupById(gid);
  if (!g) return;
  if (!await confirmModal({ title: `Remove ${esc(user(uid).name)}?`, body: `They'll be taken out of ${esc(groupName(g))}.`, confirm: "Remove" })) return;
  try {
    await api("POST", `groups/${encodeURIComponent(gid)}/remove`, { userId: uid });
    await refreshGroups();
    renderAll();
  } catch (ex) {
    toast(esc(ex.message), icon("x"));
  }
}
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
    ...S.convos.filter((c) => !q || user(c.other_user_id).name.toLowerCase().includes(q) || (c.other_username || "").toLowerCase().includes(q)).map((c) => ({ at: c.last_message_at || 0, c })),
    ...S.groups.filter((g) => !q || groupName(g).toLowerCase().includes(q)).map((g) => ({ at: g.last_message_at || g.created_at || 0, g }))
  ].sort((a, b) => b.at - a.at);
  const active = S.view.kind === "dm" ? S.view.convId : null;
  const list = items.map(({ c, g }) => {
    if (g) {
      const n2 = g.unread || 0;
      return `<div class="ch dm ${g.id === active ? "active" : ""} ${n2 ? "unread" : ""}" data-group="${esc(g.id)}">
        ${groupAvatar(g)}<span class="label">${esc(groupName(g))}<span class="sub">${g.members.length} Members</span></span>${n2 ? `<span class="count">${n2 > 99 ? "99+" : n2}</span>` : ""}</div>`;
    }
    const u = user(c.other_user_id), n = S.unread[c.other_user_id] || 0;
    return `<div class="ch dm ${c.conversation_id === active ? "active" : ""} ${n ? "unread" : ""}" data-conv="${esc(c.conversation_id)}" data-other="${esc(c.other_user_id)}">
      ${avatar(c.other_user_id)}<span class="label">${esc(u.name)}<span class="sub">${esc(c.last_message || "No messages yet")}</span></span>${n ? `<span class="count">${n > 99 ? "99+" : n}</span>` : ""}</div>`;
  }).join("");
  $("#channel-list").innerHTML = `
    <div class="nav-item ${S.view.kind === "friends" ? "active" : ""}" data-action="friends">${icon("users")}<span>Friends</span>${S.requests.length ? `<span class="count">${S.requests.length}</span>` : ""}</div>
    <div class="dm-title"><span>Direct Messages</span><button data-action="new-dm" data-tip="Create DM or group">${icon("plus")}</button></div>
    ${list || `<div class="side-empty">${q ? "No conversations match." : "No conversations yet. Add a friend, then say hi!"}</div>`}`;
}
function renderRail() {
  const groupUnread = S.groups.reduce((a, g) => a + (g.unread || 0), 0);
  const unreadTotal = Object.values(S.unread).reduce((a, b) => a + b, 0) + S.requests.length + groupUnread;
  const inServer = S.view.kind === "channel";
  $("#servers").innerHTML = `
    <div class="srv srv-home ${inServer ? "" : "active"}" data-tip="Direct Messages">
      <span class="srv-pill"></span><button class="srv-btn" data-action="home">${LOGO}</button>
      ${unreadTotal ? `<span class="srv-badge">${unreadTotal > 99 ? "99+" : unreadTotal}</span>` : ""}
    </div>
    <div class="srv-sep"></div>
    ${S.servers.map((sv) => `<div class="srv ${inServer && S.view.serverId === sv.id ? "active" : ""}" data-tip="${esc(sv.name)}">
      <span class="srv-pill"></span><button class="srv-btn ${sv.icon_url ? "has-icon" : "txt"}" data-server="${esc(sv.id)}">${sv.icon_url ? `<img src="${esc(sv.icon_url)}" alt="">` : esc(srvInitials(sv.name))}</button></div>`).join("")}
    <div class="srv srv-add" data-tip="Add a Server"><span class="srv-pill"></span><button class="srv-btn" data-action="add-server">${icon("plus")}</button></div>`;
}
function bumpConvo(convId, m) {
  const g = groupById(convId);
  if (g) {
    g.last_message = m.content;
    g.last_message_at = m.created_at;
    return renderSidebar();
  }
  const c = S.convos.find((x) => x.conversation_id === convId);
  if (!c) return;
  c.last_message = m.content;
  c.last_message_at = m.created_at;
  S.convos.sort((a, b) => (b.last_message_at || 0) - (a.last_message_at || 0));
  renderSidebar();
}
function threadInfo() {
  if (S.view.kind === "channel") {
    const c = curServer()?.channels.find((x) => x.id === S.view.convId);
    return { channel: true, name: c ? c.name : "", placeholder: `Message #${c ? c.name : ""}` };
  }
  if (S.view.group) {
    const g = groupById(S.view.group);
    return { group: g, name: groupName(g), placeholder: `Message ${groupName(g)}` };
  }
  const u = user(S.view.userId);
  return { channel: false, name: u.name, placeholder: `Message @${u.name}`, u };
}
function renderThread(loading = false) {
  const { convId, userId } = S.view, info = threadInfo(), u = info.u;
  const membersBtn = `<button class="icon-btn ${settings.showMembers !== false ? "on" : ""}" data-action="toggle-members" data-tip="Member List">${icon("users")}</button>`;
  const search = `<div class="search">${icon("search")}<input id="msg-search" placeholder="Search"></div>`;
  if (info.channel) {
    $("#chat-header").innerHTML = `
      <div class="ch-title">${icon("hash")}<span>${esc(info.name)}</span></div>
      <div class="ch-topic">${esc(curServer()?.server.name || "")}</div>
      <div class="header-actions">${membersBtn}${search}</div>`;
  } else if (info.group !== void 0) {
    const g = info.group;
    $("#chat-header").innerHTML = `
      <div class="ch-title">${g ? groupAvatar(g, "hdr-av") : ""}<span class="grp-name" data-group-rename="${esc(S.view.group)}" data-tip="Rename group">${esc(info.name)}</span></div>
      <div class="ch-status">${g ? `${g.members.length} Members` : ""}</div>
      <div class="header-actions">
        <button class="icon-btn" data-group-call="${esc(S.view.group)}" data-tip="Start a group call">${icon("phone")}</button>
        <button class="icon-btn" data-group-add="${esc(S.view.group)}" data-tip="Add friends">${icon("userPlus")}</button>
        ${membersBtn}
        <button class="icon-btn" data-group-leave="${esc(S.view.group)}" data-tip="Leave group">${icon("leave")}</button>
        ${search}
      </div>`;
  } else {
    $("#chat-header").innerHTML = `
      <div class="ch-title">${avatar(userId, { cls: "hdr-av" })}<span>${esc(u.name)}</span><span data-tagfor="${esc(userId)}">${tagHTML(userId)}</span></div>
      <div class="ch-status">${esc(STATUS_LABEL[u.status] || "Offline")}${u.username ? ` · @${esc(u.username)}` : ""}</div>
      <div class="header-actions">
        <button class="icon-btn" data-call="${esc(userId)}" data-tip="Start a call">${icon("phone")}</button>
        ${search}
      </div>`;
    wantTags([userId]);
  }
  $("#msg-search").oninput = (e) => renderMessages(e.target.value.trim().toLowerCase());
  const muted = info.channel && !canHere(PERM.SEND);
  $("#view").innerHTML = `
    <div id="messages"></div>
    <div id="typing"></div>
    <form id="composer" autocomplete="off">
      <div class="composer-box ${muted ? "locked" : ""}">
        <textarea id="input" rows="1" maxlength="2000" ${muted ? "disabled" : ""} placeholder="${muted ? "You do not have permission to send messages in this channel." : esc(info.placeholder)}"></textarea>
        <button type="button" class="cmp-btn" id="cmp-emoji" data-tip="Emoji" ${muted ? "disabled" : ""}>${icon("smile")}</button>
        <button type="submit" class="cmp-btn send" id="cmp-send" data-tip="Send" ${muted ? "disabled" : ""}>${icon("send")}</button>
      </div>
    </form>`;
  const input = $("#input");
  input.addEventListener("input", onComposerInput);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitComposer();
    }
  });
  $("#composer").addEventListener("submit", (e) => {
    e.preventDefault();
    submitComposer();
  });
  $("#cmp-emoji").onclick = (e) => {
    e.stopPropagation();
    toggleEmojiPicker();
  };
  $("#messages").addEventListener("scroll", onMessagesScroll);
  if (loading && !S.messages[convId]) $("#messages").innerHTML = '<div class="load-older">Loading messages…</div>';
  else renderMessages();
  renderTyping();
  if (!muted) input.focus();
}
function renderMessages(query = "") {
  const box = $("#messages");
  if (!box || !inThread()) return;
  const { convId, userId } = S.view, info = threadInfo();
  let list = S.messages[convId] || [];
  if (query) list = list.filter((m) => m.content.toLowerCase().includes(query));
  let html = "";
  if (query) html = list.length ? "" : `<div class="welcome"><p>No loaded messages match “${esc(query)}”.</p></div>`;
  else if (S.hasMore[convId]) html = '<div class="load-older">Scroll up for older messages</div>';
  else if (info.channel) html = `<div class="welcome"><div class="welcome-icon">${icon("hash")}</div><h2>Welcome to #${esc(info.name)}!</h2><p>This is the start of the #${esc(info.name)} channel.</p></div>`;
  else if (info.group !== void 0) html = `<div class="welcome">${info.group ? groupAvatar(info.group, "big") : ""}<h2>${esc(info.name)}</h2><p>Welcome to the beginning of the <b>${esc(info.name)}</b> group.</p></div>`;
  else html = `<div class="welcome">${avatar(userId, { cls: "big" })}<h2>${esc(info.name)}</h2><p>This is the beginning of your direct message history with <b>${esc(info.name)}</b>.</p></div>`;
  let prevDay = null;
  list.forEach((m, i) => {
    const day = new Date(ms(m.created_at)).toDateString();
    if (day !== prevDay) {
      html += `<div class="day">${dayLabel(m.created_at)}</div>`;
      prevDay = day;
    }
    html += msgHTML(m, !query && isCont(list, i));
  });
  box.innerHTML = html;
  box.scrollTop = box.scrollHeight;
  wantTags([...new Set(list.slice(-80).map((m) => m.sender_id))]);
}
function msgHTML(m, cont, preview) {
  const u = user(m.sender_id);
  const state = m.pending ? "pending" : m.failed ? "failed" : "";
  const tools = !preview && canDelete(m) ? `<div class="msg-tools"><button class="mt-btn danger" data-del="${esc(m.id)}" data-tip="Delete">${icon("trash")}</button></div>` : "";
  const color = isChannelId(m.conversation_id) ? roleColor(curServer(), m.sender_id) : "";
  return `<div class="msg ${cont ? "cont" : ""} ${state}" data-id="${esc(m.id)}">${tools}
    ${cont ? `<div class="gutter">${timeFmt.format(new Date(ms(m.created_at)))}</div>` : avatar(m.sender_id, { status: false })}
    <div class="msg-main">
      ${cont ? "" : `<div class="msg-head"><span class="msg-author" data-user="${esc(m.sender_id)}" ${color ? `style="color:${esc(color)}"` : ""}>${esc(u.name)}</span><span data-tagfor="${esc(m.sender_id)}">${tagHTML(m.sender_id)}</span><span class="msg-time">${stamp(m.created_at)}</span></div>`}
      <div class="msg-body ${isJumbo(m.content) ? "jumbo" : ""}">${fmt(m.content)}</div>
      ${m.failed ? `<span class="retry" data-retry="${esc(m.id)}">Couldn't send — click to retry</span>` : ""}
    </div></div>`;
}
function canDelete(m) {
  if (m.pending) return false;
  if (m.failed || m.sender_id === meId()) return true;
  return isChannelId(m.conversation_id) && canHere(PERM.MANAGE_MESSAGES);
}
function renderMembers() {
  const group = S.view.group ? groupById(S.view.group) : null;
  const show = (S.view.kind === "channel" || !!group) && settings.showMembers !== false;
  $("#app").classList.toggle("no-members", !show);
  const box = $("#members");
  if (group) {
    const owner = group.owner_id === meId();
    const rank = (m) => user(m.user_id).status === "offline" ? 1 : 0;
    const people = group.members.slice().sort((a, b) => rank(a) - rank(b) || user(a.user_id).name.localeCompare(user(b.user_id).name));
    box.innerHTML = `<div class="mem-group">Members — ${group.members.length}</div>` + people.map((m) => {
      const u = user(m.user_id);
      return `<div class="mem ${u.status === "offline" ? "offline" : ""}" data-user="${esc(m.user_id)}">${avatar(m.user_id)}
        <div style="min-width:0;flex:1"><div class="mem-name">${esc(u.name)}<span data-tagfor="${esc(m.user_id)}">${tagHTML(m.user_id)}</span>${m.user_id === group.owner_id ? `<span class="crown" data-tip="Group Owner">${icon("crown")}</span>` : ""}</div>${u.username ? `<div class="mem-act">@${esc(u.username)}</div>` : ""}</div>
        ${owner && m.user_id !== meId() ? `<button class="mem-x" data-group-kick="${esc(m.user_id)}" data-tip="Remove from group">${icon("x")}</button>` : ""}</div>`;
    }).join("");
    wantTags(group.members.map((m) => m.user_id));
    return;
  }
  const d = curServer();
  if (!d) {
    box.innerHTML = "";
    return;
  }
  const row = (m) => {
    const color = roleColor(d, m.user_id);
    return `<div class="mem ${m.status === "offline" ? "offline" : ""}" data-user="${esc(m.user_id)}">${avatar(m.user_id)}
    <div style="min-width:0"><div class="mem-name" ${color ? `style="color:${esc(color)}"` : ""}>${esc(user(m.user_id).name)}<span data-tagfor="${esc(m.user_id)}">${tagHTML(m.user_id)}</span>${m.is_owner ? `<span class="crown" data-tip="Server Owner">${icon("crown")}</span>` : ""}</div>${m.username ? `<div class="mem-act">@${esc(m.username)}</div>` : ""}</div></div>`;
  };
  const hoisted = (d.roles || []).filter((r) => r.hoist);
  const groups = new Map(hoisted.map((r) => [r.id, []]));
  const online = [], offline = [];
  for (const m of d.members) {
    if (m.status === "offline") {
      offline.push(m);
      continue;
    }
    const top = hoisted.find((r) => (m.roles || []).includes(r.id));
    (top ? groups.get(top.id) : online).push(m);
  }
  let html = "";
  for (const r of hoisted) {
    const list = groups.get(r.id);
    if (list.length) html += `<div class="mem-group">${esc(r.name)} — ${list.length}</div>${list.map(row).join("")}`;
  }
  if (online.length) html += `<div class="mem-group">Online — ${online.length}</div>${online.map(row).join("")}`;
  if (offline.length) html += `<div class="mem-group">Offline — ${offline.length}</div>${offline.map(row).join("")}`;
  box.innerHTML = html;
  wantTags(d.members.slice(0, 100).map((m) => m.user_id));
}
const collapsed = new Set(store.get("catCollapsed", []));
function renderServerSidebar() {
  const d = curServer(), sv = d?.server || S.servers.find((x) => x.id === S.view.serverId);
  const head = $("#sidebar-header");
  head.className = ($(".dropdown.srv-menu") ? "open" : "") + (sv?.banner_url ? " has-banner" : "");
  head.style.backgroundImage = sv?.banner_url ? `linear-gradient(to bottom, rgba(0,0,0,.45), transparent 60%), url('${sv.banner_url.replace(/'/g, "%27")}')` : "";
  head.innerHTML = `<span class="name">${esc(sv?.name || "")}</span>${sv?.tag ? `<span class="srv-tag head">${esc(sv.tag)}</span>` : ""}${icon("chevron")}`;
  if (!d) {
    $("#channel-list").innerHTML = '<div class="side-empty">Loading…</div>';
    return;
  }
  const manage = canIn(d, PERM.MANAGE_CHANNELS);
  const edit = (c) => manage ? `<button class="ch-edit" data-edit-channel="${esc(c.id)}" data-tip="Edit Channel">${icon("gear")}</button>` : "";
  const inVoice = (c) => (d.voice || []).filter((v) => v.channel_id === c.id);
  const speaking = CALL?.speaking || new Set();
  const drag = manage ? 'draggable="true"' : "";
  const stageHTML = (c) => {
    const all = inVoice(c), up = all.filter((v) => v.speaker), listening = all.length - up.length;
    return `<div class="ch voice stage-ch ${CALL?.channelId === c.id ? "connected" : ""}" ${drag} data-dnd-ch="${esc(c.id)}" data-voice="${esc(c.id)}" data-tip="${CALL?.channelId === c.id ? "Open stage" : "Join stage"}">${icon("stage")}<span class="label">${esc(c.name)}</span>${edit(c)}</div>
      ${up.map((v) => `<div class="vc-user ${speaking.has(v.user_id) ? "speaking" : ""}" data-user="${esc(v.user_id)}">${avatar(v.user_id, { status: false })}<span>${esc(user(v.user_id).name)}</span>${v.muted ? icon("micOff", "vc-muted") : ""}</div>`).join("")}
      ${listening ? `<div class="vc-listen">${icon("headphones")} ${listening} listening</div>` : ""}`;
  };
  const chanHTML = (c) => c.type === "voice" && c.stage ? stageHTML(c) : c.type === "voice" ? `<div class="ch voice ${CALL?.channelId === c.id ? "connected" : ""}" ${drag} data-dnd-ch="${esc(c.id)}" data-voice="${esc(c.id)}" data-tip="${CALL?.channelId === c.id ? "Open voice view" : "Join voice"}">${icon("speaker")}<span class="label">${esc(c.name)}</span>${edit(c)}</div>
      ${inVoice(c).map((v) => `<div class="vc-user ${speaking.has(v.user_id) ? "speaking" : ""}" data-user="${esc(v.user_id)}">${avatar(v.user_id, { status: false })}<span>${esc(user(v.user_id).name)}</span>${CALL?.channelId === c.id && CALL.cams?.has(v.user_id) ? icon("video", "vc-muted") : ""}${CALL?.channelId === c.id && CALL.live?.has(v.user_id) ? '<span class="live-tag">LIVE</span>' : ""}${v.muted ? icon("micOff", "vc-muted") : ""}</div>`).join("")}` : `<div class="ch ${c.id === S.view.convId ? "active" : ""}" ${drag} data-dnd-ch="${esc(c.id)}" data-channel="${esc(c.id)}">${icon("hash")}<span class="label">${esc(c.name)}</span>${edit(c)}</div>`;
  const cats = d.categories || [];
  const byPos = (a, b) => a.position - b.position || a.created_at - b.created_at;
  let html = "";
  if (!cats.length) {
    const text = d.channels.filter((c) => c.type !== "voice"), voice = d.channels.filter((c) => c.type === "voice");
    html += `<div class="dm-title"><span>Text Channels</span>${manage ? `<button data-action="new-channel" data-tip="Create Channel">${icon("plus")}</button>` : ""}</div>${text.map(chanHTML).join("")}`;
    if (voice.length || manage) html += `<div class="dm-title"><span>Voice Channels</span>${manage ? `<button data-action="new-voice" data-tip="Create Voice Channel">${icon("plus")}</button>` : ""}</div>${voice.map(chanHTML).join("")}`;
  } else {
    const loose = d.channels.filter((c) => !c.category_id || !cats.some((k) => k.id === c.category_id)).sort(byPos);
    html += `<div class="cat-drop" data-dnd-cat-top>${loose.map(chanHTML).join("")}</div>`;
    for (const k of cats) {
      const shut = collapsed.has(k.id);
      const inside = d.channels.filter((c) => c.category_id === k.id).sort(byPos);
      const shown = shut ? inside.filter((c) => c.id === S.view.convId || c.id === CALL?.channelId) : inside;
      html += `<div class="cat ${shut ? "shut" : ""}" data-cat="${esc(k.id)}">
        <div class="dm-title cat-title" ${drag} data-dnd-cat="${esc(k.id)}" data-cat-toggle="${esc(k.id)}"><span>${icon("down", "cat-chev")}${esc(k.name)}</span>${manage ? `<button data-new-in-cat="${esc(k.id)}" data-tip="Create Channel">${icon("plus")}</button>` : ""}</div>
        ${shown.map(chanHTML).join("")}</div>`;
    }
  }
  $("#channel-list").innerHTML = html;
}
let dnd = null;
document.addEventListener("dragstart", (e) => {
  const ch = e.target.closest?.("[data-dnd-ch]"), cat = e.target.closest?.("[data-dnd-cat]");
  if (!ch && !cat) return;
  dnd = ch ? { kind: "ch", id: ch.dataset.dndCh } : { kind: "cat", id: cat.dataset.dndCat };
  e.dataTransfer.effectAllowed = "move";
  try {
    e.dataTransfer.setData("text/plain", dnd.id);
  } catch {
  }
  (ch || cat).classList.add("dragging");
});
document.addEventListener("dragend", () => {
  dnd = null;
  $$(".dragging, .drop-before, .drop-into").forEach((n) => n.classList.remove("dragging", "drop-before", "drop-into"));
});
document.addEventListener("dragover", (e) => {
  if (!dnd) return;
  const over = e.target.closest?.("[data-dnd-ch], [data-dnd-cat], [data-dnd-cat-top]");
  if (!over) return;
  if (dnd.kind === "cat" && !over.matches("[data-dnd-cat]")) return;
  e.preventDefault();
  $$(".drop-before, .drop-into").forEach((n) => n.classList.remove("drop-before", "drop-into"));
  over.classList.add(over.matches("[data-dnd-ch]") || dnd.kind === "cat" ? "drop-before" : "drop-into");
});
document.addEventListener("drop", async (e) => {
  if (!dnd) return;
  const over = e.target.closest?.("[data-dnd-ch], [data-dnd-cat], [data-dnd-cat-top]");
  const d = curServer(), drag = dnd;
  dnd = null;
  $$(".dragging, .drop-before, .drop-into").forEach((n) => n.classList.remove("dragging", "drop-before", "drop-into"));
  if (!over || !d) return;
  e.preventDefault();
  const cats = (d.categories || []).slice().sort((a, b) => a.position - b.position);
  const order = (catId) => d.channels.filter((c) => catId ? c.category_id === catId : !c.category_id || !cats.some((k) => k.id === c.category_id)).sort((a, b) => a.position - b.position);
  let catOrder = cats.map((k) => k.id);
  const lists = new Map([[null, order(null)], ...cats.map((k) => [k.id, order(k.id)])]);
  if (drag.kind === "cat") {
    const target = over.dataset.dndCat;
    if (!target || target === drag.id) return;
    catOrder = catOrder.filter((x) => x !== drag.id);
    catOrder.splice(catOrder.indexOf(target), 0, drag.id);
  } else {
    const moving = d.channels.find((c) => c.id === drag.id);
    if (!moving) return;
    for (const l of lists.values()) {
      const i = l.indexOf(moving);
      if (i >= 0) l.splice(i, 1);
    }
    if (over.dataset.dndCh) {
      const target = d.channels.find((c) => c.id === over.dataset.dndCh);
      if (!target || target === moving) return renderSidebar();
      const key = target.category_id && cats.some((k) => k.id === target.category_id) ? target.category_id : null;
      const l = lists.get(key);
      l.splice(l.indexOf(target), 0, moving);
    } else {
      const key = over.dataset.dndCat || null;
      lists.get(key).push(moving);
      if (key) collapsed.delete(key);
    }
  }
  const channels = [];
  for (const [key, l] of [[null, lists.get(null)], ...catOrder.map((k) => [k, lists.get(k)])]) for (const c of l) channels.push({ id: c.id, category_id: key });
  channels.forEach((c, i) => {
    const ch = d.channels.find((x) => x.id === c.id);
    ch.position = i;
    ch.category_id = c.category_id;
  });
  catOrder.forEach((id, i) => {
    const k = d.categories.find((x) => x.id === id);
    if (k) k.position = i;
  });
  d.categories.sort((a, b) => a.position - b.position);
  renderSidebar();
  try {
    await api("PUT", `servers/${encodeURIComponent(d.server.id)}/layout`, { categories: catOrder, channels });
  } catch (ex) {
    toast(esc(ex.message || "Couldn't move that"), icon("x"));
  }
  refreshServer(d.server.id).then(renderSidebar).catch(() => {
  });
});
function categoryModal(serverId, catId) {
  const d = srvData(serverId), k = catId ? d?.categories.find((x) => x.id === catId) : null;
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon("x")}</button>
    <h2>${k ? "Edit category" : "Create category"}</h2><p class="lead">Categories group channels together. Drag channels into them in the channel list.</p>
    <form id="cat-form" autocomplete="off"><label class="field"><span>Category name</span><input class="input" id="cat-name" maxlength="32" value="${esc(k?.name || "")}" placeholder="New Category"></label>
    <p class="auth-error" id="cat-err"></p>
    <div class="btn-row">${k ? '<button type="button" class="btn danger" id="cat-del" style="margin-right:auto">Delete Category</button>' : ""}<button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary">${k ? "Save" : "Create Category"}</button></div></form></div>`);
  const { close } = openModal(node);
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  setTimeout(() => $("#cat-name", node).focus(), 30);
  $("#cat-form", node).onsubmit = async (e) => {
    e.preventDefault();
    try {
      if (k) await api("PUT", `servers/${encodeURIComponent(serverId)}/categories/${encodeURIComponent(k.id)}`, { name: $("#cat-name", node).value });
      else await api("POST", `servers/${encodeURIComponent(serverId)}/categories`, { name: $("#cat-name", node).value });
      close();
      await refreshServer(serverId).catch(() => {
      });
      renderSidebar();
    } catch (ex) {
      $("#cat-err", node).textContent = ex.message;
    }
  };
  const del = $("#cat-del", node);
  if (del) del.onclick = async () => {
    if (!await confirmModal({ title: `Delete ${esc(k.name)}?`, body: "Its channels stay, they just move out of the category.", confirm: "Delete Category" })) return;
    try {
      await api("POST", `servers/${encodeURIComponent(serverId)}/categories/${encodeURIComponent(k.id)}/delete`);
      close();
      await refreshServer(serverId).catch(() => {
      });
      renderSidebar();
    } catch (ex) {
      $("#cat-err", node).textContent = ex.message;
    }
  };
}
function channelModal(serverId, channelId, type = "text", catId) {
  const d = S.srv[serverId], c = channelId ? d?.channels.find((x) => x.id === channelId) : null;
  if (c) type = c.type === "voice" ? "voice" : "text";
  const isStage = () => c ? !!c.stage : type === "stage";
  const cats = d?.categories || [];
  let category = c ? c.category_id || "" : catId || (cats.length ? (cats.find((k) => /voice|stage/i.test(k.name) === (type !== "text")) || cats[0]).id : "");
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon("x")}</button>
    <h2>${c ? "Edit channel" : "Create channel"}</h2><p class="lead">${c ? esc((type === "voice" ? "" : "#") + c.name) : `in ${esc(d?.server.name || "")}`}</p>
    ${c ? "" : `<div class="seg srv-seg"><button type="button" data-t="text">${icon("hash")} Text</button><button type="button" data-t="voice">${icon("speaker")} Voice</button><button type="button" data-t="stage">${icon("stage")} Stage</button></div><p class="set-note ch-type-note" id="ch-type-note"></p>`}
    <form id="ch-form" autocomplete="off">
      <label class="field"><span>Channel name</span><div class="hash-input"><span id="ch-ico"></span><input class="input" id="ch-name" maxlength="32" value="${esc(c ? c.name : "")}"></div></label>
      ${cats.length ? `<label class="field"><span>Category</span><select class="input" id="ch-cat"><option value="">No category</option>${cats.map((k) => `<option value="${esc(k.id)}" ${k.id === category ? "selected" : ""}>${esc(k.name)}</option>`).join("")}</select></label>` : ""}
      ${c ? channelSettingsHTML(d, c, type) : ""}
      <p class="auth-error" id="ch-err"></p>
      <div class="btn-row">${c ? '<button type="button" class="btn danger" id="ch-del" style="margin-right:auto">Delete Channel</button>' : ""}<button type="button" class="btn ghost" data-close>Cancel</button><button class="btn primary" id="ch-go"></button></div>
    </form></div>`);
  const { close } = openModal(node);
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  wireChannelSettings(node);
  const inp = $("#ch-name", node);
  const setType = (t) => {
    type = t;
    $$(".srv-seg button", node).forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    $("#ch-ico", node).innerHTML = icon(isStage() ? "stage" : t === "voice" ? "speaker" : "hash");
    inp.placeholder = t === "stage" ? "Town Hall" : t === "voice" ? "Hangout" : "new-channel";
    $("#ch-go", node).textContent = c ? "Save" : t === "stage" ? "Create Stage" : t === "voice" ? "Create Voice Channel" : "Create Channel";
    const note = $("#ch-type-note", node);
    if (note) note.textContent = t === "stage" ? "Speakers talk to a listening audience. Listeners raise their hand to ask to speak, and moderators (people who can manage channels) bring them up." : t === "voice" ? "Hang out together with voice, video and screen share." : "Send messages, images, GIFs, polls and more.";
    const sel = $("#ch-cat", node);
    if (!c && sel && !sel.dataset.touched) {
      const want = cats.find((k) => /voice|stage/i.test(k.name) === (t !== "text"));
      if (want) sel.value = want.id;
      sel.onchange = () => sel.dataset.touched = "1";
    }
    if (t === "text") inp.value = inp.value.toLowerCase().replace(/\s/g, "-");
    setTimeout(() => inp.focus(), 30);
  };
  const seg = $(".srv-seg", node);
  if (seg) seg.onclick = (e) => {
    const b = e.target.closest("[data-t]");
    if (b) setType(b.dataset.t);
  };
  inp.oninput = () => {
    if (type !== "text") return;
    const pos = inp.selectionStart;
    inp.value = inp.value.toLowerCase().replace(/\s/g, "-");
    inp.setSelectionRange(pos, pos);
  };
  setType(type);
  $("#ch-form", node).onsubmit = async (e) => {
    e.preventDefault();
    const category_id = $("#ch-cat", node)?.value || null;
    try {
      const r = c ? await api("PUT", `channels/${encodeURIComponent(c.id)}`, { name: inp.value, category_id, ...channelSettingsValue(node, type) }) : await api("POST", `servers/${encodeURIComponent(serverId)}/channels`, { name: inp.value, type, category_id });
      close();
      await refreshServer(serverId).catch(() => {
      });
      if (c || type !== "text") {
        renderSidebar();
        if (c && S.view.convId === c.id) renderThread();
        if (CALL?.channelId === c?.id && c) {
          CALL.title = r.name;
          renderVoicePanel();
        }
      } else openChannel(serverId, r.id);
    } catch (ex) {
      $("#ch-err", node).textContent = ex.status === 0 ? "Couldn't reach EverGlow." : ex.message;
    }
  };
  const del = $("#ch-del", node);
  if (del) del.onclick = async () => {
    const label = (type === "voice" ? "" : "#") + c.name;
    if (!await confirmModal({ title: `Delete ${esc(label)}?`, body: type === "voice" ? `Anyone in this ${c.stage ? "stage" : "voice channel"} will be disconnected.` : "All messages in this channel will be deleted for everyone. This cannot be undone.", confirm: "Delete Channel" })) return;
    try {
      await api("POST", `channels/${encodeURIComponent(c.id)}/delete`);
      close();
      delete S.messages[c.id];
      if (CALL?.channelId === c.id) endCall();
      await refreshServer(serverId).catch(() => {
      });
      if (S.view.convId === c.id) openServer(serverId);
      else renderSidebar();
    } catch (ex) {
      $("#ch-err", node).textContent = ex.message;
    }
  };
}
const SLOWMODES = [[0, "Off", ""], [5, "5s", "5 seconds"], [10, "10s", "10 seconds"], [15, "15s", "15 seconds"], [30, "30s", "30 seconds"], [60, "1m", "minute"], [120, "2m", "2 minutes"], [300, "5m", "5 minutes"], [600, "10m", "10 minutes"], [900, "15m", "15 minutes"], [1800, "30m", "30 minutes"], [3600, "1h", "hour"], [7200, "2h", "2 hours"], [21600, "6h", "6 hours"]];
const slowIndex = (v) => {
  let best = 0;
  SLOWMODES.forEach(([s], i) => {
    if (s <= (v || 0)) best = i;
  });
  return best;
};
function channelSettingsHTML(d, c, type) {
  const perm = type === "voice" ? PERM.CONNECT : PERM.SEND;
  const ovs = c.overrides || [];
  const stateOf = (id) => {
    const o = ovs.find((x) => x.target_id === id);
    return !o ? "" : o.deny & perm ? "deny" : o.allow & perm ? "allow" : "";
  };
  const row = (id, label, color) => `<div class="cp-row" data-cp="${esc(id)}" data-state="${stateOf(id)}"><span class="cp-name" ${color ? `style="color:${esc(color)}"` : ""}>${label}</span>
    <div class="cp-seg"><button type="button" data-v="deny" data-tip="Not allowed">${icon("x")}</button><button type="button" data-v="" data-tip="Use the role's setting">/</button><button type="button" data-v="allow" data-tip="Allowed">${icon("check")}</button></div></div>`;
  return `<div class="ch-set">
    ${type === "voice" ? `${c.stage ? `<label class="field"><span>Stage topic</span><input class="input" id="ch-topic" maxlength="120" placeholder="What's this stage about?" value="${esc(c.topic || "")}"></label>` : ""}<label class="field"><span>User limit</span><div class="cl-row"><input type="range" min="0" max="99" value="${c.user_limit || 0}" id="ch-limit"><b id="ch-limit-l">${c.user_limit ? c.user_limit + " people" : "No limit"}</b></div></label>` : `<label class="field"><span>Topic</span><input class="input" id="ch-topic" maxlength="300" placeholder="Let everyone know what this channel is for" value="${esc(c.topic || "")}"></label>
         <div class="field"><span>Slowmode (message cooldown)</span>
           <input type="range" class="slow-range" min="0" max="${SLOWMODES.length - 1}" step="1" value="${slowIndex(c.slowmode)}" id="ch-slow-r">
           <div class="slow-ticks">${SLOWMODES.map(([, l], i) => `<span data-i="${i}">${l}</span>`).join("")}</div>
           <input type="hidden" id="ch-slow" value="${SLOWMODES[slowIndex(c.slowmode)][0]}">
           <div class="set-note" id="ch-slow-l"></div></div>`}
    <div class="field"><span>${type === "voice" ? "Who can join" : "Who can send messages"}</span>
      <div class="cp-list">${row("everyone", "@everyone")}${(d.roles || []).map((r) => row(r.id, esc(r.name), r.color)).join("")}</div>
      <div class="set-note">✕ takes it away in this channel, ✓ allows it, / follows the server's role settings. Owners and Administrators can always ${type === "voice" ? "join" : "send"}.</div></div></div>`;
}
function wireChannelSettings(node) {
  $$(".cp-row", node).forEach((r) => {
    const paint = () => $$(".cp-seg button", r).forEach((b) => b.classList.toggle("on", b.dataset.v === r.dataset.state));
    paint();
    $(".cp-seg", r).onclick = (e) => {
      const b = e.target.closest("[data-v]");
      if (b) {
        r.dataset.state = b.dataset.v;
        paint();
      }
    };
  });
  const sr = $("#ch-slow-r", node);
  if (sr) {
    const show = () => {
      const [v, , long] = SLOWMODES[+sr.value];
      $("#ch-slow", node).value = v;
      sr.style.setProperty("--pct", sr.value / (SLOWMODES.length - 1) * 100 + "%");
      $$(".slow-ticks span", node).forEach((t) => t.classList.toggle("on", +t.dataset.i === +sr.value));
      $("#ch-slow-l", node).textContent = v ? `Members can send one message every ${long}. People who can manage messages skip the cooldown.` : "No cooldown. Spam protection still stops anyone sending lots of messages very fast.";
    };
    sr.oninput = show;
    show();
    $(".slow-ticks", node).onclick = (e) => {
      const t = e.target.closest("[data-i]");
      if (t) {
        sr.value = t.dataset.i;
        show();
      }
    };
  }
  const lim = $("#ch-limit", node);
  if (lim) {
    const show = () => {
      $("#ch-limit-l", node).textContent = +lim.value ? lim.value + (+lim.value === 1 ? " person" : " people") : "No limit";
      lim.style.setProperty("--pct", lim.value / 99 * 100 + "%");
    };
    lim.oninput = show;
    show();
  }
}
function channelSettingsValue(node, type) {
  if (!$(".ch-set", node)) return {};
  const perm = type === "voice" ? PERM.CONNECT : PERM.SEND;
  const overrides = $$(".cp-row", node).filter((r) => r.dataset.state).map((r) => ({ target_id: r.dataset.cp, allow: r.dataset.state === "allow" ? perm : 0, deny: r.dataset.state === "deny" ? perm : 0 }));
  return type === "voice" ? { user_limit: +$("#ch-limit", node).value, overrides, ...$("#ch-topic", node) && { topic: $("#ch-topic", node).value } } : { topic: $("#ch-topic", node).value, slowmode: +$("#ch-slow", node).value, overrides };
}
function toggleServerMenu() {
  if ($(".dropdown.srv-menu")) return closePopovers();
  closePopovers();
  const d = curServer(), sv = d?.server;
  if (!sv) return;
  const owner = sv.owner_id === meId();
  const wearing = S.tags[meId()]?.serverId === sv.id;
  const menu = el(`<div class="dropdown srv-menu">
    ${canIn(d, PERM.INVITE) ? `<div class="dd-item" data-dd="invite">Invite People ${icon("userPlus")}</div>` : ""}
    ${managesAny(d) ? `<div class="dd-item" data-dd="settings">Server Settings ${icon("gear")}</div>` : ""}
    ${canIn(d, PERM.MANAGE_CHANNELS) ? `<div class="dd-item" data-dd="channel">Create Channel ${icon("plus")}</div><div class="dd-item" data-dd="category">Create Category ${icon("folder")}</div>` : ""}
    ${sv.tag ? `<div class="dd-item" data-dd="tag">${wearing ? "Remove Server Tag" : `Wear Tag <span class="srv-tag">${esc(sv.tag)}</span>`} ${icon("tag")}</div>` : ""}
    ${owner ? "" : `<div class="dd-item danger" data-dd="leave">Leave Server ${icon("leave")}</div>`}</div>`);
  $("#sidebar").appendChild(menu);
  $("#sidebar-header").classList.add("open");
  menu.onclick = async (e) => {
    const it = e.target.closest("[data-dd]");
    if (!it) return;
    e.stopPropagation();
    closePopovers();
    const id = sv.id;
    if (it.dataset.dd === "invite") inviteModal(id);
    if (it.dataset.dd === "settings") serverSettingsModal(id);
    if (it.dataset.dd === "channel") channelModal(id);
    if (it.dataset.dd === "category") categoryModal(id);
    if (it.dataset.dd === "tag") {
      try {
        await api("POST", "me/tag", { serverId: wearing ? null : id });
        refreshTag(meId());
        toast(wearing ? "Server tag removed" : `You're now wearing <b>${esc(sv.tag)}</b> next to your name`, icon("tag"));
      } catch (ex) {
        toast(esc(ex.message), icon("x"));
      }
    }
    if (it.dataset.dd === "leave") {
      if (!await confirmModal({ title: `Leave ${esc(sv.name)}?`, body: "You won't be able to rejoin unless you get a new invite code.", confirm: "Leave Server" })) return;
      try {
        await api("POST", `servers/${encodeURIComponent(id)}/leave`);
        S.servers = S.servers.filter((x) => x.id !== id);
        delete S.srv[id];
        leaveServerView(`Left ${sv.name}`);
      } catch (ex) {
        toast(esc(ex.message), icon("x"));
      }
    }
  };
}
function inviteModal(serverId) {
  const sv = S.srv[serverId]?.server || S.servers.find((x) => x.id === serverId);
  if (!sv) return;
  if (!sv.invite_code) return toast("You don't have permission to invite people here", icon("x"));
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon("x")}</button>
    <h2>Invite friends to ${esc(sv.name)}</h2><p class="lead">Send them this code. They join with <b>Add a Server → Join</b>.</p>
    <div class="invite-box"><code id="inv-code">${esc(sv.invite_code)}</code><button class="btn primary" id="inv-copy">${icon("copy")} Copy</button></div>
    ${canIn(srvData(serverId), PERM.MANAGE_SERVER) ? '<p class="invite-note">Anyone with the code can join. <a href="#" id="inv-reset">Make a new code</a> to stop the old one working.</p>' : ""}</div>`);
  const { close } = openModal(node);
  $("[data-close]", node).onclick = close;
  $("#inv-copy", node).onclick = () => {
    EG.copy($("#inv-code", node).textContent);
    $("#inv-copy", node).innerHTML = `${icon("check")} Copied`;
    Sound.pop();
  };
  const reset = $("#inv-reset", node);
  if (reset) reset.onclick = async (e) => {
    e.preventDefault();
    try {
      const r = await api("POST", `servers/${encodeURIComponent(serverId)}/invite/reset`);
      sv.invite_code = r.invite_code;
      $("#inv-code", node).textContent = r.invite_code;
      $("#inv-copy", node).innerHTML = `${icon("copy")} Copy`;
      toast("New invite code made — the old one no longer works", icon("link"));
    } catch (ex) {
      toast(esc(ex.message), icon("x"));
    }
  };
}
async function uploadServerImage(serverId, kind, file) {
  if (!file) return null;
  if (file.size > 10 * 1024 * 1024) throw new Error("That image is over 10 MB");
  const r = await EG.upload(kind === "banner" ? "server-banner" : "server-icon", new Uint8Array(await file.arrayBuffer()), file.type || "image/png", serverId);
  if (!r.ok) throw new Error(r.status === 0 ? "Couldn't reach EverGlow." : r.error || "Upload failed");
  return r.data.url;
}
function serverSettingsModal(serverId, tab) {
  closePopovers();
  let d = srvData(serverId);
  if (!d) return;
  const tabsFor = () => [
    canIn(d, PERM.MANAGE_SERVER) && ["overview", "Overview"],
    canIn(d, PERM.MANAGE_ROLES) && ["roles", "Roles"],
    (canIn(d, PERM.MANAGE_ROLES) || canIn(d, PERM.KICK) || canIn(d, PERM.BAN)) && ["members", "Members"],
    canIn(d, PERM.BAN) && ["bans", "Bans"]
  ].filter(Boolean);
  const tabs = tabsFor();
  if (!tabs.length && d.server.owner_id !== meId()) return toast("You don't have permission to change this server", icon("x"));
  const ov = el(`<div class="overlay settings-ov"><div class="settings">
    <div class="set-nav"><div>
      <h5>${esc(d.server.name)}</h5>
      ${tabs.map(([k, l]) => `<button class="set-tab" data-tab="${k}">${l}</button>`).join("")}
      ${d.server.owner_id === meId() ? '<div class="set-sep"></div><button class="set-tab" data-tab="delete" style="color:#f87171">Delete Server</button>' : ""}
    </div></div>
    <div class="set-content"></div>
    <div class="set-close"><div class="esc" data-close><span>${icon("x")}</span>ESC</div></div>
  </div></div>`);
  $("#modal-root").appendChild(ov);
  const content = $(".set-content", ov);
  const close = () => {
    ov.classList.add("closing");
    document.removeEventListener("keydown", key);
    setTimeout(() => {
      ov.remove();
      renderAll();
    }, 200);
  };
  const key = (e) => {
    if (e.key === "Escape" && !$(".overlay:not(.settings-ov)")) close();
  };
  document.addEventListener("keydown", key);
  $("[data-close]", ov).onclick = close;
  const reload = async () => {
    d = await refreshServer(serverId);
  };
  const err = (msg) => toast(esc(msg), icon("x"));
  let roleSel = null;
  const panes = {
    overview() {
      const sv = d.server;
      content.innerHTML = `<div class="set-pane"><h2>Server Overview</h2>
        <div class="so-banner" id="so-banner" style="${sv.banner_url ? `background-image:url('${esc(sv.banner_url)}')` : ""}">
          ${sv.banner_url ? "" : `<div class="so-empty">${icon("image")}<span>Upload a banner</span><small>PNG, JPEG, WebP or GIF · shown at the top of your channel list</small></div>`}
          <div class="so-banner-btns"><button class="btn" id="so-banner-up">${sv.banner_url ? "Change Banner" : "Upload Banner"}</button>${sv.banner_url ? '<button class="btn ghost" id="so-banner-rm">Remove</button>' : ""}</div>
        </div>
        <div class="so-row">
          <div class="so-icon-wrap"><button class="srv-icon-pick so-icon" id="so-icon" data-tip="Change icon">${sv.icon_url ? `<img src="${esc(sv.icon_url)}" alt="">` : esc(srvInitials(sv.name))}</button>
            <small>Icons can be GIFs too.</small>${sv.icon_url ? '<a href="#" id="so-icon-rm">Remove</a>' : ""}</div>
          <div style="flex:1;min-width:0">
            <label class="field"><span>Server name</span><input class="input" id="so-name" maxlength="64" value="${esc(sv.name)}"></label>
            <label class="field"><span>Server tag</span><div class="so-tag-row"><input class="input" id="so-tag" maxlength="4" value="${esc(sv.tag || "")}" placeholder="GLOW"><span class="srv-tag big" id="so-tag-prev">${esc(sv.tag || "TAG")}</span></div>
              <small class="set-note">Up to 4 letters or numbers. Members can choose to wear it next to their name everywhere (server menu → Wear Tag).</small></label>
          </div>
        </div>
        <div class="btn-row" style="justify-content:flex-start"><button class="btn primary" id="so-save">Save Changes</button><span id="so-status" class="so-status"></span></div>
        <input type="file" id="so-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden></div>`;
      const file = $("#so-file", content);
      let target = "icon";
      const pick = (t) => {
        target = t;
        file.click();
      };
      $("#so-icon", content).onclick = () => pick("icon");
      $("#so-banner-up", content).onclick = () => pick("banner");
      const status = (t) => $("#so-status", content).textContent = t;
      file.onchange = async () => {
        const f = file.files[0];
        file.value = "";
        if (!f) return;
        status("Uploading…");
        try {
          const url = await uploadServerImage(serverId, target, f);
          await reload();
          status("");
          panes.overview();
          renderRail();
          renderSidebar();
          toast(target === "banner" ? "Banner updated" : "Icon updated", icon("check"));
          void url;
        } catch (ex) {
          status("");
          err(ex.message);
        }
      };
      const rm = (what) => async (e) => {
        e.preventDefault();
        try {
          await api("POST", `servers/${encodeURIComponent(serverId)}/${what}/remove`);
          await reload();
          panes.overview();
          renderRail();
          renderSidebar();
        } catch (ex) {
          err(ex.message);
        }
      };
      if ($("#so-banner-rm", content)) $("#so-banner-rm", content).onclick = rm("banner");
      if ($("#so-icon-rm", content)) $("#so-icon-rm", content).onclick = rm("icon");
      $("#so-tag", content).oninput = (e) => {
        e.target.value = e.target.value.replace(/[^A-Za-z0-9]/g, "").slice(0, 4);
        $("#so-tag-prev", content).textContent = e.target.value || "TAG";
      };
      $("#so-save", content).onclick = async () => {
        try {
          await api("PUT", `servers/${encodeURIComponent(serverId)}`, { name: $("#so-name", content).value, tag: $("#so-tag", content).value });
          await reload();
          panes.overview();
          renderRail();
          renderSidebar();
          for (const id of Object.keys(S.tags)) if (S.tags[id].serverId === serverId) refreshTag(id);
          toast("Server saved", icon("check"));
        } catch (ex) {
          err(ex.message);
        }
      };
    },
    roles() {
      const roles = d.roles || [];
      const meOwner = d.server.owner_id === meId();
      const editable = (r) => meOwner || r.position < (d.my_top ?? -1e9);
      const reorder = meOwner || canIn(d, PERM.ADMIN);
      const sel = roleSel === "@everyone" ? null : roles.find((r) => r.id === roleSel);
      if (roleSel !== "@everyone" && !sel) roleSel = roles[0]?.id || "@everyone";
      const cur = roleSel === "@everyone" ? null : roles.find((r) => r.id === roleSel);
      const perms = cur ? cur.perms : d.server.everyone_perms ?? 896;
      const canEdit = cur ? editable(cur) : canIn(d, PERM.MANAGE_ROLES);
      const mine = d.my_perms ?? 0;
      content.innerHTML = `<div class="set-pane"><h2>Roles</h2>
        <p class="set-note" style="margin-top:-8px">Roles higher in the list beat lower ones. People can only change roles below their own highest role. ${reorder ? "Use the arrows to move roles up or down." : ""}</p>
        <div class="roles-wrap">
          <div class="roles-list">
            <button class="btn primary roles-new" id="role-new">${icon("plus")} Create Role</button>
            ${roles.map((r, i) => `<div class="role-item ${r.id === roleSel ? "on" : ""}" data-role="${esc(r.id)}"><i class="role-dot" style="background:${esc(r.color || "#99aab5")}"></i><span>${esc(r.name)}</span>
              ${reorder ? `<span class="role-move"><button data-role-up="${i}" ${i === 0 ? "disabled" : ""}>${icon("up")}</button><button data-role-down="${i}" ${i === roles.length - 1 ? "disabled" : ""}>${icon("down")}</button></span>` : ""}</div>`).join("")}
            <div class="role-item ${roleSel === "@everyone" ? "on" : ""}" data-role="@everyone"><i class="role-dot"></i><span>@everyone</span></div>
          </div>
          <div class="role-edit">
            ${cur ? `<label class="field"><span>Role name</span><input class="input" id="re-name" maxlength="32" value="${esc(cur.name)}" ${canEdit ? "" : "disabled"}></label>
              <label class="field"><span>Role color</span><div class="re-colors">${["", "#e91e63", "#9b59b6", "#3498db", "#1abc9c", "#2ecc71", "#f1c40f", "#e67e22", "#e74c3c", "#95a5a6"].map((c) => `<button type="button" class="re-color ${(cur.color || "") === c ? "on" : ""}" data-color="${c}" style="background:${c || "var(--bg-4)"}" ${canEdit ? "" : "disabled"}>${c ? "" : icon("x")}</button>`).join("")}<input type="color" id="re-custom" value="${esc(cur.color || "#ffffff")}" ${canEdit ? "" : "disabled"} data-tip="Pick any color"></div></label>
              <div class="row"><div class="row-text"><b>Display role members separately</b><small>Show people with this role in their own section of the member list</small></div><button class="switch ${cur.hoist ? "on" : ""}" id="re-hoist" ${canEdit ? "" : "disabled"}></button></div>` : '<p class="set-note" style="margin-top:0">@everyone is every member of the server. These are the permissions everyone gets, on top of any roles they have.</p>'}
            <h3 class="set-h">Permissions</h3>
            ${PERM_INFO.map(([k, label, help]) => {
        const bit = PERM[k], on = (perms & bit) === bit, locked = !canEdit || !meOwner && (mine & bit) !== bit;
        return `<div class="row"><div class="row-text"><b>${label}</b><small>${help}</small></div><button class="switch ${on ? "on" : ""}" data-perm="${bit}" ${locked ? "disabled" : ""}></button></div>`;
      }).join("")}
            ${cur && canEdit ? '<div class="btn-row" style="justify-content:flex-start;margin-top:18px"><button class="btn danger" id="re-del">Delete Role</button></div>' : ""}
            ${canEdit ? "" : `<p class="set-note">This role is at or above your highest role, so you can't change it.</p>`}
          </div>
        </div></div>`;
      const save = async (patch) => {
        try {
          if (cur) await api("PUT", `servers/${encodeURIComponent(serverId)}/roles/${encodeURIComponent(cur.id)}`, patch);
          else await api("PUT", `servers/${encodeURIComponent(serverId)}`, { everyone_perms: patch.perms });
          await reload();
          panes.roles();
          renderMembers();
          if (inThread()) renderMessages();
        } catch (ex) {
          err(ex.message);
          panes.roles();
        }
      };
      $(".roles-list", content).onclick = async (e) => {
        const up = e.target.closest("[data-role-up]"), down = e.target.closest("[data-role-down]");
        if (up || down) {
          e.stopPropagation();
          const i = +(up || down).dataset[up ? "roleUp" : "roleDown"], ids = roles.map((r) => r.id), j = up ? i - 1 : i + 1;
          [ids[i], ids[j]] = [ids[j], ids[i]];
          try {
            await api("PUT", `servers/${encodeURIComponent(serverId)}/roles`, { order: ids });
            await reload();
            panes.roles();
            renderMembers();
          } catch (ex) {
            err(ex.message);
          }
          return;
        }
        const it = e.target.closest("[data-role]");
        if (it) {
          roleSel = it.dataset.role;
          panes.roles();
        }
      };
      $("#role-new", content).onclick = async () => {
        try {
          const r = await api("POST", `servers/${encodeURIComponent(serverId)}/roles`, { name: "new role", perms: 0 });
          roleSel = r.id;
          await reload();
          panes.roles();
          setTimeout(() => $("#re-name", content)?.select(), 30);
        } catch (ex) {
          err(ex.message);
        }
      };
      $$("[data-perm]", content).forEach((b) => b.onclick = () => {
        if (b.disabled) return;
        save({ perms: perms ^ +b.dataset.perm });
      });
      if (!cur) return;
      const nm = $("#re-name", content);
      nm.onchange = () => save({ name: nm.value });
      $$("[data-color]", content).forEach((b) => b.onclick = () => save({ color: b.dataset.color || null }));
      $("#re-custom", content).onchange = (e) => save({ color: e.target.value });
      $("#re-hoist", content).onclick = () => save({ hoist: !cur.hoist });
      const del = $("#re-del", content);
      if (del) del.onclick = async () => {
        if (!await confirmModal({ title: `Delete ${esc(cur.name)}?`, body: "Everyone with this role loses it.", confirm: "Delete Role" })) return;
        try {
          await api("POST", `servers/${encodeURIComponent(serverId)}/roles/${encodeURIComponent(cur.id)}/delete`);
          roleSel = null;
          await reload();
          panes.roles();
          renderMembers();
        } catch (ex) {
          err(ex.message);
        }
      };
    },
    members() {
      const q = (content.dataset.q || "").toLowerCase();
      const list = d.members.filter((m) => !q || `${user(m.user_id).name} ${m.username || ""}`.toLowerCase().includes(q));
      content.innerHTML = `<div class="set-pane"><h2>Members</h2>
        <div class="search" style="width:100%;margin-bottom:12px">${icon("search")}<input id="sm-q" placeholder="Search members" value="${esc(content.dataset.q || "")}"></div>
        <div class="sm-list">${list.map((m) => {
        const rs = rolesOf(d, m.user_id), can = m.user_id !== meId() && outranks(d, m.user_id);
        return `<div class="sm-row" data-uid="${esc(m.user_id)}">${avatar(m.user_id)}
            <div class="sm-who"><b style="${roleColor(d, m.user_id) ? `color:${esc(roleColor(d, m.user_id))}` : ""}">${esc(user(m.user_id).name)}</b>${m.is_owner ? `<span class="crown">${icon("crown")}</span>` : ""}<small>@${esc(m.username || "")}</small>
              <div class="sm-roles">${rs.map((r) => `<span class="role-chip"><i class="role-dot" style="background:${esc(r.color || "#99aab5")}"></i>${esc(r.name)}</span>`).join("")}
              ${canIn(d, PERM.MANAGE_ROLES) && (can || m.user_id === meId()) ? `<button class="role-chip add" data-sm-roles="${esc(m.user_id)}" data-tip="Manage roles">${icon("plus")}</button>` : ""}</div></div>
            <div class="sm-acts">${can && canIn(d, PERM.KICK) ? `<button class="btn" data-sm-kick="${esc(m.user_id)}">Kick</button>` : ""}${can && canIn(d, PERM.BAN) ? `<button class="btn danger" data-sm-ban="${esc(m.user_id)}">Ban</button>` : ""}</div></div>`;
      }).join("")}</div></div>`;
      const qi = $("#sm-q", content);
      qi.oninput = () => {
        content.dataset.q = qi.value;
        const pos = qi.selectionStart;
        panes.members();
        const n = $("#sm-q", content);
        n.focus();
        n.setSelectionRange(pos, pos);
      };
      content.querySelector(".sm-list").onclick = async (e) => {
        const rb = e.target.closest("[data-sm-roles]"), kb = e.target.closest("[data-sm-kick]"), bb = e.target.closest("[data-sm-ban]");
        if (rb) return memberRolesMenu(serverId, rb.dataset.smRoles, rb, async () => {
          await reload();
          panes.members();
        });
        if (kb) {
          if (await kickMember(serverId, kb.dataset.smKick)) {
            await reload();
            panes.members();
          }
          return;
        }
        if (bb) {
          if (await banMember(serverId, bb.dataset.smBan)) {
            await reload();
            panes.members();
          }
        }
      };
    },
    async bans() {
      content.innerHTML = '<div class="set-pane"><h2>Bans</h2><div class="side-empty">Loading…</div></div>';
      let list = [];
      try {
        list = await api("GET", `servers/${encodeURIComponent(serverId)}/bans`);
      } catch (ex) {
        return err(ex.message);
      }
      content.innerHTML = `<div class="set-pane"><h2>Bans</h2><p class="set-note" style="margin-top:-8px">Banned people can't rejoin, even with an invite.</p>
        ${list.length ? list.map((b) => `<div class="sm-row">${b.pfp_url ? `<div class="av" style="background-image:url('${esc(b.pfp_url)}');background-size:cover"></div>` : `<div class="av" style="background:${avBg(hash(b.user_id) % 360)}">${esc(initials(b.display_name || b.username || "?"))}</div>`}
          <div class="sm-who"><b>${esc((b.display_name || "").trim() || b.username || "Deleted user")}</b><small>@${esc(b.username || "")}${b.reason ? ` · ${esc(b.reason)}` : ""}</small></div>
          <div class="sm-acts"><button class="btn" data-unban="${esc(b.user_id)}">Revoke Ban</button></div></div>`).join("") : '<div class="fr-empty"><div>No one is banned.</div></div>'}</div>`;
      $$("[data-unban]", content).forEach((b) => b.onclick = async () => {
        try {
          await api("POST", `servers/${encodeURIComponent(serverId)}/bans/${encodeURIComponent(b.dataset.unban)}/remove`);
          panes.bans();
          toast("Ban lifted", icon("check"));
        } catch (ex) {
          err(ex.message);
        }
      });
    },
    async delete() {
      if (!await confirmModal({ title: `Delete ${esc(d.server.name)}?`, body: "The server, all its channels and every message in them will be deleted for everyone. This cannot be undone.", confirm: "Delete Server" })) return;
      try {
        await api("POST", `servers/${encodeURIComponent(serverId)}/delete`);
        close();
        S.servers = S.servers.filter((x) => x.id !== serverId);
        delete S.srv[serverId];
        leaveServerView(`Deleted ${d.server.name}`);
      } catch (ex) {
        err(ex.message);
      }
    }
  };
  const show = (t) => {
    if (t === "delete") return panes.delete();
    $$(".set-tab", ov).forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
    panes[t]();
  };
  $(".set-nav", ov).onclick = (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) show(b.dataset.tab);
  };
  show(tab && tabs.some(([k]) => k === tab) ? tab : tabs[0]?.[0] || "delete");
}
function memberRolesMenu(serverId, uid, anchor, after) {
  const rr = anchor.getBoundingClientRect();
  const card = anchor.closest(".profile-card"), cardBox = card?.getBoundingClientRect();
  if (card) $$(".dropdown").forEach((p) => p.remove());
  else closePopovers();
  const d = srvData(serverId);
  if (!d) return;
  const mine = memberOf(d, uid)?.roles || [];
  const owner = d.server.owner_id === meId();
  const roles = (d.roles || []).filter((r) => owner || r.position < (d.my_top ?? -1e9));
  if (!roles.length) return toast("There are no roles you can give. Make some in Server Settings → Roles.", icon("shield"));
  const menu = el(`<div class="dropdown roles-pop">${roles.map((r) => `<label class="dd-item rp-item"><span><i class="role-dot" style="background:${esc(r.color || "#99aab5")}"></i>${esc(r.name)}</span><input type="checkbox" data-rp="${esc(r.id)}" ${mine.includes(r.id) ? "checked" : ""}></label>`).join("")}</div>`);
  document.body.appendChild(menu);
  menu.style.position = "fixed";
  const w = menu.offsetWidth, h = menu.offsetHeight;
  let left, top;
  if (cardBox) {
    left = cardBox.right + 8 + w <= innerWidth - 8 ? cardBox.right + 8 : Math.max(8, cardBox.left - 8 - w);
    top = rr.top;
  } else {
    left = rr.left;
    top = rr.bottom + 6;
  }
  menu.style.left = Math.max(8, Math.min(left, innerWidth - w - 8)) + "px";
  menu.style.top = Math.max(8, Math.min(top, innerHeight - h - 8)) + "px";
  menu.onclick = (e) => e.stopPropagation();
  menu.onchange = async () => {
    const ids = $$("[data-rp]", menu).filter((x) => x.checked).map((x) => x.dataset.rp);
    const keep = mine.filter((id) => !roles.some((r) => r.id === id));
    try {
      await api("POST", `servers/${encodeURIComponent(serverId)}/members/${encodeURIComponent(uid)}/roles`, { roleIds: [...keep, ...ids] });
      await refreshServer(serverId);
      renderMembers();
      if (inThread()) renderMessages();
      after && after();
    } catch (ex) {
      toast(esc(ex.message), icon("x"));
    }
  };
}
async function kickMember(serverId, uid) {
  const d = srvData(serverId);
  if (!await confirmModal({ title: `Kick ${esc(user(uid).name)}?`, body: `They'll be removed from ${esc(d?.server.name || "the server")}. They can rejoin with an invite.`, confirm: "Kick" })) return false;
  try {
    await api("POST", `servers/${encodeURIComponent(serverId)}/members/${encodeURIComponent(uid)}/kick`);
    await refreshServer(serverId);
    renderMembers();
    toast(`Kicked ${esc(user(uid).name)}`, icon("boot"));
    return true;
  } catch (ex) {
    toast(esc(ex.message), icon("x"));
    return false;
  }
}
function banMember(serverId, uid) {
  return new Promise((resolve) => {
    let done = false;
    const d = srvData(serverId);
    const node = el(`<div class="modal"><h2>Ban ${esc(user(uid).name)}?</h2><p class="lead">They'll be removed from ${esc(d?.server.name || "the server")} and can't come back until the ban is lifted.</p>
      <label class="field"><span>Reason (optional, only people who can ban see it)</span><input class="input" id="ban-reason" maxlength="200"></label>
      <div class="btn-row"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="ban-go">Ban</button></div></div>`);
    const { close } = openModal(node, { onClose: () => resolve(done) });
    $("[data-close]", node).onclick = close;
    $("#ban-go", node).onclick = async () => {
      try {
        await api("POST", `servers/${encodeURIComponent(serverId)}/members/${encodeURIComponent(uid)}/ban`, { reason: $("#ban-reason", node).value });
        await refreshServer(serverId);
        renderMembers();
        toast(`Banned ${esc(user(uid).name)}`, icon("ban"));
        done = true;
        close();
      } catch (ex) {
        toast(esc(ex.message), icon("x"));
      }
    };
  });
}
function fillProfileCard(card, id, p) {
  const b = $(".pc-banner", card);
  if (p?.banner_url) {
    b.classList.add("img");
    b.style.background = `url('${String(p.banner_url).replace(/'/g, "%27")}') center/cover`;
  } else {
    b.classList.remove("img");
    b.style.background = "";
    b.style.setProperty("--banner", avBg(hash(id) % 360));
  }
  $(".pc-pron", card).textContent = p?.pronouns ? ` · ${p.pronouns}` : "";
  $(".pc-about", card).innerHTML = p?.bio ? `<div class="pc-sec"><h4>About me</h4>${esc(p.bio)}</div>` : "";
}
function showProfile(id, anchor) {
  closePopovers();
  const isMe = id === meId(), u = user(id), r = anchor.getBoundingClientRect();
  const isFriend = S.friends.some((f) => f.user_id === id);
  const pp = isMe ? S.me : S.pubProfiles[id];
  if (Date.now() - (S.badgeAt[id] || 0) > 2e4) delete S.badges[id];
  wantBadges(id);
  const d = S.view.kind === "channel" ? curServer() : null, m = d && memberOf(d, id);
  const rs = m ? rolesOf(d, id) : [];
  const canRoles = m && canIn(d, PERM.MANAGE_ROLES) && (isMe || outranks(d, id));
  const canKick = m && !isMe && canIn(d, PERM.KICK) && outranks(d, id), canBan = m && !isMe && canIn(d, PERM.BAN) && outranks(d, id);
  const card = el(`<div class="profile-card">
    <div class="pc-banner"></div>
    <div class="pc-body">${avatar(id)}
      <div class="pc-name">${esc(u.name)}<span data-tagfor="${esc(id)}">${tagHTML(id)}</span></div>
      <div class="pc-sub">@${esc(u.username || "")}<span class="pc-pron"></span> · ${esc(STATUS_LABEL[u.status] || "Online")}</div>
      <div class="badges ub" data-ub="${esc(id)}">${badgeRow(id)}</div>
      <div class="pc-about"></div>
      ${m ? `<div class="pc-sec"><h4>Roles</h4><div class="sm-roles">${rs.map((x) => `<span class="role-chip"><i class="role-dot" style="background:${esc(x.color || "#99aab5")}"></i>${esc(x.name)}</span>`).join("") || (canRoles ? "" : '<span class="pc-none">No roles</span>')}${canRoles ? `<button class="role-chip add" data-pc-roles data-tip="Manage roles">${icon("plus")}</button>` : ""}</div></div>` : ""}
      ${isMe ? '<button class="btn primary pc-msg" data-action="settings">Edit Profile</button>' : isFriend ? `<div style="display:flex;gap:8px"><button class="btn primary pc-msg" data-msg="${esc(id)}">Message</button><button class="btn pc-msg" data-call="${esc(id)}">Call</button></div>` : u.username ? `<button class="btn primary pc-msg" data-add-friend="${esc(u.username)}">Send Friend Request</button>` : ""}
      ${canKick || canBan ? `<div class="pc-mod">${canKick ? `<button class="btn" data-pc-kick>${icon("boot")} Kick</button>` : ""}${canBan ? `<button class="btn danger" data-pc-ban>${icon("ban")} Ban</button>` : ""}</div>` : ""}
      ${S.badgeAdmin ? `<div class="pc-admin"><button class="btn ghost pc-badges" data-badge-edit="${esc(id)}">${icon("gear")} Manage badges</button>${isMe ? "" : `<button class="btn ghost pc-badges" data-timeout="${esc(id)}">${icon("clock")} Time out</button>`}</div>` : ""}
    </div></div>`);
  const on = (sel, fn) => {
    const b = $(sel, card);
    if (b) b.onclick = (e) => {
      e.stopPropagation();
      fn(b);
    };
  };
  on("[data-badge-edit]", () => badgeEditor(id));
  on("[data-timeout]", () => {
    closePopovers();
    timeoutModal(id);
  });
  on("[data-pc-roles]", (b) => memberRolesMenu(d.server.id, id, b, () => {
    const box = $(".sm-roles", card), plus = $("[data-pc-roles]", card), sd = srvData(d.server.id);
    if (!box || !sd) return;
    box.innerHTML = rolesOf(sd, id).map((x) => `<span class="role-chip"><i class="role-dot" style="background:${esc(x.color || "#99aab5")}"></i>${esc(x.name)}</span>`).join("");
    if (plus) box.appendChild(plus);
  }));
  on("[data-pc-kick]", () => {
    closePopovers();
    kickMember(d.server.id, id);
  });
  on("[data-pc-ban]", () => {
    closePopovers();
    banMember(d.server.id, id);
  });
  fillProfileCard(card, id, pp);
  if (!isMe && !(pp && Date.now() - pp.at < 6e4)) {
    api("GET", `users/${encodeURIComponent(id)}/profile`).then((p) => {
      if (!p) return;
      S.pubProfiles[id] = { ...p, banner_url: p.banner_url || null, pronouns: p.pronouns || "", bio: p.bio || "", at: Date.now() };
      if (!card.isConnected) return;
      fillProfileCard(card, id, S.pubProfiles[id]);
      const cb = card.getBoundingClientRect();
      if (cb.bottom > innerHeight - 10) card.style.top = Math.max(40, innerHeight - cb.height - 10) + "px";
    }).catch(() => {
    });
  }
  document.body.appendChild(card);
  const cr = card.getBoundingClientRect();
  let left = r.right + 10, top = r.top;
  if (left + cr.width > innerWidth - 10) left = r.left - cr.width - 10;
  if (left < 10) left = 10;
  if (top + cr.height > innerHeight - 10) top = innerHeight - cr.height - 10;
  card.style.left = left + "px";
  card.style.top = Math.max(40, top) + "px";
}
function closePopovers() {
  $$(".profile-card, .dropdown, .emoji-pop").forEach((p) => p.remove());
  $("#sidebar-header")?.classList.remove("open");
}
const DURATIONS = [["60 seconds", 60], ["5 minutes", 300], ["10 minutes", 600], ["1 hour", 3600], ["1 day", 86400], ["1 week", 604800]];
function fmtLeft(msLeft) {
  let s = Math.max(0, Math.ceil(msLeft / 1e3));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  return [d && `${d}d`, (d || h) && `${h}h`, (d || h || m) && `${m}m`, `${s}s`].filter(Boolean).join(" ");
}
async function timeoutModal(uid) {
  const node = el(`<div class="modal"><button class="icon-btn x" data-close>${icon("x")}</button>
    <h2>Time out ${esc(user(uid).name)}</h2><p class="lead">They'll see a black screen saying <b>You have been timed out by a EverGlow admin.</b> with the time left, and can't use EverGlow until it ends.</p>
    <div class="to-now" id="to-now"></div>
    <div class="to-grid">${DURATIONS.map(([l, s], i) => `<button type="button" class="to-opt ${i === 1 ? "on" : ""}" data-sec="${s}">${l}</button>`).join("")}</div>
    <div class="to-custom"><span>Or</span><input class="input" id="to-num" type="number" min="1" max="999" placeholder="30"><select class="input" id="to-unit"><option value="60">minutes</option><option value="3600">hours</option><option value="86400">days</option></select></div>
    <label class="field"><span>Reason (optional, they'll see it)</span><input class="input" id="to-reason" maxlength="200"></label>
    <p class="auth-error" id="to-err"></p>
    <div class="btn-row"><button type="button" class="btn ghost" id="to-lift" hidden style="margin-right:auto">Remove Timeout</button><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn danger" id="to-go">Time Out</button></div></div>`);
  const { close } = openModal(node);
  $$("[data-close]", node).forEach((b) => b.onclick = close);
  let sec = 300;
  $(".to-grid", node).onclick = (e) => {
    const b = e.target.closest("[data-sec]");
    if (!b) return;
    sec = +b.dataset.sec;
    $("#to-num", node).value = "";
    $$(".to-opt", node).forEach((x) => x.classList.toggle("on", x === b));
  };
  $("#to-num", node).oninput = () => $$(".to-opt", node).forEach((x) => x.classList.remove("on"));
  const send = async (seconds) => {
    try {
      const r = await api("POST", "admin/timeout", { userId: uid, seconds, reason: $("#to-reason", node).value });
      close();
      toast(r.timeout ? `${esc(user(uid).name)} is timed out for ${fmtLeft(r.timeout.until - Date.now())}` : `Timeout removed for ${esc(user(uid).name)}`, icon("clock"));
    } catch (ex) {
      $("#to-err", node).textContent = ex.message;
    }
  };
  $("#to-go", node).onclick = () => {
    const n = +$("#to-num", node).value;
    send(n > 0 ? Math.round(n * +$("#to-unit", node).value) : sec);
  };
  $("#to-lift", node).onclick = () => send(0);
  try {
    const r = await api("GET", `admin/timeout?userId=${encodeURIComponent(uid)}`);
    if (r.timeout) {
      $("#to-now", node).innerHTML = `${icon("clock")} Timed out right now · ${fmtLeft(r.timeout.until - Date.now())} left${r.timeout.reason ? ` · “${esc(r.timeout.reason)}”` : ""}`;
      $("#to-lift", node).hidden = false;
      $("#to-go", node).textContent = "Change Timeout";
    }
  } catch {
  }
}
let timeoutTimer = 0;
function setTimedOut(t) {
  S.timeout = t;
  let scr = $("#timeout-screen");
  if (!t) {
    if (scr) scr.remove();
    clearInterval(timeoutTimer);
    timeoutTimer = 0;
    return;
  }
  if (!scr) {
    scr = el(`<div id="timeout-screen" class="${WEB ? "web" : ""}"><div class="to-box">${icon("clock")}<h1>You have been timed out by a EverGlow admin.</h1><div class="to-left" id="to-left"></div><div class="to-until" id="to-until"></div><div class="to-reason" id="to-reason-show"></div></div></div>`);
    document.body.appendChild(scr);
    closePopovers();
    $$(".overlay").forEach((o) => o.remove());
    if (CALL) endCall(true);
    hideIncoming();
  }
  $("#to-until").textContent = `Ends ${new Date(t.until - S.clockSkew).toLocaleString(void 0, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
  $("#to-reason-show").textContent = t.reason ? `Reason: ${t.reason}` : "";
  const paint = () => {
    const left = t.until - (Date.now() + S.clockSkew);
    if (left <= 0) {
      setTimedOut(null);
      syncTick();
      return;
    }
    $("#to-left").textContent = `Time left: ${fmtLeft(left)}`;
  };
  paint();
  clearInterval(timeoutTimer);
  timeoutTimer = setInterval(paint, 1e3);
}
const RING_MS = 45e3;
const RingStore = (() => {
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open("everglow-media", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction("files", mode);
      const q = fn(t.objectStore("files"));
      t.oncomplete = () => {
        res(q && q.result);
        db.close();
      };
      t.onerror = () => {
        rej(t.error);
        db.close();
      };
    });
  };
  let url = null;
  return {
    async get() {
      if (url) return url;
      try {
        const b = await tx("readonly", (s) => s.get("ringtone"));
        if (b) url = URL.createObjectURL(b);
      } catch {
      }
      return url;
    },
    async set(blob) {
      await tx("readwrite", (s) => s.put(blob, "ringtone"));
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
    },
    async clear() {
      try {
        await tx("readwrite", (s) => s.delete("ringtone"));
      } catch {
      }
      if (url) URL.revokeObjectURL(url);
      url = null;
    }
  };
})();
const RINGTONES = [["original", "Original"], ["uni", "Uni"], ["custom", "Custom"]];
const Ring = (() => {
  let timer = 0, ctx = null, kind = null, audio = null, token = 0;
  function beep(freqs, at, dur) {
    for (const f of freqs) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f;
      o.type = "sine";
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.06 * settings.volume, at + 0.03);
      g.gain.setValueAtTime(0.06 * settings.volume, at + dur - 0.05);
      g.gain.linearRampToValueAtTime(0, at + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(at);
      o.stop(at + dur + 0.05);
    }
  }
  const patterns = {
    incoming: () => {
      const t = ctx.currentTime + 0.02;
      beep([784, 988], t, 0.22);
      beep([988, 1319], t + 0.3, 0.3);
    },
    outgoing: () => {
      const t = ctx.currentTime + 0.02;
      beep([440, 480], t, 1.2);
    }
  };
  function synth(k) {
    try {
      ctx = ctx || new AudioContext();
      if (ctx.state === "suspended") ctx.resume();
    } catch {
      return;
    }
    patterns[k]();
    timer = setInterval(patterns[k], k === "incoming" ? 1600 : 3e3);
  }
  async function ringtoneSrc(choice) {
    if (choice === "uni") return "assets/sounds/ringtone-uni.mp3";
    if (choice === "custom") return RingStore.get();
    return null;
  }
  async function playFile(src, my) {
    const a = new Audio(src);
    a.loop = true;
    a.volume = Math.max(0, Math.min(1, settings.volume));
    audio = a;
    try {
      if (settings.speakerId && a.setSinkId) await a.setSinkId(settings.speakerId).catch(() => {
      });
    } catch {
    }
    if (my !== token) return;
    try {
      await a.play();
    } catch {
      if (my === token && audio === a) {
        audio = null;
        synth("incoming");
      }
    }
  }
  return {
    async start(k, choice) {
      if (kind === k && k !== "preview") return;
      this.stop();
      kind = k;
      const my = ++token;
      if (k === "outgoing") return synth(k);
      const src = await ringtoneSrc(choice || settings.ringtone || "original");
      if (my !== token) return;
      if (src) playFile(src, my);
      else synth("incoming");
    },
    stop() {
      token++;
      clearInterval(timer);
      timer = 0;
      kind = null;
      if (audio) {
        try {
          audio.pause();
          audio.removeAttribute("src");
          audio.load();
        } catch {
        }
        audio = null;
      }
    },
    get kind() {
      return kind;
    },
    get playingFile() {
      return !!audio;
    }
  };
})();
function ringtoneRowHTML() {
  const cur = settings.ringtone || "original";
  return `<div class="row ring-row"><div class="row-text"><b>Ringtone</b><small>Plays when someone calls you</small></div>
      <div style="display:flex;gap:10px;align-items:center"><button class="btn" id="ring-preview">▶ Preview</button>
      <div class="seg" id="ring-choice">${RINGTONES.map(([v, l]) => `<button data-ring="${v}" class="${cur === v ? "on" : ""}">${l}</button>`).join("")}</div></div></div>
    <div class="row ring-custom" id="ring-custom" ${cur === "custom" ? "" : "hidden"}><div class="row-text"><b>Custom ringtone</b><small id="ring-file-name">${settings.ringtoneName ? esc(settings.ringtoneName) : "No file chosen yet"}</small></div>
      <div style="display:flex;gap:10px;align-items:center"><button class="btn" id="ring-remove" ${settings.ringtoneName ? "" : "hidden"}>Remove</button><button class="btn" id="ring-pick">Choose .mp3</button>
      <input type="file" id="ring-file" accept=".mp3,audio/mpeg" hidden></div></div>`;
}
function wireRingtoneSettings(root) {
  const choice = $("#ring-choice", root), prev = $("#ring-preview", root);
  if (!choice) return;
  const setPrev = (on) => {
    prev.textContent = on ? "■ Stop" : "▶ Preview";
  };
  let stopTimer = 0;
  const stopPreview = () => {
    clearTimeout(stopTimer);
    if (Ring.kind === "preview") Ring.stop();
    setPrev(false);
  };
  prev.onclick = async () => {
    if (Ring.kind === "preview") return stopPreview();
    if ((settings.ringtone || "original") === "custom" && !await RingStore.get()) return toast("Choose an .mp3 for your custom ringtone first", icon("x"));
    if (CALL || shownRing) return toast("Can't preview during a call", icon("x"));
    Ring.start("preview");
    setPrev(true);
    stopTimer = setTimeout(stopPreview, 8e3);
  };
  const markChoice = (v) => {
    $$("[data-ring]", choice).forEach((x) => x.classList.toggle("on", x.dataset.ring === v));
    $("#ring-custom", root).hidden = v !== "custom";
  };
  choice.onclick = (e) => {
    const b = e.target.closest("[data-ring]");
    if (!b) return;
    stopPreview();
    if (b.dataset.ring === "custom" && !settings.ringtoneName) {
      markChoice("custom");
      return $("#ring-file", root).click();
    }
    settings.ringtone = b.dataset.ring;
    saveSettings();
    markChoice(settings.ringtone);
  };
  const file = $("#ring-file", root);
  $("#ring-pick", root).onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0];
    file.value = "";
    if (!f) return;
    if (!/\.mp3$/i.test(f.name) && f.type !== "audio/mpeg") return toast("Pick an .mp3 file", icon("x"));
    if (f.size > 15 * 1024 * 1024) return toast("That file is too big (15 MB max)", icon("x"));
    const ok = await new Promise((res) => {
      const u = URL.createObjectURL(f);
      const a = new Audio();
      a.onloadedmetadata = () => {
        URL.revokeObjectURL(u);
        res(true);
      };
      a.onerror = () => {
        URL.revokeObjectURL(u);
        res(false);
      };
      a.src = u;
    });
    if (!ok) return toast("That file couldn't be played", icon("x"));
    try {
      await RingStore.set(f);
    } catch {
      return toast("Couldn't save the ringtone", icon("x"));
    }
    stopPreview();
    settings.ringtone = "custom";
    settings.ringtoneName = f.name;
    saveSettings();
    markChoice("custom");
    $("#ring-file-name", root).textContent = f.name;
    $("#ring-remove", root).hidden = false;
    toast("Custom ringtone saved", icon("check"));
  };
  $("#ring-remove", root).onclick = async () => {
    stopPreview();
    await RingStore.clear();
    delete settings.ringtoneName;
    settings.ringtone = "original";
    saveSettings();
    markChoice("original");
    $("#ring-file-name", root).textContent = "No file chosen yet";
    $("#ring-remove", root).hidden = true;
  };
  const obs = new MutationObserver(() => {
    if (!prev.isConnected) {
      stopPreview();
      obs.disconnect();
    }
  });
  obs.observe(document.body, { childList: true, subtree: true });
}
async function dmCallId(a, b) {
  const ids = [a, b].sort().join("_");
  if (ids.length <= 64) return ids;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ids));
  return "dm_" + [...new Uint8Array(buf)].slice(0, 20).map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function startCall(userId, { answer = false } = {}) {
  if (CALL && CALL.kind === "dm" && !CALL.group && CALL.friendId === userId) return showCallView();
  if (S.timeout) return;
  if (CALL) await endCall(true);
  const friend = user(userId);
  let convId = S.convos.find((c) => c.other_user_id === userId)?.conversation_id;
  if (!convId) {
    try {
      convId = (await api("POST", "dm/start", { otherUserId: userId })).conversationId;
      refreshLists().catch(() => {
      });
    } catch {
    }
  }
  const callId = await dmCallId(meId(), userId);
  return connectCall({
    kind: "dm",
    friendId: userId,
    convId,
    title: friend.name,
    headIcon: "phone",
    ring: !answer,
    waitText: answer ? `Joining ${friend.name}…` : `Calling ${friend.name}…`,
    callIdFor: () => callId
  });
}
async function startGroupCall(gid, { answer = false } = {}) {
  if (CALL && CALL.convId === gid) return showCallView();
  if (S.timeout) return;
  if (CALL) await endCall(true);
  const g = groupById(gid);
  return connectCall({
    kind: "dm",
    group: true,
    convId: gid,
    title: groupName(g),
    headIcon: "users",
    ring: !answer,
    waitText: answer ? "Joining the group call…" : `Ringing everyone in ${groupName(g)}…`,
    callIdFor: () => gid
  });
}
async function afterCallJoin(session) {
  showCallView();
  if (!session.ring || !session.convId) return;
  try {
    const r = await api("POST", "calls/ring", { conversationId: session.convId });
    if (CALL !== session) {
      api("POST", "calls/cancel").catch(() => {
      });
      return;
    }
    session.ringing = true;
    session.rings = r.rings || [];
    if (session.remoteCount === 0) Ring.start("outgoing");
    session.ringTimer = setTimeout(() => {
      if (CALL !== session || !session.ringing) return;
      stopRinging(session, true);
      if (session.remoteCount === 0) {
        if (!session.group) {
          toast(`${esc(session.title)} didn't answer`, icon("phoneOff"));
          endCall();
        } else {
          const w = $("#call-wait");
          if (w) w.textContent = "No one picked up yet. Stay in the call or hang up.";
        }
      }
    }, RING_MS);
  } catch (ex) {
    if (ex.status !== 404) toast(esc(ex.message || "Couldn't ring them"), icon("x"));
  }
}
function stopRinging(session, cancel) {
  if (!session) return;
  clearTimeout(session.ringTimer);
  if (session.ringing && cancel) api("POST", "calls/cancel").catch(() => {
  });
  session.ringing = false;
  if (CALL === session || !CALL) Ring.stop();
}
function handleOutgoing(list) {
  const c = CALL;
  if (!c?.ringing || !c.rings?.length) return;
  const mine = c.rings.map((r) => list.find((x) => x.id === r.id)).filter(Boolean);
  if (!mine.length) return;
  if (mine.some((r) => r.status === "accepted")) {
    Ring.stop();
    return;
  }
  if (mine.length === c.rings.length && mine.every((r) => r.status === "declined")) {
    stopRinging(c, false);
    if (c.remoteCount === 0) {
      toast(c.group ? "Nobody picked up" : `${esc(c.title)} declined the call`, icon("phoneOff"));
      endCall();
    }
  }
}
let shownRing = null;
const answered = new Set();
function handleIncoming(list) {
  const r = list.find((x) => !answered.has(x.id) && !(CALL && (CALL.callId === x.call_id || CALL.convId && CALL.convId === x.conv_id)));
  if (!r) return hideIncoming(list);
  if (shownRing?.id === r.id) return;
  shownRing = r;
  if (r.caller) cacheUser(r.caller_id, { name: nameOf(r.caller), username: r.caller.username, pfp: r.caller.pfp_url });
  const who = user(r.caller_id).name;
  const g = r.group ? groupById(r.conv_id) : null;
  const where = r.group ? r.group_name || (g ? groupName(g) : "a group") : "";
  $("#incoming-call")?.remove();
  const box = el(`<div id="incoming-call" class="${WEB ? "web" : ""}"><div class="ic-av">${avatar(r.caller_id, { status: false })}</div>
    <div class="ic-text"><b>${esc(who)}</b><small>${r.group ? `is calling ${esc(where)}` : "Incoming call…"}</small></div>
    <button class="ic-btn no" data-tip="Decline">${icon("phoneOff")}</button><button class="ic-btn yes" data-tip="Accept">${icon("phone")}</button></div>`);
  document.body.appendChild(box);
  Ring.start("incoming");
  if (!document.hasFocus()) EG.notify(r.group ? `${who} · ${where}` : who, r.group ? "Group call — open EverGlow to answer" : "is calling you — open EverGlow to answer", r.conv_id);
  const answer = async (accept) => {
    answered.add(r.id);
    hideIncoming();
    try {
      const res = await api("POST", "calls/answer", { ringId: r.id, accept });
      if (!accept) return;
      if (res.status !== "accepted" && res.status !== "ringing") return toast("That call already ended", icon("phoneOff"));
      if (r.group) {
        if (!groupById(r.conv_id)) await refreshGroups().catch(() => {
        });
        startGroupCall(r.conv_id, { answer: true });
      } else startCall(r.caller_id, { answer: true });
    } catch (ex) {
      toast(esc(ex.message), icon("x"));
    }
  };
  $(".ic-btn.yes", box).onclick = () => answer(true);
  $(".ic-btn.no", box).onclick = () => answer(false);
}
function hideIncoming(list) {
  if (list && shownRing && list.some((x) => x.id === shownRing.id && !answered.has(x.id))) return;
  if (shownRing && list && !answered.has(shownRing.id)) toast(`Missed call from ${esc(user(shownRing.caller_id).name)}`, icon("phoneOff"));
  shownRing = null;
  $("#incoming-call")?.remove();
  if (!CALL?.ringing && Ring.kind === "incoming") Ring.stop();
}
async function syncTick() {
  if (!S.me) return;
  let r;
  try {
    r = await api("GET", "me/sync");
  } catch {
    return;
  }
  if (r.now) S.clockSkew = r.now - Date.now();
  if (r.live !== void 0) window.applyLive?.(r.live);
  if (r.timeout && (!S.timeout || S.timeout.until !== r.timeout.until || S.timeout.reason !== r.timeout.reason)) setTimedOut(r.timeout);
  else if (!r.timeout && S.timeout) setTimedOut(null);
  if (S.timeout) return;
  handleIncoming(r.incoming || []);
  handleOutgoing(r.outgoing || []);
}
async function tick() {
  try {
    await Promise.all([refreshLists(), refreshRequests(), refreshGroups().catch(() => {
    }), refreshServers().catch(() => {
    }), S.view.kind === "channel" && S.view.serverId ? refreshServer(S.view.serverId).catch(() => {
    }) : null]);
    renderRail();
    renderSidebar();
    renderMembers();
    if (S.view.kind === "friends") renderFriends(true);
    else if (S.view.group) {
      const h = $(".ch-status");
      const g = groupById(S.view.group);
      if (h && g) h.textContent = `${g.members.length} Members`;
    } else if (S.view.kind === "dm") {
      const h = $(".ch-status");
      const u = user(S.view.userId);
      if (h) h.textContent = `${STATUS_LABEL[u.status] || "Offline"}${u.username ? ` · @${u.username}` : ""}`;
    }
  } catch {
  }
}
function startLoops() {
  stopLoops();
  const every = (fn, msec) => S.timers.push(setInterval(fn, msec));
  const beat = () => {
    if (!document.hidden) api("POST", "presence/heartbeat").catch(() => {
    });
  };
  beat();
  every(beat, 2e4);
  every(tick, 5e3);
  every(syncTick, 3e3);
  refreshGroups().then(() => {
    renderRail();
    renderSidebar();
  }).catch(() => {
  });
  syncTick();
}
document.addEventListener("click", (e) => {
  const t = e.target;
  if (t.closest(".overlay")) return;
  const q = (sel) => t.closest(sel);
  let n;
  if (n = q("[data-group]")) return openGroup(n.dataset.group);
  if (q(".ch-title .grp-av")) return e.stopPropagation();
  if (n = q("[data-group-call]")) return startGroupCall(n.dataset.groupCall);
  if (n = q("[data-group-add]")) return addToGroupModal(n.dataset.groupAdd);
  if (n = q("[data-group-leave]")) return leaveGroup(n.dataset.groupLeave);
  if (n = q("[data-group-rename]")) return renameGroup(n.dataset.groupRename);
  if (n = q("[data-group-kick]")) {
    e.stopPropagation();
    return removeFromGroup(S.view.group, n.dataset.groupKick);
  }
  if (n = q("[data-new-in-cat]")) {
    e.stopPropagation();
    const k = curServer()?.categories.find((x) => x.id === n.dataset.newInCat);
    return channelModal(S.view.serverId, null, k && /voice/i.test(k.name) ? "voice" : "text", n.dataset.newInCat);
  }
  if (n = q("[data-cat-toggle]")) {
    const id = n.dataset.catToggle;
    if (collapsed.has(id)) collapsed.delete(id);
    else collapsed.add(id);
    store.set("catCollapsed", [...collapsed]);
    return renderSidebar();
  }
}, true);
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-group-kick]")) e.stopImmediatePropagation();
}, true);
EG.onNotifyClick((convId) => {
  const g = groupById(convId);
  if (g) openGroup(g.id);
});
function stopSession() {
  stopLoops();
  closeSocket();
  endCall(true);
  Object.assign(S, { servers: [], srv: {}, me: null, friends: [], requests: [], convos: [], groups: [], tags: {}, unread: {}, users: {}, messages: {}, hasMore: {}, view: { kind: "friends", tab: "online" }, typing: null, baselined: false, baselinedGroups: false });
  setTimedOut(null);
  shownRing = null;
  $("#incoming-call")?.remove();
  Ring.stop();
  $$(".overlay").forEach((o) => o.remove());
  closePopovers();
}
async function refreshGroupView() {
  await refreshGroups().catch(() => {
  });
  renderRail();
  renderSidebar();
  renderMembers();
  const g = S.view.group && groupById(S.view.group);
  if (g) {
    const n = $(".grp-name");
    if (n) n.textContent = groupName(g);
    const h = $(".ch-status");
    if (h) h.textContent = `${g.members.length} Members`;
  }
}
