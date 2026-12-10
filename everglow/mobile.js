(() => {
  const root = document.documentElement;
  const mq = matchMedia("(max-width: 760px)");
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (standalone) root.classList.add("pwa");
  const sync = () => {
    root.classList.toggle("mobile", mq.matches);
    if (!mq.matches) root.classList.remove("m-chat", "m-mem");
  };
  mq.addEventListener("change", sync);
  sync();
  const showChat = () => {
    if (mq.matches) {
      root.classList.add("m-chat");
      root.classList.remove("m-mem");
    }
  };
  const showList = () => root.classList.remove("m-chat", "m-mem");
  const viewKey = () => {
    try {
      return JSON.stringify(S.view);
    } catch {
      return "";
    }
  };
  document.addEventListener("click", (e) => {
    if (!mq.matches || e.target.closest("#servers, .m-back")) return;
    if (e.target.closest("#channel-list .active") && !e.target.closest("button")) {
      setTimeout(showChat, 0);
      return;
    }
    const before = viewKey();
    for (const ms of [0, 150, 600]) setTimeout(() => {
      if (viewKey() !== before) showChat();
    }, ms);
  }, true);
  try {
    EG.onNotifyClick?.(() => showChat());
  } catch {
  }
  document.addEventListener("click", (e) => {
    if (!mq.matches) return;
    const btn = e.target.closest('[data-action="toggle-members"]');
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      const open = !root.classList.contains("m-mem");
      if (open && settings.showMembers === false) {
        settings.showMembers = true;
        saveSettings();
        renderMembers();
      }
      root.classList.toggle("m-mem", open);
      return;
    }
    if (root.classList.contains("m-mem") && !e.target.closest("#members")) {
      root.classList.remove("m-mem");
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
  const backSvg = '<svg class="i" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>';
  const addBack = () => {
    const h2 = document.getElementById("chat-header");
    if (!h2 || h2.firstElementChild?.classList.contains("m-back")) return;
    const b = document.createElement("button");
    b.className = "icon-btn m-back";
    b.setAttribute("aria-label", "Back");
    b.innerHTML = backSvg;
    b.onclick = (e) => {
      e.stopPropagation();
      showList();
    };
    h2.prepend(b);
  };
  const h = document.getElementById("chat-header");
  if (h) {
    new MutationObserver(addBack).observe(h, { childList: true });
    addBack();
  }
  const NO_SWIPE = 'input[type="range"], .fr-tabs, .emoji-pop, .dropdown, .react-pop, .cs-emojis, .vm-bar, video, #live-media, .overlay, .media-view, .profile-card, .call';
  let sw = null;
  const chatEl = () => document.getElementById("chat");
  const memEl = () => document.getElementById("members");
  const setX = (node, x) => {
    node.style.transition = "none";
    node.style.transform = `translateX(${x}px)`;
  };
  const release = (node) => {
    if (!node) return;
    node.style.transition = "";
    node.style.transform = "";
  };
  const membersAvailable = () => S.view.kind === "channel" && !!document.querySelector('#chat-header [data-action="toggle-members"]');
  document.addEventListener("touchstart", (e) => {
    sw = null;
    if (!mq.matches || e.touches.length !== 1 || !root.classList.contains("m-chat")) return;
    if (e.target.closest(NO_SWIPE) || document.querySelector("#modal-root .overlay, .media-view, #call-root .call:not(.hidden)")) return;
    if (window.getSelection && String(getSelection()).length) return;
    const t = e.touches[0];
    if (t.clientX < 12 && !root.classList.contains("pwa")) return;
    sw = { x0: t.clientX, y0: t.clientY, t0: performance.now(), lock: null, dx: 0, mem: root.classList.contains("m-mem") };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!sw) return;
    const t = e.touches[0], dx = t.clientX - sw.x0, dy = t.clientY - sw.y0;
    if (!sw.lock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      sw.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? "x" : "y";
      if (sw.lock === "x") {
        if (sw.mem) sw.mode = dx > 0 ? "closeMem" : null;
        else if (dx > 0) sw.mode = "back";
        else sw.mode = membersAvailable() ? "openMem" : null;
        if (!sw.mode) {
          sw = null;
          return;
        }
        if (sw.mode === "openMem") {
          if (settings.showMembers === false) {
            settings.showMembers = true;
            saveSettings();
            renderMembers();
          }
          const m = memEl();
          m.style.visibility = "visible";
          sw.w = m.offsetWidth;
        }
        document.activeElement?.blur?.();
      }
    }
    if (sw.lock !== "x") return;
    e.preventDefault();
    sw.dx = dx;
    if (sw.mode === "back") setX(chatEl(), Math.max(0, dx));
    else if (sw.mode === "closeMem") setX(memEl(), Math.max(0, dx));
    else if (sw.mode === "openMem") setX(memEl(), Math.max(0, sw.w + dx));
  }, { passive: false });
  const endSwipe = () => {
    if (!sw || sw.lock !== "x" || !sw.mode) {
      sw = null;
      return;
    }
    const { mode, dx } = sw, speed = dx / Math.max(1, performance.now() - sw.t0);
    const w = mode === "back" ? innerWidth : sw.w || memEl().offsetWidth;
    const go = Math.abs(dx) > w * 0.35 || Math.abs(speed) > 0.45 && Math.abs(dx) > 30;
    if (mode === "back") {
      const c = chatEl();
      release(c);
      if (go && dx > 0) showList();
    } else if (mode === "closeMem") {
      release(memEl());
      if (go && dx > 0) root.classList.remove("m-mem");
    } else if (mode === "openMem") {
      const m = memEl();
      release(m);
      m.style.visibility = "";
      if (go && dx < 0) root.classList.add("m-mem");
    }
    sw = null;
  };
  document.addEventListener("touchend", endSwipe, { passive: true });
  document.addEventListener("touchcancel", endSwipe, { passive: true });
  let pushed = false;
  new MutationObserver(() => {
    const inChat = root.classList.contains("m-chat");
    if (inChat && !pushed) {
      history.pushState({ egChat: 1 }, "");
      pushed = true;
    } else if (!inChat && pushed) {
      pushed = false;
      if (history.state?.egChat) history.back();
    }
  }).observe(root, { attributes: true, attributeFilter: ["class"] });
  addEventListener("popstate", () => {
    if (pushed) {
      pushed = false;
      showList();
    }
  });
  if ("serviceWorker" in navigator && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {
    }));
  }
})();
