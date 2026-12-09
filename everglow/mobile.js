// Browser version only: installable web app + phone layout.
// On narrow screens EverGlow shows one screen at a time, like a phone app:
// the server rail and channel/DM list first, then the chat full screen with a
// back button. Loaded after features.js.
(() => {
  const root = document.documentElement;
  const mq = matchMedia('(max-width: 760px)');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) root.classList.add('pwa');

  const sync = () => {
    root.classList.toggle('mobile', mq.matches);
    if (!mq.matches) root.classList.remove('m-chat', 'm-mem');
  };
  mq.addEventListener('change', sync);
  sync();

  const showChat = () => { if (mq.matches) { root.classList.add('m-chat'); root.classList.remove('m-mem'); } };
  const showList = () => root.classList.remove('m-chat', 'm-mem');

  // Anything tapped outside the server rail that opens a different chat
  // (a channel, a DM, a group, Friends, "Message" on a profile) switches to the chat screen.
  const viewKey = () => { try { return JSON.stringify(S.view); } catch { return ''; } };
  document.addEventListener('click', (e) => {
    if (!mq.matches || e.target.closest('#servers, .m-back')) return;
    // Tapping the chat that's already selected (e.g. the channel a server opens on) just shows it.
    if (e.target.closest('#channel-list .active') && !e.target.closest('button')) { setTimeout(showChat, 0); return; }
    const before = viewKey();
    for (const ms of [0, 150, 600]) setTimeout(() => { if (viewKey() !== before) showChat(); }, ms);
  }, true);
  try { EG.onNotifyClick?.(() => showChat()); } catch {}

  // Member list: a panel that slides over the chat instead of a fourth column.
  document.addEventListener('click', (e) => {
    if (!mq.matches) return;
    const btn = e.target.closest('[data-action="toggle-members"]');
    if (btn) {
      e.preventDefault(); e.stopPropagation();
      const open = !root.classList.contains('m-mem');
      if (open && settings.showMembers === false) { settings.showMembers = true; saveSettings(); renderMembers(); }
      root.classList.toggle('m-mem', open);
      return;
    }
    if (root.classList.contains('m-mem') && !e.target.closest('#members')) { root.classList.remove('m-mem'); e.stopPropagation(); e.preventDefault(); }
  }, true);

  // Back button at the start of the chat header.
  const backSvg = '<svg class="i" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>';
  const addBack = () => {
    const h = document.getElementById('chat-header');
    if (!h || h.firstElementChild?.classList.contains('m-back')) return;
    const b = document.createElement('button');
    b.className = 'icon-btn m-back'; b.setAttribute('aria-label', 'Back'); b.innerHTML = backSvg;
    b.onclick = (e) => { e.stopPropagation(); showList(); };
    h.prepend(b);
  };
  const h = document.getElementById('chat-header');
  if (h) { new MutationObserver(addBack).observe(h, { childList: true }); addBack(); }

  // Android / browser back gesture goes back to the list instead of leaving the app.
  let pushed = false;
  new MutationObserver(() => {
    const inChat = root.classList.contains('m-chat');
    if (inChat && !pushed) { history.pushState({ egChat: 1 }, ''); pushed = true; }
    else if (!inChat && pushed) { pushed = false; if (history.state?.egChat) history.back(); }
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  addEventListener('popstate', () => { if (pushed) { pushed = false; showList(); } });

  // Installable app: register the service worker (needs https or localhost).
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
