// Put the link to the APK here once one is built (for example a GitHub release asset).
const APK_URL = '';

const root = document.documentElement;
const device = root.dataset.device;

// Android download buttons. Until an APK exists they say so instead of leading nowhere.
for (const button of document.querySelectorAll('[data-apk]')) {
  if (APK_URL) {
    button.href = APK_URL;
    continue;
  }
  button.querySelector('span').textContent = 'Android app soon';
  button.classList.add('waiting');
}
if (!APK_URL) {
  const note = document.querySelector('[data-apk-status]');
  if (note) note.hidden = false;
  document.querySelector('.install')?.setAttribute('hidden', '');
}

// Header gains a shadow once the page scrolls.
const header = document.querySelector('.top');
const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 12);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Fade sections in as they arrive.
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('in');
    reveal.unobserve(e.target);
  }
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));

// The sticky phone shows the screen for whichever feature is mid-page.
const screens = [...document.querySelectorAll('.story-phone img')];
const steps = [...document.querySelectorAll('.step')];
function showStep(name) {
  for (const img of screens) img.classList.toggle('on', img.dataset.screen === name);
  for (const step of steps) step.classList.toggle('on', step.dataset.step === name);
}
const story = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) showStep(e.target.dataset.step);
}, { rootMargin: '-48% 0px -48% 0px' });
steps.forEach((s) => story.observe(s));
showStep('home');

// The scrolling questions need a second copy of the list to loop without a gap.
const marquee = document.querySelector('.marquee');
const copy = marquee.firstElementChild.cloneNode(true);
copy.setAttribute('aria-hidden', 'true');
marquee.append(copy);

// Stage tabs: click or arrow keys switch the visible panel.
const journey = document.querySelector('.journey');
const tabs = [...document.querySelectorAll('[role="tab"]')];

const stageShots = [...document.querySelectorAll('[data-stage-shot]')];

function select(tab) {
  journey.dataset.stage = tab.dataset.stage;
  for (const img of stageShots) img.classList.toggle('on', img.dataset.stageShot === tab.dataset.stage);
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
}

tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length];
    select(next);
    next.focus();
  });
});

// On a computer, show a QR code of this page. A phone cannot reach "localhost", so skip it there.
const isLocal = ['localhost', '127.0.0.1', ''].includes(location.hostname);
if (device === 'desktop' && !isLocal) {
  const { toQR } = await import('./vendor/toqr.js');
  const cells = toQR(`${location.origin}${location.pathname}#download`);
  const size = Math.sqrt(cells.length);
  const canvas = document.getElementById('qr');
  const scale = Math.floor(canvas.width / size);
  const offset = Math.floor((canvas.width - scale * size) / 2);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0f1d29';
  cells.forEach((on, i) => {
    if (on) ctx.fillRect(offset + (i % size) * scale, offset + Math.floor(i / size) * scale, scale, scale);
  });
  canvas.hidden = false;
  document.getElementById('qr-placeholder').hidden = true;
  document.getElementById('qr-caption').textContent = 'Scan with your Android phone’s camera.';
}
