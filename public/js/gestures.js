// Press-and-hold (or right click) for actions, and swipe right to reply
export function holdAndSwipe(root, selector, onHold, onSwipe) {
  let el, x, y, dx = 0, timer, fired = 0;
  const fire = target => { if (Date.now() - fired < 700) return; fired = Date.now(); navigator.vibrate?.(15); onHold(target); };
  const reset = () => { clearTimeout(timer); if (el) el.style.transform = ''; el = null; dx = 0; };
  root.onpointerdown = e => {
    reset();
    el = e.target.closest(selector);
    if (!el || e.button) return;
    x = e.clientX; y = e.clientY;
    const target = el;
    timer = setTimeout(() => fire(target), 450);
  };
  root.onpointermove = e => {
    if (!el) return;
    const mx = e.clientX - x, my = Math.abs(e.clientY - y);
    if (Math.abs(mx) > 10 || my > 10) clearTimeout(timer);
    if (onSwipe && mx > 10 && mx > my) { dx = Math.min(mx, 72); el.style.transform = `translateX(${dx}px)`; }
  };
  root.onpointerup = () => { if (el && dx > 50) onSwipe(el); reset(); };
  root.onpointercancel = reset;
  root.oncontextmenu = e => { const target = e.target.closest(selector); if (target) { e.preventDefault(); clearTimeout(timer); fire(target); } };
  // A long press must not also open the link underneath
  root.addEventListener('click', e => { if (Date.now() - fired < 700) { e.preventDefault(); e.stopPropagation(); } }, true);
}

// Bottom action sheet; resolves with the chosen key, or null
export function sheet(options) {
  return new Promise(done => {
    const d = Object.assign(document.createElement('dialog'), { className: 'sheet' });
    for (const [key, label] of Object.entries(options)) {
      const b = Object.assign(document.createElement('button'), { textContent: label, value: key });
      b.onclick = () => d.close(key);
      d.append(b);
    }
    d.onclick = e => { if (e.target === d) d.close(); };
    d.onclose = () => { d.remove(); done(d.returnValue || null); };
    document.body.append(d);
    d.showModal();
  });
}
