// ===== Résidence Ste Cécilia — script.js =====
// Vanilla JS, zéro dépendance.

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover:hover) and (pointer:fine)').matches;

// ----- Parallaxe subtile sur le fond du hero (desktop, pas de reduced-motion) -----
const heroBg = document.querySelector('.hero-bg');
if (heroBg && finePointer && !prefersReducedMotion) {
  heroBg.classList.add('parallax-on'); // coupe l'animation CSS kb-zoom qui écraserait transform
  let parallaxRaf = null;
  const parallax = () => {
    if (parallaxRaf) return;
    parallaxRaf = requestAnimationFrame(() => {
      // y >= 0 : l'image descend; scale(1.06) évite de découvrir les bords
      const y = Math.min(window.scrollY * 0.18, 120);
      heroBg.style.transform = `translateY(${y}px) scale(1.06)`;
      parallaxRaf = null;
    });
  };
  window.addEventListener('scroll', parallax, { passive: true });
  parallax();
}

// ----- Skeletons de galerie : chaque <img> a un fond animé jusqu'à son chargement -----
document.querySelectorAll('.g-photo img').forEach(img => {
  const parent = img.closest('.g-photo');
  if (!parent) return;
  parent.classList.add('img-loading');
  const done = () => parent.classList.remove('img-loading');
  if (img.complete) done();
  else {
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  }
});

// ----- Année courante (footer) -----
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// ----- Menu mobile -----
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  });
  navLinks.querySelectorAll('a').forEach(a =>
    a.addEventListener('click', () => {
      navLinks.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    })
  );
  document.addEventListener('click', e => {
    if (navLinks.classList.contains('open') &&
        !navLinks.contains(e.target) && !navToggle.contains(e.target)) {
      navLinks.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });
}

// ----- Ombre du header au scroll -----
const header = document.querySelector('.site-header');
const progressEl = document.getElementById('read-progress');
if (header || progressEl) {
  const onScroll = () => {
    if (header) {
      header.style.boxShadow = window.scrollY > 10
        ? '0 4px 18px rgba(43,33,24,.12)'
        : 'none';
    }
    if (progressEl && !prefersReducedMotion) {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      progressEl.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// ----- Reveal au scroll (IntersectionObserver + stagger) -----
const revealEls = document.querySelectorAll('[data-reveal]');

// Stagger par groupe de siblings
const groups = new Map();
revealEls.forEach(el => {
  const p = el.parentElement;
  if (!groups.has(p)) groups.set(p, []);
  groups.get(p).push(el);
});
groups.forEach(group => {
  group.forEach((el, i) => el.style.setProperty('--rd', `${Math.min(i * 80, 400)}ms`));
});

if ('IntersectionObserver' in window && !prefersReducedMotion) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  revealEls.forEach(el => io.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('is-visible'));
}

// ===== Lightbox galerie =====
const lightbox = document.getElementById('lightbox');
if (lightbox) {
  const lbFig = document.getElementById('lightbox-content');
  const lbImg = lbFig ? lbFig.querySelector('img') : null;
  const lbCap = lbFig ? lbFig.querySelector('figcaption') : null;
  const items = Array.from(document.querySelectorAll('.g-item'));
  let current = 0;

  const show = (i) => {
    current = (i + items.length) % items.length;
    const item = items[current];
    const img = item.querySelector('img');
    const label = item.querySelector('.g-label');
    if (img && lbImg) {
      lbImg.src = img.src;
      lbImg.alt = img.alt;
    }
    if (lbCap) lbCap.textContent = label ? label.textContent : '';
  };
  const openLb = (i) => {
    show(i);
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    lightbox.querySelector('.lb-close').focus();
  };
  const closeLb = () => {
    lightbox.hidden = true;
    document.body.style.overflow = '';
  };
  const step = (dir) => show(current + dir);

  items.forEach((item, i) => {
    item.addEventListener('click', () => openLb(i));
  });
  lightbox.querySelector('.lb-close').addEventListener('click', closeLb);
  lightbox.querySelector('.lb-prev').addEventListener('click', () => step(-1));
  lightbox.querySelector('.lb-next').addEventListener('click', () => step(1));
  lightbox.addEventListener('click', e => { if (e.target === lightbox) closeLb(); });
  document.addEventListener('keydown', e => {
    if (lightbox.hidden) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
}

// ===== Vue 360° (Three.js — sphère panoramique) =====
const panoViewer = document.getElementById('pano-viewer');
if (panoViewer && typeof THREE !== 'undefined') {
  const panoCanvas = document.getElementById('pano-canvas');
  const panoTitle = document.getElementById('pano-title');
  const panoHint = document.getElementById('pano-hint');

  // --- Scène ---
  const panoScene = new THREE.Scene();
  const panoCamera = new THREE.PerspectiveCamera(75, 16/9, 0.1, 1100);
  const panoRenderer = new THREE.WebGLRenderer({ canvas: panoCanvas, antialias: true });
  panoRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const panoGeo = new THREE.SphereGeometry(500, 60, 40);
  panoGeo.scale(-1, 1, 1); // inverser pour voir l'intérieur
  const panoMat = new THREE.MeshBasicMaterial();
  const panoSphere = new THREE.Mesh(panoGeo, panoMat);
  panoScene.add(panoSphere);

  // --- État interaction ---
  let lon = 0, lat = 0;
  let lonTo = 0, latTo = 0;
  let panoFov = 75;
  let dragging = false, lastX = 0, lastY = 0;
  let autoRotate = true;
  let panoRaf = null;
  let textureLoader = new THREE.TextureLoader();

  const resizePano = () => {
    const w = panoViewer.clientWidth, h = panoViewer.clientHeight;
    panoCamera.aspect = w / h;
    panoCamera.updateProjectionMatrix();
    panoRenderer.setSize(w, h, false);
    panoRenderer.domElement.style.width = w + 'px';
    panoRenderer.domElement.style.height = h + 'px';
  };

  const panoLoop = () => {
    if (panoViewer.hidden) { panoRaf = null; return; }
    if (autoRotate && !dragging) lonTo += 0.03; // rotation lente continue
    lon += (lonTo - lon) * 0.08;               // lissage douceur drag
    lat += (latTo - lat) * 0.08;
    lat = Math.max(-85, Math.min(85, lat));
    const phi = THREE.MathUtils.degToRad(90 - lat);
    const theta = THREE.MathUtils.degToRad(lon);
    panoCamera.lookAt(
      500 * Math.sin(phi) * Math.cos(theta),
      500 * Math.cos(phi),
      500 * Math.sin(phi) * Math.sin(theta)
    );
    panoRenderer.render(panoScene, panoCamera);
    panoRaf = requestAnimationFrame(panoLoop);
  };

  const openPano = (src, label) => {
    panoTitle.textContent = label || 'Vue 360°';
    lonTo = 0; latTo = 0; lon = 0; lat = 0;
    autoRotate = true;
    panoViewer.hidden = false;
    document.body.style.overflow = 'hidden';
    resizePano();
    textureLoader.load(src, (tex) => {
      // r128 expose sRGBEncoding ; les versions récentes exposent colorSpace
      if ('SRGBColorSpace' in THREE) tex.colorSpace = THREE.SRGBColorSpace;
      else if ('sRGBEncoding' in THREE) tex.encoding = THREE.sRGBEncoding;
      if (panoMat.map) panoMat.map.dispose();
      panoMat.map = tex;
      panoMat.needsUpdate = true;
      panoHint.style.opacity = '1';
      setTimeout(() => { panoHint.style.opacity = '0'; }, 3500);
      if (!panoRaf) panoRaf = requestAnimationFrame(panoLoop);
    });
    if (!panoRaf) panoRaf = requestAnimationFrame(panoLoop);
    panoCanvas.focus();
  };

  const closePano = () => {
    panoViewer.hidden = true;
    document.body.style.overflow = '';
    if (panoRaf) { cancelAnimationFrame(panoRaf); panoRaf = null; }
  };

  // --- Interaction souris/tactile ---
  panoCanvas.addEventListener('pointerdown', e => {
    dragging = true; autoRotate = false;
    lastX = e.clientX; lastY = e.clientY;
    panoCanvas.setPointerCapture(e.pointerId);
  });
  panoCanvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    lonTo -= (e.clientX - lastX) * 0.12;
    latTo += (e.clientY - lastY) * 0.12;
    lastX = e.clientX; lastY = e.clientY;
  });
  panoCanvas.addEventListener('pointerup', e => {
    dragging = false;
    panoCanvas.releasePointerCapture(e.pointerId);
  });
  panoCanvas.addEventListener('wheel', e => {
    e.preventDefault();
    panoFov = THREE.MathUtils.clamp(panoFov + e.deltaY * 0.05, 35, 100);
    panoCamera.fov = panoFov;
    panoCamera.updateProjectionMatrix();
  }, { passive: false });
  panoCanvas.addEventListener('dblclick', () => {
    panoFov = 75;
    panoCamera.fov = panoFov;
    panoCamera.updateProjectionMatrix();
  });

  window.addEventListener('resize', () => { if (!panoViewer.hidden) resizePano(); });
  document.addEventListener('keydown', e => {
    if (!panoViewer.hidden && e.key === 'Escape') closePano();
  });
  document.getElementById('pano-close').addEventListener('click', closePano);

  // --- Brancher les boutons data-pano ---
  document.querySelectorAll('[data-pano]').forEach(btn => {
    btn.addEventListener('click', () => {
      openPano(btn.dataset.pano, btn.dataset.panoLabel);
    });
  });
}

// ===== Compteurs animés (data-count) =====
document.querySelectorAll('[data-count]').forEach(el => {
  const end = parseFloat(el.dataset.count);
  const decimals = (el.dataset.count.split('.')[1] || '').length;
  el.textContent = (0).toFixed(decimals).replace('.', ',');
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      io.unobserve(entry.target);
      if (prefersReducedMotion) {
        el.textContent = String(end).replace('.', ',');
        return;
      }
      const duration = 1400;
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min((t - t0) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
        el.textContent = (end * eased).toFixed(decimals).replace('.', ',');
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.5 });
  io.observe(el);
});

// ===== Boutons magnétiques (desktop, hover fin) =====
if (window.matchMedia('(hover:hover) and (pointer:fine)').matches && !prefersReducedMotion) {
  document.querySelectorAll('.btn:not(.btn-sm)').forEach(btn => {
    let raf = null;
    btn.addEventListener('mousemove', e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) * 0.18;
        const dy = (e.clientY - r.top - r.height / 2) * 0.28;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
        raf = null;
      });
    });
    btn.addEventListener('mouseleave', () => {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      btn.style.transform = '';
    });
  });
}

// ===== Tilt 3D sur les cartes (desktop hover uniquement) =====
const TILT_MAX = 7;
const tiltCards = document.querySelectorAll('.feature-card, .room-card, .review-card');
tiltCards.forEach(card => card.classList.add('tilt-card'));

if (window.matchMedia('(hover:hover) and (pointer:fine)').matches && !prefersReducedMotion) {
  tiltCards.forEach(card => {
    let raf = null;

    card.addEventListener('mouseenter', () => card.classList.add('is-tilting'));

    card.addEventListener('mousemove', e => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform =
          `perspective(900px) rotateX(${-py * TILT_MAX}deg) rotateY(${px * TILT_MAX}deg)`;
        raf = null;
      });
    });

    card.addEventListener('mouseleave', () => {
      if (raf) { cancelAnimationFrame(raf); raf = null; }
      card.classList.remove('is-tilting');
      card.style.transform = '';
    });
  });
}
