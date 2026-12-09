/* Shifo Life — slider, header, reveal and counters */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Header turns solid after scrolling (home) */
  const top = document.querySelector('body.home .top');
  if (top) {
    const onScroll = () => top.classList.toggle('scrolled', window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const nav = document.getElementById('nav');
    document.querySelector('.menu-btn')?.addEventListener('click', () => setTimeout(() => top.classList.toggle('scrolled', nav.classList.contains('open') || window.scrollY > 40), 0));
  }

  /* Split slider headlines into words for the reveal */
  document.querySelectorAll('.s-copy .h1 [data-l]').forEach(span => {
    const words = span.textContent.trim().split(/\s+/);
    span.innerHTML = words.map((w, i) => `<span class="w"><span style="--d:${i}">${w}</span></span>`).join(' ');
  });

  /* Slider */
  const slider = document.querySelector('[data-slider]');
  if (slider) {
    const slides = [...slider.querySelectorAll('.slide')];
    const tabs = [...slider.querySelectorAll('.s-tabs button')];
    const DUR = 5000;
    let i = 0, timer = null, paused = false, held = false, stopped = false;
    slider.style.setProperty('--dur', DUR + 'ms');
    const go = n => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.setAttribute('aria-hidden', k !== i); s.inert = k !== i; });
      tabs.forEach((t, k) => {
        t.setAttribute('aria-selected', k === i);
        const bar = t.querySelector('.track i'); // restart progress animation
        if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      });
      schedule();
    };
    const schedule = () => { clearTimeout(timer); if (!paused && !reduce) timer = setTimeout(() => go(i + 1), DUR); };
    // pauses while the mouse or keyboard is on it; the pause button, or a tap on a phone, stops it until pressed again
    const pbtn = slider.querySelector('[data-pause]');
    const sync = () => { paused = held || stopped; slider.classList.toggle('paused', paused); if (paused) clearTimeout(timer); else schedule(); };
    const pause = p => { held = p; sync(); };
    const stop = p => {
      stopped = p;
      if (pbtn) { pbtn.setAttribute('aria-pressed', p); pbtn.classList.toggle('on', p); const sr = pbtn.querySelector('.sr'); if (sr) sr.textContent = p ? ({ uz: 'Davom ettirish', ru: 'Продолжить', en: 'Play slideshow' })[document.documentElement.lang] || 'Play slideshow' : ({ uz: 'Toʻxtatish', ru: 'Пауза', en: 'Pause slideshow' })[document.documentElement.lang] || 'Pause slideshow'; }
      sync();
    };
    if (pbtn) pbtn.addEventListener('click', e => { e.stopPropagation(); stop(!stopped); });
    slider.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !e.target.closest('[data-pause]')) stop(true); });
    tabs.forEach((t, k) => t.addEventListener('click', () => go(k)));
    slider.querySelector('[data-prev]')?.addEventListener('click', () => go(i - 1));
    slider.querySelector('[data-next]')?.addEventListener('click', () => go(i + 1));
    slider.addEventListener('mouseenter', () => pause(true));
    slider.addEventListener('mouseleave', () => pause(false));
    slider.addEventListener('focusin', () => pause(true));
    slider.addEventListener('focusout', e => { if (!slider.contains(e.relatedTarget)) pause(false); });
    slider.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });
    let x0 = null;
    slider.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
    });
    document.addEventListener('visibilitychange', () => document.hidden ? clearTimeout(timer) : schedule());
    go(0);
  }

  /* Give section content a staggered reveal */
  const AUTO = '.sec .head, .rows > li, .steps > li, .plans > .plan, .inc > li, .faq > details, .goals > .goal, .topicgrid > .topic, .formats > .format, .journey > .jcard, .founders > *, .word, .stepper, .split > *, .disclaimer, .tabs';
  document.querySelectorAll(AUTO).forEach(el => {
    if (el.closest('[data-reveal]') || el.hasAttribute('data-reveal')) return;
    el.setAttribute('data-reveal', '');
    const sibs = [...el.parentElement.children].filter(s => s.matches(AUTO));
    el.style.setProperty('--rd', Math.min(sibs.indexOf(el), 6));
  });

  /* News ticker: official travel and health updates */
  const tick = document.querySelector('[data-news]');
  if (tick) {
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const render = items => {
      if (!items || !items.length) return;
      const MON = {
        uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'],
        ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
        en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      };
      const html = items.map(n => {
        const d = n.date ? new Date(n.date) : null;
        const ds = d && !isNaN(d) ? ['uz', 'ru', 'en'].map(l => `<span data-l="${l}">${d.getUTCDate()} ${MON[l][d.getUTCMonth()]}</span>`).join('') : '';
        const icon = n.kind === 'health' ? 'heart' : 'plane';
        return `<a class="t-item" href="${esc(n.link)}" target="_blank" rel="noopener"><span class="t-ic"><svg class="ic" aria-hidden="true"><use href="#i-${icon}"/></svg></span><span class="t-src">${esc(n.src)}</span>${ds ? `<span class="t-date">${ds}</span>` : ''}<span class="t-title">${esc(n.title)}</span>${n.level ? `<span class="t-lvl l${n.level}">L${n.level}</span>` : ''}</a>`;
      }).join('');
      const track = tick.querySelector('.t-track');
      track.innerHTML = html + html.replace(/<a /g, '<a tabindex="-1" aria-hidden="true" ');
      tick.hidden = false;
      requestAnimationFrame(() => track.style.setProperty('--tdur', Math.max(40, track.scrollWidth / 2 / 70) + 's'));
    };
    fetch('/.netlify/functions/news').then(r => r.ok ? r.json() : Promise.reject())
      .then(d => render(d.items))
      .catch(() => { if (window.SHIFO_NEWS_SAMPLE) render(window.SHIFO_NEWS_SAMPLE.items); });
  }

  /* Abroad: travel status (U.S. State Department level + CDC health notices) */
  const trav = document.querySelector('[data-travel]');
  if (trav) {
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const T = {
      lvl: { uz: 'Daraja', ru: 'Уровень', en: 'Level' },
      st: {
        1: { uz: 'Odatiy ehtiyot choralari', ru: 'Обычные меры предосторожности', en: 'Exercise normal precautions' },
        2: { uz: 'Koʻproq ehtiyot boʻling', ru: 'Повышенная осторожность', en: 'Exercise increased caution' },
        3: { uz: 'Safarni qayta koʻrib chiqing', ru: 'Пересмотрите поездку', en: 'Reconsider travel' },
        4: { uz: 'Safar qilmang', ru: 'Не путешествуйте', en: 'Do not travel' }
      },
      mon: {
        uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
        ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
        en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      }
    };
    const three = f => ['uz', 'ru', 'en'].map(l => `<span data-l="${l}">${esc(f(l))}</span>`).join('');
    fetch('/.netlify/functions/travel').then(r => r.ok ? r.json() : Promise.reject()).then(d => {
      Object.entries(d.countries || {}).forEach(([key, c]) => {
        const card = trav.querySelector(`[data-tc="${key}"]`);
        const a = c && c.advisory;
        if (!card || !a || !(a.level >= 1 && a.level <= 4)) return;
        const lv = card.querySelector('[data-tlevel]');
        lv.className = 'tlevel l' + a.level;
        lv.innerHTML = three(l => `${T.lvl[l]} ${a.level}`);
        card.querySelector('[data-tstatus]').innerHTML = three(l => T.st[a.level][l]);
        const dt = a.date ? new Date(a.date) : null;
        if (dt && !isNaN(dt)) card.querySelector('[data-tdate]').innerHTML = three(l => `${dt.getUTCDate()} ${T.mon[l][dt.getUTCMonth()]} ${dt.getUTCFullYear()}`);
        if (/^https:\/\/travel\.state\.gov\//.test(a.link)) card.querySelector('[data-tlink]').href = a.link;
        if (d.healthChecked && c.health && c.health.length) {
          const h = c.health[0];
          const box = card.querySelector('[data-thealth]');
          box.classList.add('has');
          box.querySelector('span').innerHTML = `<a href="${esc(h.link)}" target="_blank" rel="noopener">${esc(h.title)} (CDC)</a>`;
        }
      });
    }).catch(() => {});
  }

  /* Scroll-driven steps (levels, routes, topics): the part you are reading lights up in the sticky list,
     and the line fills as you go. No clicks needed; clicking a step still jumps to it. */
  document.querySelectorAll('[data-scrolly]').forEach(box => {
    const links = [...box.querySelectorAll('.sc-rail a')], panels = [...box.querySelectorAll('.sc-panel')];
    const set = i => {
      links.forEach((a, k) => { a.toggleAttribute('aria-current', k === i); if (k === i) a.setAttribute('aria-current', 'step'); a.classList.toggle('done', k < i); });
      panels.forEach((p, k) => p.classList.toggle('on', k === i));
      box.style.setProperty('--p', panels.length > 1 ? i / (panels.length - 1) : 1);
      const a = links[i], rail = a && a.closest('ol');
      if (rail && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: a.offsetLeft - 16, behavior: reduce ? 'auto' : 'smooth' });
    };
    const pick = () => {
      const mid = innerHeight * .42;
      let best = 0;
      panels.forEach((p, k) => { if (p.getBoundingClientRect().top <= mid) best = k; });
      set(best);
    };
    let t = false;
    addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(() => { t = false; pick(); }); } }, { passive: true });
    addEventListener('resize', pick);
    links.forEach((a, k) => a.addEventListener('click', e => {
      e.preventDefault();
      const y = panels[k].getBoundingClientRect().top + scrollY - innerHeight * .3;
      scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }));
    pick();
  });

  /* Step lines on a path (Academy "path to nursing"): the line fills and the steps light up as you scroll past */
  document.querySelectorAll('.steps.flow').forEach(ol => {
    const lis = [...ol.children];
    const upd = () => {
      const r = ol.getBoundingClientRect(), start = innerHeight * .85, end = innerHeight * .35;
      const p = Math.max(0, Math.min(1, (start - r.top) / (start - end)));
      ol.style.setProperty('--p', p.toFixed(3));
      lis.forEach((li, k) => li.classList.toggle('lit', p >= (lis.length > 1 ? k / (lis.length - 1) : 0) - .001));
    };
    let t = false;
    addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(() => { t = false; upd(); }); } }, { passive: true });
    addEventListener('resize', upd); upd();
  });

  /* Reveal on scroll + counters */
  const count = el => {
    const end = parseFloat(el.dataset.count), suf = el.dataset.suffix || '', t0 = performance.now(), d = 1400;
    if (reduce) { el.textContent = end + suf; return; }
    const step = t => { const p = Math.min(1, (t - t0) / d); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suf; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const items = document.querySelectorAll('[data-reveal], [data-count]');
  if (!('IntersectionObserver' in window)) { items.forEach(el => { el.classList.add('in'); if (el.dataset.count) count(el); }); return; }
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add('in');
    if (en.target.dataset.count) count(en.target);
    io.unobserve(en.target);
  }), { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
  items.forEach(el => io.observe(el));
  /* A link to a section (#faq, academy#plans…) shows everything up to and around it at once,
     so nothing above the landing point is left invisible while the page jumps */
  const showTo = (id) => {
    let t = null; try { t = document.getElementById(typeof id === 'string' ? id : decodeURIComponent(location.hash.slice(1))); } catch (e) {}
    if (!t) return;
    const lim = t.getBoundingClientRect().bottom + innerHeight;
    items.forEach(el => { if (!el.classList.contains('in') && el.getBoundingClientRect().top < lim) { el.classList.add('in'); io.unobserve(el); if (el.dataset.count) count(el); } });
  };
  showTo();
  addEventListener('hashchange', showTo);
  // a button that jumps down the page shows its destination before the scroll starts, not after
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a) return;
    try { const u = new URL(a.href, location.href); if (u.pathname === location.pathname && u.hash.length > 1) showTo(decodeURIComponent(u.hash.slice(1))); } catch (err) {}
  }, true);
})();
