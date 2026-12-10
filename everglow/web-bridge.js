(() => {
  const PROD = "https://everglow-api.bbruhvr1009.workers.dev/";
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const asked = new URLSearchParams(location.search).get("api") || "";
  const API_BASE = local && /^http:\/\/(127\.0\.0\.1|localhost):\d+\/$/.test(asked) ? asked : PROD;
  const WS_BASE = API_BASE.replace(/^http/, "ws");
  const API_ORIGIN = new URL(API_BASE).origin;
  const ALLOWED = /^(profile(\/(pfp|banner))?|friends(\/.*)?|dm\/.*|servers(\/.*)?|channels\/.*|presence\/heartbeat|call\/token|groups(\/.*)?|calls\/(ring|answer|cancel)|me\/(sync|tag)|admin\/timeout|security\/2fa(\/(setup|enable|disable))?|badges(\/(set|hide))?|users\/[A-Za-z0-9_-]{1,64}\/(profile|spotify|activity)|activity|blocks|attachments|reactions|messages\/edit|polls\/vote|live|admin\/(live|announce|users)|gifs\/(config|favorites)|spotify\/(me|connect|settings|disconnect))(\?.*)?$/;
  const TOKEN_KEY = "everglow.session";
  let token = localStorage.getItem(TOKEN_KEY);
  const saveToken = (t) => {
    token = t;
    localStorage.setItem(TOKEN_KEY, t);
  };
  const clearToken = () => {
    token = null;
    localStorage.removeItem(TOKEN_KEY);
  };
  const listeners = { expired: [], ws: [], notify: [] };
  let pendingTicket = null;
  async function postAuth(route, body) {
    try {
      const res = await fetch(new URL(route, API_BASE), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      return { res, data, error: typeof data.error === "string" ? data.error.slice(0, 200) : void 0 };
    } catch {
      return null;
    }
  }
  const emit = (k, v) => listeners[k].forEach((cb) => {
    try {
      cb(v);
    } catch (e) {
      console.error(e);
    }
  });
  async function callApi(method, apiPath, { json, raw, mime } = {}) {
    if (typeof apiPath !== "string" || !ALLOWED.test(apiPath)) return { ok: false, status: 0, error: "Blocked path" };
    const url = new URL(apiPath, API_BASE);
    if (url.origin !== API_ORIGIN) return { ok: false, status: 0, error: "Blocked origin" };
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let body;
    if (json !== void 0) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(json);
    }
    if (raw) {
      headers["Content-Type"] = mime || "image/jpeg";
      body = raw;
    }
    try {
      const res = await fetch(url, { method, headers, body });
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }
      if (res.status === 401 && token) emit("expired");
      return { ok: res.ok, status: res.status, data, error: res.ok ? void 0 : data && data.error || `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, status: 0, error: "offline", detail: String(err && err.message) };
    }
  }
  const sockets = new Map();
  const wsEvent = (conversationId, type, data) => emit("ws", { conversationId, type, data });
  function closeAllSockets() {
    for (const ws of sockets.values()) {
      try {
        ws.close(1e3, "closing");
      } catch {
      }
    }
    sockets.clear();
  }
  const askNotify = () => {
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {
    });
    removeEventListener("pointerdown", askNotify, true);
  };
  addEventListener("pointerdown", askNotify, true);
  window.everglow = {
    web: true,
    minimize() {
    },
    maximize() {
    },
    close() {
    },
    onMaximizeChange() {
    },
    authStatus: async () => ({ loggedIn: !!token }),
    async authSubmit(mode, email, password, extra = {}) {
      if (!["login", "signup"].includes(mode)) return { ok: false, status: 0 };
      try {
        const res = await fetch(new URL(`auth/${mode}`, API_BASE), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: String(email || ""),
            password: String(password || ""),
            ...mode === "signup" && { displayName: String(extra.displayName || ""), username: String(extra.username || "") }
          })
        });
        const data = await res.json().catch(() => ({}));
        if (data.twoFactorRequired && typeof data.ticket === "string") {
          pendingTicket = data.ticket;
          return { ok: false, status: res.status, twoFactor: true };
        }
        if (!res.ok || !data.token) return { ok: false, status: res.status, error: typeof data.error === "string" ? data.error.slice(0, 200) : void 0 };
        saveToken(data.token);
        return { ok: true, userId: data.userId, email: data.email };
      } catch {
        return { ok: false, status: 0, error: "offline" };
      }
    },
    async authTwoFactor(code) {
      if (!pendingTicket) return { ok: false, status: 401, expired: true };
      const r = await postAuth("auth/2fa", { ticket: pendingTicket, code: String(code || "").slice(0, 20) });
      if (!r) return { ok: false, status: 0, error: "offline" };
      if (r.res.ok && r.data.token) {
        pendingTicket = null;
        saveToken(r.data.token);
        return { ok: true };
      }
      if (r.data.expired) pendingTicket = null;
      return { ok: false, status: r.res.status, error: r.error, expired: !!r.data.expired };
    },
    async authForgot(email) {
      const r = await postAuth("auth/forgot", { email: String(email || "").slice(0, 254) });
      if (!r) return { ok: false, status: 0, error: "offline" };
      return { ok: r.res.ok, status: r.res.status, error: r.res.ok ? void 0 : r.res.status === 404 ? "Password reset needs the updated EverGlow server code" : r.error };
    },
    async logout() {
      closeAllSockets();
      clearToken();
      return true;
    },
    onAuthExpired: (cb) => listeners.expired.push(cb),
    request: (method = "GET", path, body) => callApi(String(method).toUpperCase(), path, body === void 0 ? {} : { json: body }),
    async upload(kind, bytes, mime, serverId) {
      if (kind === "attachment") {
        if (!bytes || bytes.byteLength > 25 * 1024 * 1024) return { ok: false, status: 413, error: "File is too large (max 25 MB)" };
        return callApi("POST", "attachments", { raw: bytes, mime });
      }
      if (!["pfp", "banner", "server-icon", "server-banner"].includes(kind)) return { ok: false, status: 0 };
      if (kind.startsWith("server-") && !/^[\w-]+$/.test(String(serverId))) return { ok: false, status: 0 };
      if (!bytes || bytes.byteLength > 8 * 1024 * 1024) return { ok: false, status: 413, error: "Image is too large (max 8 MB)" };
      return callApi("POST", kind === "server-icon" ? `servers/${serverId}/icon` : kind === "server-banner" ? `servers/${serverId}/banner` : `profile/${kind}`, { raw: bytes, mime });
    },
    async gifFetch(url, body) {
      if (typeof url !== "string" || !url.startsWith("https://api.klipy.com/api/v1/") || url.length > 2e3) return { ok: false, status: 0, error: "Blocked" };
      try {
        const res = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
        const data = await res.json().catch(() => null);
        return { ok: res.ok, status: res.status, data, error: res.ok ? void 0 : `HTTP ${res.status}` };
      } catch {
        return { ok: false, status: 0, error: "offline" };
      }
    },
    copy: (text) => {
      navigator.clipboard?.writeText(String(text).slice(0, 1e3)).catch(() => {
      });
    },
    async wsOpen(conversationId) {
      if (!token || !/^[\w-]+$/.test(conversationId)) return false;
      if (sockets.has(conversationId)) return true;
      const wsPath = conversationId.startsWith("ch_") ? `channels/${conversationId}/ws` : `dm/conversations/${conversationId}/ws`;
      let ws;
      try {
        ws = new WebSocket(`${WS_BASE}${wsPath}`, ["everglow.auth", token]);
      } catch {
        return false;
      }
      sockets.set(conversationId, ws);
      ws.onopen = () => wsEvent(conversationId, "open");
      ws.onmessage = (e) => {
        try {
          wsEvent(conversationId, "frame", JSON.parse(e.data));
        } catch {
        }
      };
      ws.onclose = () => {
        if (sockets.get(conversationId) === ws) sockets.delete(conversationId);
        wsEvent(conversationId, "close");
      };
      return true;
    },
    async wsSend(conversationId, payload) {
      const ws = sockets.get(conversationId);
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      if (!payload || !["send", "typing"].includes(payload.type)) return false;
      ws.send(JSON.stringify(payload.type === "send" ? { type: "send", content: String(payload.content ?? ""), ...typeof payload.reply_to === "string" && { reply_to: payload.reply_to }, ...Array.isArray(payload.attachments) && { attachments: payload.attachments.slice(0, 4) } } : { type: "typing" }));
      return true;
    },
    async wsClose(conversationId) {
      const ws = sockets.get(conversationId);
      sockets.delete(conversationId);
      try {
        ws?.close(1e3, "closing");
      } catch {
      }
      return true;
    },
    onWsEvent: (cb) => listeners.ws.push(cb),
    screenSources: async () => [],
    screenChoose() {
    },
    notify(title, body, conversationId) {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const n = new Notification(String(title).slice(0, 100), { body: String(body).slice(0, 240), icon: "assets/logo.webp", silent: true, tag: String(conversationId || title) });
      n.onclick = () => {
        window.focus();
        n.close();
        emit("notify", String(conversationId || ""));
      };
    },
    setCloseToTray() {
    },
    onNotifyClick: (cb) => listeners.notify.push(cb)
  };
})();
