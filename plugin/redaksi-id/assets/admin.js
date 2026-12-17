/* Redaksi-ID settings page: refresh the status when the owner comes back from sending the test message. */
(() => {
  const waiting = () => document.querySelector('#rid-status [data-rid-waiting]');
  let busy = false;
  const check = async () => {
    if (busy || document.hidden || !waiting()) return;
    busy = true;
    try {
      // The same page again; only the status and the activity list are taken from it, so text being typed stays.
      const response = await fetch(location.pathname + '?page=redaksi-id', { credentials: 'same-origin', cache: 'no-store' });
      const page = new DOMParser().parseFromString(response.ok ? await response.text() : '', 'text/html');
      if (page.getElementById('rid-status') && !page.querySelector('#rid-status [data-rid-waiting]')) {
        for (const part of ['#rid-status', '#log .rid-fold-body']) {
          const fresh = page.querySelector(part);
          if (fresh) document.querySelector(part)?.replaceChildren(...fresh.childNodes);
        }
      }
    } catch { /* Offline or signed out: the step stays open, and reloading the page shows the reason. */ }
    busy = false;
  };
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', check);
})();
