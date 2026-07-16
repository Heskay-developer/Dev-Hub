/* ═══════════════════════════════════════════
   DEVHUB — app.js
   ═══════════════════════════════════════════ */

'use strict';

/* ── CONFIG ──────────────────────────────── */
const DEVTO_API   = 'https://dev.to/api/articles';
const REMOTEOK_API = 'https://remoteok.com/api';
const DB_API_BASE  = 'https://crudcrud.com/api/YOUR_API_KEY/bookmarks';

/* ── STATE ───────────────────────────────── */
let currentTag    = 'javascript';
let bookmarks     = [];
let jobsCache     = {};

/* ── DOM REFS ────────────────────────────── */
const navbar          = document.getElementById('navbar');
const themeToggle     = document.getElementById('themeToggle');
const hamburger       = document.getElementById('hamburger');
const navLinks        = document.getElementById('navLinks');
const navLinkItems    = document.querySelectorAll('.nav-link');

const queryInput      = document.getElementById('queryInput');
const searchButton    = document.getElementById('searchButton');
const refreshButton   = document.getElementById('refreshButton');
const articlesContainer = document.getElementById('articlesContainer');

const jobInput        = document.getElementById('jobInput');
const jobSearchBtn    = document.getElementById('jobSearchBtn');
const jobsContainer   = document.getElementById('jobsContainer');

const bookmarksContainer = document.getElementById('bookmarksContainer');
const countArticles   = document.getElementById('countArticles');
const toast           = document.getElementById('toast');


/* ══════════════════════════════════════════
   INIT
══════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadBookmarks();
  fetchArticles(currentTag);
  setupRevealObserver();
  setupNavSpy();
  animateCounter(countArticles, 0, 12, 1600);
});


/* ══════════════════════════════════════════
   THEME TOGGLE
══════════════════════════════════════════ */
function initTheme() {
  const saved = localStorage.getItem('devhub-theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
}

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  const next    = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('devhub-theme', next);
});


/* ══════════════════════════════════════════
   NAVBAR — scroll shadow + hamburger
══════════════════════════════════════════ */
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 20);
}, { passive: true });

hamburger.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  hamburger.setAttribute('aria-expanded', open);
  // Animate hamburger to X
  const spans = hamburger.querySelectorAll('span');
  if (open) {
    spans[0].style.transform = 'translateY(7px) rotate(45deg)';
    spans[1].style.opacity   = '0';
    spans[2].style.transform = 'translateY(-7px) rotate(-45deg)';
  } else {
    spans.forEach(s => { s.style.transform = ''; s.style.opacity = ''; });
  }
});

// Close nav on link click
navLinks.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    navLinks.classList.remove('open');
    hamburger.querySelectorAll('span').forEach(s => {
      s.style.transform = '';
      s.style.opacity   = '';
    });
  });
});


/* ══════════════════════════════════════════
   NAV SPY (highlight active section link)
══════════════════════════════════════════ */
function setupNavSpy() {
  const sections = document.querySelectorAll('section[id], .hero[id]');
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navLinkItems.forEach(link => {
          link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });

  sections.forEach(s => observer.observe(s));
}


/* ══════════════════════════════════════════
   REVEAL ON SCROLL
══════════════════════════════════════════ */
function setupRevealObserver() {
  const els = document.querySelectorAll('.reveal');
  const io  = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  els.forEach(el => io.observe(el));
}


/* ══════════════════════════════════════════
   COUNTER ANIMATION
══════════════════════════════════════════ */
function animateCounter(el, from, to, duration) {
  if (!el) return;
  let start = null;
  const step = ts => {
    if (!start) start = ts;
    const progress = Math.min((ts - start) / duration, 1);
    const ease     = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(from + (to - from) * ease);
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}


/* ══════════════════════════════════════════
   ARTICLES — Dev.to API
══════════════════════════════════════════ */
searchButton.addEventListener('click', () => {
  const q = queryInput.value.trim();
  if (q) { currentTag = q; fetchArticles(q); }
});

queryInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') searchButton.click();
});

refreshButton.addEventListener('click', () => fetchArticles(currentTag));

async function fetchArticles(tag) {
  articlesContainer.innerHTML = `<div class="empty-state"><div class="spinner"></div><p>Fetching articles…</p></div>`;

  try {
    const res  = await fetch(`${DEVTO_API}?tag=${encodeURIComponent(tag)}&per_page=12`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      articlesContainer.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div><p>No articles found for "<strong>${escapeHtml(tag)}</strong>". Try another tag.</p></div>`;
      return;
    }

    animateCounter(countArticles, 0, data.length, 1200);
    renderArticles(data);
  } catch (err) {
    console.error('Article fetch error:', err);
    articlesContainer.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><p>Could not load articles. Check your connection and try again.</p></div>`;
  }
}

function renderArticles(articles) {
  articlesContainer.innerHTML = articles.map((article, i) => {
    const title       = escapeHtml(article.title || 'Untitled');
    const description = escapeHtml(article.description || 'No description available.');
    const author      = escapeHtml(article.user?.name || 'Unknown author');
    const published   = formatDate(article.published_at);
    const url         = article.url || '#';
    const readTime    = article.reading_time_minutes ? `${article.reading_time_minutes} min read` : '';
    const reactions   = article.public_reactions_count || 0;

    return `
      <article class="article-card" style="animation-delay:${i * 0.05}s">
        <div>
          <h3>${title}</h3>
          <p>${description}</p>
        </div>
        <div class="article-meta">
          <span class="article-author">${author}</span>
          <span>${published}${readTime ? ` · ${readTime}` : ''}</span>
        </div>
        ${reactions > 0 ? `<div style="font-size:0.82rem;color:var(--text-muted)">❤️ ${reactions} reactions</div>` : ''}
        <div class="article-actions">
          <a href="${url}" target="_blank" rel="noreferrer noopener">Read article →</a>
          <button class="bookmark-btn" data-id="${article.id}">🔖 Save</button>
        </div>
      </article>
    `;
  }).join('');

  // Bind bookmark buttons
  articlesContainer.querySelectorAll('.bookmark-btn').forEach(btn => {
    btn.addEventListener('click', async e => {
      const id      = Number(e.currentTarget.dataset.id);
      const article = articles.find(a => a.id === id);
      if (!article) return;
      saveBookmark(article);
      if (!DB_API_BASE.includes('YOUR_API_KEY')) {
        await syncBookmarkToDb(article);
      }
    });
  });
}


/* ══════════════════════════════════════════
   JOBS — RemoteOK API (via CORS proxy)
══════════════════════════════════════════ */
jobSearchBtn.addEventListener('click', () => {
  const q = jobInput.value.trim();
  if (q) fetchJobs(q);
  else   showToast('Please enter a role or skill to search.');
});

jobInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') jobSearchBtn.click();
});

async function fetchJobs(query) {
  if (jobsCache[query]) { renderJobs(jobsCache[query], query); return; }

  jobsContainer.innerHTML = `<div class="empty-state"><div class="spinner"></div><p>Searching jobs…</p></div>`;

  try {
    // RemoteOK returns all jobs; we filter client-side by the query
    // Using CORS proxy for browser compatibility
    const proxyUrl = `https://thingproxy.freeboard.io/fetch/${encodeURIComponent(REMOTEOK_API)}`;
    const res      = await fetch(proxyUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw      = await res.json();

    // First element is a metadata/legal object — skip it
    const all  = Array.isArray(raw) ? raw.slice(1) : [];
    const q    = query.toLowerCase();
    const jobs = all.filter(job => {
      const haystack = `${job.position || ''} ${job.company || ''} ${(job.tags || []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    }).slice(0, 18);

    jobsCache[query] = jobs;
    renderJobs(jobs, query);
  } catch (err) {
    console.error('Jobs fetch error:', err);
    jobsContainer.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><p>Could not load jobs right now. Try again shortly.</p></div>`;
  }
}

function renderJobs(jobs, query) {
  if (!jobs || jobs.length === 0) {
    jobsContainer.innerHTML = `<div class="empty-state"><div class="empty-icon">💼</div><p>No jobs found for "<strong>${escapeHtml(query)}</strong>". Try "frontend", "python", or "devops".</p></div>`;
    return;
  }

  jobsContainer.innerHTML = jobs.map((job, i) => {
    const title   = escapeHtml(job.position || 'Developer Role');
    const company = escapeHtml(job.company  || 'Company');
    const slug    = company.replace(/\s+/g, '').slice(0, 2).toUpperCase() || 'JB';
    const tags    = (job.tags || []).slice(0, 4).map(t => `<span class="job-tag">${escapeHtml(t)}</span>`).join('');
    const salary  = job.salary_min && job.salary_max
      ? `$${Math.round(job.salary_min / 1000)}k–$${Math.round(job.salary_max / 1000)}k`
      : job.salary_min
      ? `$${Math.round(job.salary_min / 1000)}k+`
      : 'Competitive';
    const url = job.url || `https://remoteok.com/l/${job.slug}`;

    return `
      <article class="job-card" style="animation-delay:${i * 0.04}s">
        <div class="job-card-header">
          <div class="job-logo">${slug}</div>
          <div class="job-info">
            <div class="job-title">${title}</div>
            <div class="job-company">${company}</div>
          </div>
        </div>
        ${tags ? `<div class="job-tags">${tags}</div>` : ''}
        <div class="job-footer">
          <span class="job-salary">${salary}</span>
          <a href="${url}" target="_blank" rel="noreferrer noopener" class="job-apply">Apply →</a>
        </div>
      </article>
    `;
  }).join('');
}


/* ══════════════════════════════════════════
   BOOKMARKS
══════════════════════════════════════════ */
function saveBookmark(article) {
  if (bookmarks.some(b => b.id === article.id)) {
    showToast('Already bookmarked!');
    return;
  }

  const bookmark = {
    id:           article.id,
    title:        article.title        || 'Untitled',
    url:          article.url          || '#',
    description:  article.description  || '',
    author:       article.user?.name   || 'Unknown',
    published_at: article.published_at || new Date().toISOString(),
  };

  bookmarks.unshift(bookmark);
  localStorage.setItem('devhub-bookmarks', JSON.stringify(bookmarks));
  renderBookmarks();
  showToast('Bookmark saved! 🔖');
}

async function syncBookmarkToDb(article) {
  try {
    const res = await fetch(DB_API_BASE, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(article),
    });
    if (!res.ok) throw new Error('Remote save failed');
    console.log('Remote bookmark saved.');
  } catch (err) {
    console.warn('Remote sync skipped:', err.message);
  }
}

function loadBookmarks() {
  try {
    const raw = localStorage.getItem('devhub-bookmarks');
    bookmarks = raw ? JSON.parse(raw) : [];
  } catch {
    bookmarks = [];
  }
  renderBookmarks();
}

function renderBookmarks() {
  if (bookmarks.length === 0) {
    bookmarksContainer.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔖</div>
        <p>No bookmarks yet. Hit <strong>Save</strong> on any article above.</p>
      </div>`;
    return;
  }

  bookmarksContainer.innerHTML = bookmarks.map((b, i) => {
    const title   = escapeHtml(b.title  || 'Untitled');
    const author  = escapeHtml(b.author || 'Unknown');
    const published = formatDate(b.published_at);
    const url     = b.url || '#';

    return `
      <article class="bookmark-card" style="animation-delay:${i * 0.05}s">
        <div>
          <h3>${title}</h3>
          <p>${author} · ${published}</p>
        </div>
        <div class="bookmark-actions">
          <a href="${url}" target="_blank" rel="noreferrer noopener">Open →</a>
          <button class="remove-btn" data-id="${b.id}">Remove</button>
        </div>
      </article>
    `;
  }).join('');

  bookmarksContainer.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = Number(e.currentTarget.dataset.id);
      removeBookmark(id);
    });
  });
}

function removeBookmark(id) {
  bookmarks = bookmarks.filter(b => b.id !== id);
  localStorage.setItem('devhub-bookmarks', JSON.stringify(bookmarks));
  renderBookmarks();
  showToast('Bookmark removed.');
}


/* ══════════════════════════════════════════
   TOAST
══════════════════════════════════════════ */
let toastTimer = null;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}


/* ══════════════════════════════════════════
   NEWSLETTER FORM (demo)
══════════════════════════════════════════ */
document.querySelector('.newsletter-form')?.addEventListener('submit', e => {
  e.preventDefault();
});

document.querySelector('.newsletter-form .btn-primary')?.addEventListener('click', () => {
  const emailInput = document.querySelector('.newsletter-form input[type="email"]');
  const val = emailInput?.value.trim() || '';
  if (!val || !val.includes('@')) {
    showToast('Please enter a valid email address.');
    return;
  }
  emailInput.value = '';
  showToast('Subscribed! Welcome to the DevHub digest. 🎉');
});


/* ══════════════════════════════════════════
   SMOOTH ANCHOR SCROLL with offset
══════════════════════════════════════════ */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    const navH   = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 68;
    const top    = target.getBoundingClientRect().top + window.scrollY - navH - 16;
    window.scrollTo({ top, behavior: 'smooth' });
  });
});


/* ══════════════════════════════════════════
   UTILITIES
══════════════════════════════════════════ */
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day:   'numeric',
      year:  'numeric',
    });
  } catch {
    return '';
  }
}
