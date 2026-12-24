/* Tutorial scurt la prima pornire: 4 pași care se bifează singuri când jucătorul face acțiunea.
   Se arată o singură dată (localStorage bag.tut); butonul ✕ îl închide. */
import { t } from '../i18n.js';
import { touch } from '../ui/touch.js';

const KEY = 'bag.tut';
const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } };
const mark = () => { try { localStorage.setItem(KEY, '1'); } catch (e) {} };

export const TutorialMixin = {
  tutInit() {
    this.tut = null;
    const box = document.getElementById('tut');
    if (!box) return;
    box.hidden = true;
    if (seen()) return;
    this.tut = { box, step: -1, t0: 0, x: 0, y: 0, fired: false, opened: false, done: false };
    const x = box.querySelector('.tx');
    if (x) x.onclick = () => this.tutEnd();
  },
  tutEnd() {
    if (!this.tut) return;
    mark(); this.tut.box.hidden = true; this.tut = null;
  },
  tutShow(i) {
    const T = this.tut, TC = touch.active;
    T.step = i; T.t0 = this.time.now;
    const k = ['move', 'fire', 'loot', 'tools'][i];
    T.box.querySelector('.tn').textContent = (i + 1) + '/4';
    T.box.querySelector('.tm').innerHTML = t('tut.' + k + (TC ? 'T' : ''));
    T.box.hidden = false;
    T.box.classList.remove('ok'); void T.box.offsetWidth; T.box.classList.add('in');
  },
  tutUpdate() {
    const T = this.tut, P = this.player;
    if (!T || !P) return;
    if (!P.alive) { T.box.hidden = true; return; }
    if (P.state !== 'ground' || this.scoped) { T.box.hidden = true; return; }
    if (T.step < 0) { T.x = P.x; T.y = P.y; this.tutShow(0); return; }
    T.box.hidden = false;
    if (T.okAt) { if (this.time.now - T.okAt > 900) { T.okAt = 0; if (T.step >= 3) this.tutEnd(); else this.tutShow(T.step + 1); } return; }
    const now = this.time.now, el = now - T.t0;
    const ok = T.step === 0 ? Math.hypot(P.x - T.x, P.y - T.y) > 160
      : T.step === 1 ? T.fired
      : T.step === 2 ? (T.opened || el > 25000)
      : el > 7000;
    if (ok) { T.okAt = now; T.box.classList.add('ok'); }
  },
  tutFired() { if (this.tut) this.tut.fired = true; },
  tutOpened() { if (this.tut) this.tut.opened = true; }
};
