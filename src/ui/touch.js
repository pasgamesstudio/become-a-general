/* Controale pentru telefon și tabletă: joystick stânga = mișcare, joystick dreapta = țintit (tragi când îl împingi mult),
   butoane pentru acțiuni. Scena citește starea din obiectul `touch`. */
export const touch = {
  active: false,                 // devine true la prima atingere sau pe ecrane tactile
  move: { x: 0, y: 0 },          // -1..1
  aim: { x: 0, y: 0, len: 0 },   // direcția și cât de mult e împins joystick-ul drept
  taps: new Set()                // butoane apăsate o dată (le consumă scena)
};

export const isTouchDevice = () => window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;

function stick(el, out, withLen) {
  const knob = el.querySelector('i');
  let id = null, cx = 0, cy = 0;
  const R = () => el.clientWidth * 0.36;
  const set = (dx, dy) => {
    const r = R(), l = Math.hypot(dx, dy), k = l > r ? r / l : 1, x = dx * k, y = dy * k;
    knob.style.transform = `translate(${x}px,${y}px)`;
    out.x = x / r; out.y = y / r; if (withLen) out.len = Math.hypot(out.x, out.y);
  };
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); touch.active = true; id = e.pointerId; el.setPointerCapture(id);
    const b = el.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top + b.height / 2; set(e.clientX - cx, e.clientY - cy);
  });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) set(e.clientX - cx, e.clientY - cy); });
  const end = e => { if (e.pointerId !== id) return; id = null; set(0, 0); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

export function initTouch() {
  if (isTouchDevice()) { touch.active = true; document.body.classList.add('touch'); }
  window.addEventListener('touchstart', () => { if (!touch.active) { touch.active = true; document.body.classList.add('touch'); } }, { passive: true, once: true });
  stick(document.getElementById('stickL'), touch.move, false);
  stick(document.getElementById('stickR'), touch.aim, true);
  document.querySelectorAll('#touch [data-act]').forEach(b => b.addEventListener('pointerdown', e => {
    e.preventDefault(); touch.taps.add(b.dataset.act); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 120);
  }));
}
