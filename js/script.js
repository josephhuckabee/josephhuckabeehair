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
  feature.querySelector('.arrows').hidden = false;
  bindSteps(feature, direction => {
    const focused = pairs[index].indexOf(document.activeElement);
    index = (index + direction + pairs.length) % pairs.length;
    spread.replaceChildren(...pairs[index]);
    if (focused !== -1) pairs[index][focused].focus();
  });
}

// Links still open full photographs when the dialog API is unavailable.
const viewer = document.querySelector('dialog');
if (viewer?.showModal) {
  const links = Array.from(document.querySelectorAll('#photo-gallery-grid a'));
  const photo = viewer.querySelector('img');
  let index;
  function showPhoto(next) {
    index = (next + links.length) % links.length;
    const link = links[index];
    photo.src = link.href;
    photo.alt = link.querySelector('img').alt;
    photo.draggable = false;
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

const form = document.querySelector('[data-email-form]');
if (form) {
  const button = form.querySelector('button');
  const status = form.querySelector('[role="status"]');
  const message = form.elements.namedItem('message');

  form.addEventListener('input', () => {
    message.setCustomValidity('');
    if (!button.disabled) status.textContent = '';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    if (!message.value.trim()) {
      message.setCustomValidity('Enter your question.');
      message.reportValidity();
      return;
    }

    const fields = new FormData(form);
    if (fields.get('_honey')) {
      status.textContent = 'Please reload the page and try again.';
      return;
    }
    const endpoint = new URL(form.action);
    endpoint.pathname = '/ajax' + endpoint.pathname;
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: fields,
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error('Request failed');
      // FormSubmit can return HTTP 200 and the string "false" before activation.
      const result = await response.json();
      if (result.success !== true && result.success !== 'true') throw new Error('Request declined');
      if (Array.from(fields).every(([key, value]) => value === form.elements.namedItem(key).value)) {
        form.reset();
      }
      status.textContent = 'Thank you. Your question was sent.';
    } catch {
      status.textContent = 'We couldn’t confirm delivery. Your question is still here. Please try again later.';
    } finally {
      button.disabled = false;
    }
  });
}

// The optional Instagram function is unavailable on static previews and GitHub Pages.
const staticHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  || location.hostname.endsWith('.github.io') || location.protocol === 'file:';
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
