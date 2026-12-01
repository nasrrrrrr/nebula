'use strict';

/* Nebula motion layer (see motion.css), loaded last:
 *  - images fade in once loaded instead of popping in line by line
 *  - a pill glides between the top bar sections
 * Nothing here delays or reorders app code: it only adds classes and styles.
 */

(() => {
  /* ---------------------------------------------------- image fade-in */

  function watchImage(img) {
    if (img.dataset.mSeen) return;
    img.dataset.mSeen = '1';
    if (img.complete && img.naturalWidth) return; // cached: already on screen
    img.classList.add('m-wait');
    const done = () => {
      img.classList.remove('m-wait');
      if (img.naturalWidth) img.classList.add('m-shown');
    };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    setTimeout(() => img.classList.remove('m-wait'), 4000);
  }

  function scan(root) {
    if (root.tagName === 'IMG') watchImage(root);
    else root.querySelectorAll?.('img').forEach(watchImage);
  }

  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
    }
  }).observe(document.body, { childList: true, subtree: true });
  scan(document.body);

  /* ------------------------------------------------- ambient light */

  // The Watch player samples the film on screen and sends its colour here.
  window.addEventListener('message', (event) => {
    const frame = document.querySelector('#online iframe');
    if (!frame || event.source !== frame.contentWindow || event.data?.type !== 'online-ambient') return;
    const rgb = String(event.data.rgb || '');
    if (/^rgb\(\d{1,3}, \d{1,3}, \d{1,3}\)$/.test(rgb)) document.body.style.setProperty('--amb', rgb);
  });

  /* -------------------------------------------------- top bar pill */

  function mountPill() {
    const nav = document.querySelector('.shell-nav');
    if (!nav || nav.querySelector('.m-pill')) return;
    const pill = document.createElement('span');
    pill.className = 'm-pill';
    pill.setAttribute('aria-hidden', 'true');
    nav.prepend(pill);
    nav.classList.add('m-has-pill');

    let first = true;
    const place = () => {
      const active = nav.querySelector('button.active');
      if (!active) {
        pill.style.opacity = '0';
        return;
      }
      const n = nav.getBoundingClientRect();
      const r = active.getBoundingClientRect();
      if (first) pill.style.transition = 'none';
      pill.style.opacity = '1';
      pill.style.height = `${r.height}px`;
      pill.style.transform = `translateY(${r.top - n.top}px)`;
      if (first) {
        pill.getBoundingClientRect();
        pill.style.transition = '';
        first = false;
      }
    };
    new MutationObserver(place).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', () => requestAnimationFrame(place));
    place();
  }

  // polish.js mounts the shell during startup.
  if (document.querySelector('.shell-nav')) mountPill();
  else {
    const wait = new MutationObserver(() => {
      if (document.querySelector('.shell-nav')) {
        wait.disconnect();
        mountPill();
      }
    });
    wait.observe(document.body, { childList: true, subtree: true });
  }
})();
