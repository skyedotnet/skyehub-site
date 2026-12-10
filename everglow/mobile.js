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
