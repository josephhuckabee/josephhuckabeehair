const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');
const mobile = window.matchMedia('(max-width: 699px)');

function setMenu(open) {
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.textContent = open ? 'Close' : 'Menu';
}

function adaptMenu() {
  navToggle.hidden = !mobile.matches;
  setMenu(false);
}

adaptMenu();
mobile.addEventListener('change', adaptMenu);
navToggle.addEventListener('click', () => setMenu(navToggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    navToggle.focus();
  }
});
function dismissMenu(event) {
  if (navToggle.getAttribute('aria-expanded') === 'true'
      && !navLinks.contains(event.target) && !navToggle.contains(event.target)) {
    setMenu(false);
  }
}
document.addEventListener('click', dismissMenu);
document.addEventListener('focusin', dismissMenu);

function bindSteps(container, step) {
  container.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => step(Number(button.dataset.step)));
  });
  container.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  });
  let start;
  container.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  container.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1);
    start = null;
  });
}

const feature = document.querySelector('.feature');
if (feature) {
  const spread = feature.querySelector('.spread');
  const pairs = [Array.from(spread.children), ...Array.from(feature.querySelectorAll('template'),
    template => Array.from(template.content.children))];
  let index = 0;
  feature.querySelector('.controls').hidden = false;
  bindSteps(feature, direction => {
    const focused = pairs[index].indexOf(document.activeElement);
    index = (index + direction + pairs.length) % pairs.length;
    spread.replaceChildren(...pairs[index]);
    feature.querySelector('.counter span').textContent = String(index + 1).padStart(2, '0');
    if (focused !== -1) pairs[index][focused].focus();
  });
}

// Links still open full photographs when the dialog API is unavailable.
const viewer = document.querySelector('dialog');
if (viewer?.showModal) {
  const links = Array.from(document.querySelectorAll('#photo-gallery-grid a'));
  const photo = viewer.querySelector('img');
  const caption = viewer.querySelector('figcaption');
  let index;
  function showPhoto(next) {
    index = (next + links.length) % links.length;
    const link = links[index];
    photo.src = link.href;
    photo.alt = link.querySelector('img').alt;
    photo.draggable = false;
    caption.textContent = link.nextElementSibling.textContent;
  }

  links.forEach((link, position) => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showPhoto(position);
      viewer.showModal();
    });
  });
  bindSteps(viewer, direction => showPhoto(index + direction));
  viewer.querySelector('.close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === photo) viewer.close();
  });
  viewer.addEventListener('close', () => photo.removeAttribute('src'));
}

// Static previews and GitHub Pages do not process Netlify forms or functions.
const staticHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  || location.hostname.endsWith('.github.io') || location.protocol === 'file:';
const form = document.querySelector('#signup form');
if (form) {
  const button = form.querySelector('button');
  const status = form.querySelector('[role="status"]');
  const emailLink = document.querySelector('#signup .note a');
  if (staticHost) {
    button.firstChild.textContent = 'Prepare signup email';
    const instructions = 'Send the email from your mail app to complete your request.';
    status.textContent = instructions;
    form.addEventListener('input', () => {
      if (status.querySelector('a')) status.textContent = instructions;
    });
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const fields = new FormData(form);
    if (fields.get('bot-field')) return;
    if (staticHost) {
      const draft = new URL(emailLink.href);
      draft.searchParams.set('body', [
        'Please subscribe me to Hair Notes.',
        fields.get('name'), fields.get('email'), fields.get('message')
      ].join('\n'));
      status.textContent = 'Your request has not been sent yet. ';
      const send = document.createElement('a');
      send.textContent = 'Open your email draft and send it';
      send.href = draft.href.replaceAll('+', '%20');
      status.append(send, ' or email ' + draft.pathname + ' directly.');
      send.focus();
      return;
    }

    button.disabled = true;
    status.textContent = 'Sending your request…';
    try {
      const result = await fetch(form.action, {
        method: 'POST',
        body: new URLSearchParams(fields),
        signal: AbortSignal.timeout(15000)
      });
      if (!result.ok) throw new Error('Signup unavailable');
      location.assign(form.action);
    } catch {
      status.textContent = 'We couldn’t confirm your request. Please try again or use the email link below.';
      button.disabled = false;
    }
  });
}

const instagramFeed = document.querySelector('[data-instagram-feed]');
if (instagramFeed && !staticHost) {
  // Keep the curated photographs in place when the optional feed is unavailable.
  fetch('/.netlify/functions/instagram-feed', { headers: { Accept: 'application/json' } })
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      if (!Array.isArray(data?.items)) return;
      const posts = data.items.filter(item =>
        /^https:\/\/(www\.)?instagram\.com\//i.test(item.permalink)
        && /^https:\/\//i.test(item.thumbnail_url || item.media_url)
      ).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 6);
      if (!posts.length) return;
      instagramFeed.replaceChildren(...posts.map((item, i) => {
        const link = document.createElement('a');
        link.href = item.permalink;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const image = new Image(480, 480);
        image.alt = item.caption?.slice(0, 120) || 'Instagram post ' + (i + 1);
        image.loading = 'lazy';
        image.decoding = 'async';
        image.draggable = false;
        image.src = item.thumbnail_url || item.media_url;
        link.append(image);
        return link;
      }));
    })
    .catch(() => { /* The static links already work without the feed. */ });
}
