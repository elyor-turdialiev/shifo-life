/* Shifo Life site script.
   Fill in CONFIG before going live. Empty values are hidden on the page. */
const CONFIG = {
  phone: "",      // e.g. "+998 90 123 45 67"
  telegram: "",   // username without @, e.g. "shifolife"
  instagram: "shifolifetv",  // username without @ (Shifo Life TV)
  email: "shifolifeus@gmail.com",
  youtube: "https://www.youtube.com/@shifolifeuz",    // full URL of the Shifo Media channel
  podcast: ""     // full URL of the podcast (Spotify, Apple Podcasts…)
};

(function () {
  /* Links from Netlify Identity emails land on any page: send them to the login page */
  if (/(invite_token|recovery_token|confirmation_token)=/.test(location.hash) && !/\/login(\.html)?$/.test(location.pathname)) {
    location.replace((document.documentElement.dataset.root || '') + 'login.html' + location.hash); return;
  }
  const doc = document.documentElement;
  const LANGS = ['uz', 'ru', 'en'];

  /* ---------- Language ---------- */
  function setLang(l) {
    if (!LANGS.includes(l)) l = 'uz';
    doc.lang = l;
    try { localStorage.setItem('shifo-lang', l); } catch (e) {}
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
    document.querySelectorAll('[data-langs] .cur').forEach(c => c.textContent = l.toUpperCase());
    // Attributes and option labels that can't be hidden with CSS
    document.querySelectorAll('[data-uz]').forEach(el => {
      const v = el.getAttribute('data-' + l);
      if (v == null) return;
      if (el.tagName === 'OPTION' || el.hasAttribute('data-text')) el.textContent = v;
      else if ('placeholder' in el && el.tagName !== 'BUTTON') el.placeholder = v;
      else el.setAttribute('aria-label', v);
    });
    const t = document.body.getAttribute('data-title-' + l);
    if (t) document.title = t;
    const m = document.querySelector('.menu-btn');
    if (m) m.setAttribute('aria-label', { uz: 'Menyu', ru: 'Меню', en: 'Menu' }[l]);
  }
  document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
    if (b.tagName === 'A') { b.href = b.href.split('#')[0] + location.hash; try { localStorage.setItem('shifo-lang', b.dataset.lang); } catch (e) {} return; }
    setLang(b.dataset.lang);
    document.querySelectorAll('[data-langs]').forEach(d => { d.classList.remove('open'); d.querySelector('button').setAttribute('aria-expanded', false); });
  }));
  document.querySelectorAll('[data-langs] > button').forEach(t => t.addEventListener('click', e => {
    e.stopPropagation();
    const d = t.parentElement, open = d.classList.toggle('open');
    t.setAttribute('aria-expanded', open);
  }));
  document.addEventListener('click', e => {
    document.querySelectorAll('[data-langs].open').forEach(d => { if (!d.contains(e.target)) { d.classList.remove('open'); d.querySelector('button').setAttribute('aria-expanded', false); } });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('[data-langs].open').forEach(d => { d.classList.remove('open'); d.querySelector('button').setAttribute('aria-expanded', false); d.querySelector('button').focus(); });
  });
  setLang(doc.lang);

  /* ---------- Mobile menu ---------- */
  const btn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      nav.classList.remove('open'); btn.setAttribute('aria-expanded', false);
    }));
  }

  /* ---------- Tabs ---------- */
  document.querySelectorAll('[role="tablist"]').forEach(list => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', on);
        t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      });
      if (focus) tab.focus();
      list.dispatchEvent(new CustomEvent('tabchange', { detail: tabs.indexOf(tab) }));
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (dir) { e.preventDefault(); select(tabs[(i + dir + tabs.length) % tabs.length], true); }
      });
    });
    list._select = i => select(tabs[i]);
    /* On touch screens, swipe the open panel sideways to move to the next or previous tab */
    const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls'))).filter(Boolean);
    panels.forEach(p => onSwipe(p, dir => {
      const cur = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'), n = cur + dir;
      if (n < 0 || n >= tabs.length) return;
      select(tabs[n]);
      const np = document.getElementById(tabs[n].getAttribute('aria-controls'));
      if (np) { np.classList.remove('slide-l', 'slide-r'); void np.offsetWidth; np.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); }
      tabs[n].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }));
  });

  /* ---------- Stepper (tabs with Back / Next) ---------- */
  document.querySelectorAll('.stepper').forEach(st => {
    const list = st.querySelector('[role="tablist"]');
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    let cur = 0;
    const update = i => {
      cur = i;
      tabs.forEach((t, k) => t.classList.toggle('done', k < i));
      st.querySelectorAll('[data-step="prev"]').forEach(b => b.disabled = i === 0);
      st.querySelectorAll('[data-step="next"]').forEach(b => b.disabled = i === tabs.length - 1);
    };
    list.addEventListener('tabchange', e => update(e.detail));
    st.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
      const n = cur + (b.dataset.step === 'next' ? 1 : -1);
      if (n >= 0 && n < tabs.length) list._select(n);
    }));
    update(0);
  });

  /* ---------- Chapter bar: highlight the chapter in view ---------- */
  const bar = document.querySelector('.chapters');
  if (bar) {
    const links = [...bar.querySelectorAll('a[href^="#"]')];
    const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1)));
    let current = -1, ticking = false;
    const spy = () => {
      ticking = false;
      let idx = -1;
      secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= 170) idx = i; });
      if (idx === current) return;
      current = idx;
      links.forEach((a, i) => a.classList.toggle('active', i === idx));
      if (idx >= 0) {
        const a = links[idx], w = bar.querySelector('.wrap');
        w.scrollTo({ left: a.offsetLeft - w.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' });
      }
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    spy();
  }

  /* ---------- Channels from CONFIG ---------- */
  const T = {
    phone: { uz: 'Telefon', ru: 'Телефон', en: 'Phone' },
    email: { uz: 'Email', ru: 'Email', en: 'Email' }
  };
  document.querySelectorAll('[data-channels]').forEach(ul => {
    const add = (label, text, href) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      if (typeof label === 'string') b.textContent = label;
      else LANGS.forEach(l => { const s = document.createElement('span'); s.dataset.l = l; s.textContent = label[l]; b.appendChild(s); });
      const a = document.createElement('a');
      a.textContent = text; a.href = href; a.target = '_blank'; a.rel = 'noopener';
      li.append(b, a); ul.appendChild(li);
    };
    if (CONFIG.phone) add(T.phone, CONFIG.phone, 'tel:' + CONFIG.phone.replace(/\s/g, ''));
    if (CONFIG.telegram) add('Telegram', '@' + CONFIG.telegram, 'https://t.me/' + CONFIG.telegram);
    if (CONFIG.instagram) add('Instagram', '@' + CONFIG.instagram, 'https://instagram.com/' + CONFIG.instagram);
    if (CONFIG.email) add(T.email, CONFIG.email, 'mailto:' + CONFIG.email);
    if (!ul.children.length) ul.hidden = true;
  });
  document.querySelectorAll('[data-media-links]').forEach(box => {
    const link = (label, href) => {
      const a = document.createElement('a');
      a.className = 'btn btn-w'; a.href = href; a.target = '_blank'; a.rel = 'noopener';
      LANGS.forEach(l => { const s = document.createElement('span'); s.dataset.l = l; s.textContent = label[l]; a.appendChild(s); });
      box.appendChild(a);
    };
    if (CONFIG.youtube) link({ uz: 'YouTube’da koʻrish', ru: 'Смотреть на YouTube', en: 'Watch on YouTube' }, CONFIG.youtube);
    if (CONFIG.podcast) link({ uz: 'Podkastni tinglash', ru: 'Слушать подкаст', en: 'Listen to the podcast' }, CONFIG.podcast);
    if (CONFIG.telegram) link({ uz: 'Telegram kanal', ru: 'Telegram-канал', en: 'Telegram channel' }, 'https://t.me/' + CONFIG.telegram);
    if (CONFIG.instagram) link({ uz: 'Shifo Life TV · Instagram', ru: 'Shifo Life TV · Instagram', en: 'Shifo Life TV on Instagram' }, 'https://instagram.com/' + CONFIG.instagram);
    if (!box.children.length) box.hidden = true;
    else document.querySelectorAll('[data-media-empty]').forEach(e => e.hidden = true);
  });

  /* ---------- YouTube: show a picture first, load the player only when pressed ---------- */
  document.querySelectorAll('[data-yt]').forEach(box => {
    const b = box.querySelector('.yt-play'); if (!b) return;
    b.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + box.dataset.yt + '?autoplay=1&rel=0';
      f.title = b.getAttribute('aria-label') || 'YouTube'; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
      b.replaceWith(f);
    });
  });

  /* ---------- Academy: published student reviews (the section stays hidden until there are some) ---------- */
  document.querySelectorAll('[data-reviews]').forEach(sec => {
    fetch('/api/academy?action=reviews').then(r => r.ok ? r.json() : null).then(d => {
      const list = d && d.reviews || [];
      if (!list.length) return;
      const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const stars = n => '<span class="stars" aria-label="' + n + '/5">' + [1, 2, 3, 4, 5].map(i => '<i class="' + (i <= n ? 'on' : '') + '">★</i>').join('') + '</span>';
      const avg = list.reduce((a, r) => a + r.stars, 0) / list.length;
      sec.querySelector('[data-rv-sum]').innerHTML = '<b>' + avg.toFixed(1) + '</b>' + stars(Math.round(avg)) + '<span>' + list.length + '</span>';
      // a photo shows when photos/review-<name>.jpg exists (e.g. review-madina-k.jpg); otherwise the initials
      const slug = n => String(n).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const ini = n => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
      sec.querySelector('[data-rv-list]').innerHTML = list.slice(0, 9).map(r => '<figure class="rv">' + stars(r.stars) + '<blockquote>' + esc(r.text) + '</blockquote><figcaption><span class="rv-av" aria-hidden="true">' + esc(ini(r.name)) + '<img src="' + (doc.dataset.root || '') + 'photos/review-' + slug(r.name) + '.jpg" alt="" loading="lazy" onerror="this.remove()"></span><span><b>' + esc(r.name) + '</b>' + (r.level ? '<small>Medical English · ' + esc(r.level) + '</small>' : '') + '</span></figcaption></figure>').join('');
      sec.hidden = false;
    }).catch(() => {});
  });

  /* ---------- Application forms (Academy, Abroad, Contact) ---------- */
  // Old links (Instagram, bookmarks) pointed every field at contact.html#<field>; send them to the field's own form.
  if (document.querySelector('form[name="contact"]')) {
    const h = location.hash.slice(1);
    const go = h === 'clinic' ? 'book.html' : h === 'abroad' ? 'abroad.html#apply'
      : h === 'academy' ? 'academy.html#apply' : /^academy-/.test(h) ? 'academy.html#apply-' + h.slice(8) : '';
    if (go) { location.replace(go); return; }
  }
  const pick = (form, name, value) => {
    const sel = form.querySelector('select[name="' + name + '"]');
    if (sel) { const ok = [...sel.options].some(o => o.value === value); if (ok || value === '') sel.value = value; return ok; }
    const r = form.querySelector('input[type="radio"][name="' + name + '"][value="' + value + '"]');
    if (r) r.checked = true;
    return !!r;
  };
  const fromHash = () => {
    const h = location.hash.slice(1);
    const apply = document.getElementById('apply');
    const m = h.match(/^apply-(.+)$/);
    if (m && apply) {
      const f = apply.querySelector('form.lead-form');
      if (f && pick(f, 'plan', m[1])) apply.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    const c = document.querySelector('form[name="contact"]');
    if (c) pick(c, 'topic', { media: 'media', 'media-guest': 'guest', other: 'other' }[h] || '');
  };
  fromHash();
  window.addEventListener('hashchange', fromHash);
  // A plan's button opens a booking sheet right there: the Apply form moves into it with that plan chosen,
  // and goes back to its place on the page when the sheet closes. Without <dialog> the link scrolls to the form.
  const sheet = document.getElementById('apply-sheet');
  const home = document.querySelector('#apply .formcard');
  const aform = home && home.querySelector('form.lead-form');
  if (sheet && aform && typeof sheet.showModal === 'function') {
    const slot = sheet.querySelector('[data-sheet-slot]');
    const openSheet = a => {
      const card = a.closest('.plan') || (a.dataset.plan === 'club' && document.querySelector('[data-sheet-card]'));   // the phone bar has no plan: the sheet then shows the plan choice
      if (card) pick(aform, 'plan', a.dataset.plan);
      /* a group card also picks "In a group" and its level, so the lead lands in Group classes with B1 or B2 */
      pick(aform, 'format', a.dataset.format || 'one');
      if (aform.elements.level) aform.elements.level.value = a.dataset.level || '';
      sheet.querySelector('[data-sheet-name]').textContent = card ? card.querySelector('h3').textContent : 'Shifo Academy';
      const pr = card && (card.querySelector('.price') || (card.closest('.club-wrap') && card.closest('.club-wrap').querySelector('.price')));
      sheet.querySelector('[data-sheet-price]').textContent = pr ? pr.innerText.replace(/\s+/g, ' ').trim() : '';
      sheet.querySelector('[data-sheet-change]').hidden = !card;
      aform.querySelector('.form-msg').className = 'form-msg';
      aform.classList.toggle('in-sheet', !!card); aform.classList.add('sheeted'); slot.appendChild(aform);
      sheet.showModal(); document.documentElement.classList.add('sheet-open');
      setTimeout(() => aform.elements.first.focus({ preventScroll: true }), 60);
    };
    sheet.addEventListener('close', () => { aform.classList.remove('in-sheet', 'sheeted'); home.appendChild(aform); document.documentElement.classList.remove('sheet-open'); });
    sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
    sheet.querySelector('[data-sheet-close]').addEventListener('click', () => sheet.close());
    sheet.querySelector('[data-sheet-change]').addEventListener('click', () => {
      pick(aform, 'plan', ''); if (aform.elements.level) aform.elements.level.value = ''; sheet.close();
      document.getElementById('apply').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    document.querySelectorAll('a[data-plan]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); openSheet(a); }));
  } else {
    document.querySelectorAll('a[href^="#apply-"]').forEach(a => a.addEventListener('click', e => {
      if (location.hash === a.getAttribute('href')) { e.preventDefault(); fromHash(); }
    }));
  }

  // Phone: a small sticky booking bar once its start section is on screen, hidden again while the form is
  document.querySelectorAll('[data-mbar]').forEach(bar => {
    const start = document.getElementById(bar.dataset.start) || document.querySelector('main section, section'), stop = document.getElementById(bar.dataset.stop);
    if (!start || !('IntersectionObserver' in window)) return;
    let past = false, atForm = false;
    const sync = () => { bar.hidden = !(past && !atForm); };
    new IntersectionObserver(([e]) => { past = bar.dataset.start ? (e.isIntersecting || e.boundingClientRect.top < 0) : (!e.isIntersecting && e.boundingClientRect.top < 0); sync(); }).observe(start);
    if (stop) new IntersectionObserver(([e]) => { atForm = e.isIntersecting; sync(); }).observe(stop);
  });

  const M = {
    need: { uz: 'Toʻldiring: ', ru: 'Заполните: ', en: 'Please add: ' },
    ok: { uz: 'Arizangiz yuborildi. Tez orada siz bilan bogʻlanamiz.', ru: 'Заявка отправлена. Мы скоро с вами свяжемся.', en: 'Sent. We will contact you soon.' },
    err: { uz: 'Yuborilmadi. Internetni tekshirib, qayta urinib koʻring.', ru: 'Не отправлено. Проверьте интернет и попробуйте ещё раз.', en: 'Not sent. Check your connection and try again.' }
  };
  const FIELD = {
    first: { uz: 'ismingiz', ru: 'ваше имя', en: 'your name' },
    last: { uz: 'familiya', ru: 'фамилию', en: 'last name' },
    email: { uz: 'toʻgʻri email', ru: 'правильный email', en: 'a valid email' },
    phone: { uz: 'telefon raqami (kod bilan, masalan +998)', ru: 'номер телефона (с кодом, например +998)', en: 'a phone number with its country code (e.g. +998)' },
    contact: { uz: 'bogʻlanish usuli', ru: 'способ связи', en: 'how we should contact you' },
    plan: { uz: 'sizni nima qiziqtirishi', ru: 'что вас интересует', en: 'what you’re interested in' },
    need: { uz: 'sizni nima qiziqtirishi', ru: 'что вас интересует', en: 'what you’re interested in' },
    reach: { uz: 'telefon yoki email', ru: 'телефон или email', en: 'a phone number or email' },
    usphone: { uz: 'AQSh telefon raqami (+1 va 10 ta raqam) yoki “AQSh raqamingiz yoʻqmi?” tugmasi', ru: 'номер телефона в США (+1 и 10 цифр) или кнопку «Нет номера в США?»', en: 'a US phone number (+1 and 10 digits), or tap “No US number?”' },
    altphone: { uz: 'bogʻlanish usuli va telefon raqami', ru: 'способ связи и номер телефона', en: 'how to reach you and your phone number' },
    consent: { uz: 'maxfiylik siyosatiga rozilik', ru: 'согласие с политикой конфиденциальности', en: 'your agreement to the privacy policy' }
  };
  // Where this visitor came from: ad tags (utm_…) on the first page of the visit, else the site that linked here
  const leadSource = () => {
    try {
      let s = sessionStorage.getItem('shifo-src');
      const q = new URLSearchParams(location.search), tags = ['utm_source', 'utm_medium', 'utm_campaign'].map(k => q.get(k)).filter(Boolean);
      if (s == null || tags.length) {   // the first page of the visit, or any page reached from a tagged ad
        let ref = '';
        try { const r = new URL(document.referrer); if (r.host && r.host !== location.host) ref = r.host.replace(/^www\./, ''); } catch (e) {}
        s = (tags.length ? tags.join(' / ') : ref || 'direct').slice(0, 120);
        sessionStorage.setItem('shifo-src', s);
      }
      return s;
    } catch (e) { return ''; }
  };
  leadSource();
  const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
  // What the person sees after sending: their name, and when and how we reply
  const DONE = {
    thanks: { uz: 'Rahmat, {name}!', ru: 'Спасибо, {name}!', en: 'Thank you, {name}!' },
    telegram: { uz: '24 soat ichida Telegram orqali yozamiz.', ru: 'Мы напишем вам в Telegram в течение 24 часов.', en: 'We’ll message you on Telegram within 24 hours.' },
    whatsapp: { uz: '24 soat ichida WhatsApp orqali yozamiz.', ru: 'Мы напишем вам в WhatsApp в течение 24 часов.', en: 'We’ll message you on WhatsApp within 24 hours.' },
    call: { uz: '24 soat ichida qoʻngʻiroq qilamiz.', ru: 'Мы позвоним вам в течение 24 часов.', en: 'We’ll call you within 24 hours.' },
    email: { uz: '24 soat ichida email orqali javob beramiz.', ru: 'Мы ответим вам по email в течение 24 часов.', en: 'We’ll email you within 24 hours.' },
    any: { uz: '24 soat ichida siz bilan bogʻlanamiz.', ru: 'Мы свяжемся с вами в течение 24 часов.', en: 'We’ll get in touch within 24 hours.' }
  };
  document.querySelectorAll('form.lead-form').forEach(form => {
    const msg = form.querySelector('.form-msg'), el = form.elements;
    const say = (text, cls) => { msg.textContent = text; msg.className = 'form-msg ' + cls; };
    const show = (k, cls) => say(M[k][doc.lang] || M[k].en, cls);
    // Telegram chosen: offer the (optional) username field
    const tg = form.querySelector('.tg-user');
    const syncTg = () => { if (tg) tg.hidden = !(el.contact && el.contact.value === 'telegram'); };
    form.addEventListener('change', e => { if (e.target.name === 'contact') { syncTg(); e.target.closest('fieldset').classList.remove('bad'); } if (e.target.name === 'consent') e.target.closest('.consent').classList.remove('bad'); });
    const again = form.querySelector('.form-again'), done = form.querySelector('.form-done');
    if (again) again.addEventListener('click', () => { form.classList.remove('done'); done.hidden = true; again.hidden = true; msg.className = 'form-msg'; msg.textContent = ''; el.first.focus(); });
    form.addEventListener('change', e => { if (e.target.tagName === 'SELECT' && e.target.classList.contains('bad')) { e.target.classList.remove('bad'); e.target.removeAttribute('aria-invalid'); } });
    form.addEventListener('input', e => { if (e.target.classList.contains('bad')) { e.target.classList.remove('bad'); e.target.removeAttribute('aria-invalid'); } });
    syncTg();
    const problems = () => {
      const out = [], v = k => (el[k] ? el[k].value : '').trim();
      const phone = v('phone'), digits = phone.replace(/\D/g, ''), how = el.contact ? el.contact.value : '';
      if (!v('first')) out.push('first');
      if ((el.email.required || v('email') || how === 'email') && !EMAIL.test(v('email'))) out.push('email');
      if (form.dataset.alt === '1') { if (digits.length < 8 || digits.length > 15 || !how) out.push('altphone'); }
      else if (el.phone.required && !(digits.length === 10 || (digits.length === 11 && digits[0] === '1'))) out.push('usphone');
      if (!el.phone.required && !el.email.required && !phone && !v('email')) out.push('reach');
      if (el.need && el.need.required && !el.need.value) out.push('need');
      if (el.plan && el.plan.required && !el.plan.value) out.push('plan');
      if (el.consent && !el.consent.checked) out.push('consent');
      return out;
    };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      form.querySelectorAll('.bad').forEach(x => { x.classList.remove('bad'); x.removeAttribute('aria-invalid'); });
      const bad = problems();
      if (bad.length) {
        bad.forEach(k => { const f = k === 'contact' ? form.querySelector('[data-f="contact"]') : k === 'consent' ? el.consent.closest('.consent') : k === 'reach' || k === 'usphone' ? el.phone : k === 'altphone' ? form.querySelector('[data-alt]') : el[k]; f.classList.add('bad'); if (k !== 'contact' && k !== 'consent') f.setAttribute('aria-invalid', 'true'); });
        if (bad.includes('plan') && form.classList.contains('in-sheet')) form.classList.remove('in-sheet');
        say((M.need[doc.lang] || M.need.en) + bad.map(k => FIELD[k][doc.lang] || FIELD[k].en).join(', ') + '.', 'err');
        const first = bad[0] === 'contact' ? form.querySelector('[data-f="contact"] input') : bad[0] === 'consent' ? el.consent : bad[0] === 'reach' || bad[0] === 'usphone' ? el.phone : bad[0] === 'altphone' ? form.querySelector('[data-no-us]') : el[bad[0]];
        first.focus();
        return;
      }
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true; msg.className = 'form-msg';
      try {
        form.querySelector('input[name="name"]').value = (el.first.value.trim() + ' ' + (el.last ? el.last.value.trim() : '')).trim();   // full name, for the email Netlify sends the team
        if (el.page) el.page.value = location.pathname;
        if (el.from) el.from.value = leadSource();
        if (form.dataset.alt !== '1' && el.phone && el.phone.required) { const d = el.phone.value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); el.phone.value = `+1 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; }
        const who = el.first.value.trim(), how = el.contact ? el.contact.value : '';
        const fd = new FormData(form);
        const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fd).toString() });
        if (!res.ok) throw new Error(res.status);
        // keep the chosen options visible; clear only what was typed
        form.querySelectorAll('input:not([type="radio"]):not([type="hidden"]):not([type="checkbox"]), textarea').forEach(x => { x.value = ''; });
        if (el.consent) el.consent.checked = false;
        if (done) {
          const h = done.querySelector('[data-done-h]'), pr = done.querySelector('[data-done-p]');
          if (h && who) h.textContent = (DONE.thanks[doc.lang] || DONE.thanks.en).replace('{name}', who);
          if (pr) pr.textContent = (DONE[how] || DONE.any)[doc.lang] || (DONE[how] || DONE.any).en;
          form.classList.add('done'); done.hidden = false; again.hidden = false; form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } else show('ok', 'ok');
      } catch (err) { show('err', 'err'); }
      finally { submit.disabled = false; }
    });
  });

  /* ---------- Photos that cross-fade; the About story swaps its photo as you read ---------- */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROTS = new Set();
  const step = (r, d = 1) => {
    const imgs = [...r.querySelectorAll(':scope > picture')], dots = [...r.querySelectorAll('.rot-dots i')];
    if (imgs.length < 2) return;
    const i = imgs.findIndex(x => x.classList.contains('on')), n = (i + d + imgs.length) % imgs.length;
    imgs[i].classList.remove('on'); imgs[n].classList.add('on');
    dots.forEach((d, k) => d.classList.toggle('on', k === n));
    const cap = r.querySelector('.rot-cap');
    if (cap) { cap.classList.add('swap'); setTimeout(() => { cap.textContent = imgs[n].getAttribute('data-cap-' + doc.lang) || imgs[n].getAttribute('data-cap-en') || ''; cap.classList.remove('swap'); }, 400); }
    const after = imgs[(n + 1) % imgs.length].querySelector('img'); if (after.loading === 'lazy') after.loading = 'eager';   // load the next one early
  };
  document.querySelectorAll('[data-rot]').forEach(r => {
    const d = r.querySelector('.rot-dots i'); if (d) d.classList.add('on');
    onSwipe(r, dir => { r._held = Date.now(); step(r, dir); });   // swipe through the photos; the slideshow waits a little after
  });
  if ('IntersectionObserver' in window) {
    const seen = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? ROTS.add(e.target) : ROTS.delete(e.target)), { threshold: .3 });
    document.querySelectorAll('[data-rot]').forEach(r => seen.observe(r));
    // the sticky frame is hidden to the observer's eyes (aria only), so track the shown one directly
    if (!still) setInterval(() => {
      if (document.hidden) return;
      ROTS.forEach(r => { if (r._held && Date.now() - r._held < 8000) return; if (!r.closest('.story-frame') || r.classList.contains('show')) step(r); });
    }, 3600);
  }

  /* About story: the chapter nearest the middle of the screen is the one shown in the photo */
  const story = document.querySelector('.story');
  if (story) {
    const shots = story.querySelectorAll('.story-frame > .rot'), chs = [...story.querySelectorAll('.story-ch')];
    let cur = -1;
    const show = n => {
      if (n === cur) return; cur = n;
      chs.forEach((c, k) => c.classList.toggle('on', k === n));
      shots.forEach((r, k) => { r.classList.toggle('show', k === n); if (Math.abs(k - n) <= 1) r.querySelectorAll('img').forEach(im => { im.loading = 'eager'; }); });
    };
    const at = () => {
      const mid = innerHeight / 2;
      let best = 0, d = Infinity;
      chs.forEach((c, k) => { const r = c.getBoundingClientRect(), x = Math.abs(r.top + r.height / 2 - mid); if (x < d) { d = x; best = k; } });
      show(best);
    };
    let tick = false;
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; at(); }); } }, { passive: true });
    addEventListener('resize', at); at();
  }

  /* How-it-works steps: the line draws across and the steps appear one by one */
  const stepLists = document.querySelectorAll('.steps');
  if (stepLists.length && 'IntersectionObserver' in window && !still) {
    doc.classList.add('anim-steps');
    const so = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); so.unobserve(e.target); } }), { threshold: .35 });
    stepLists.forEach(l => so.observe(l));
  }

  const y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();

/* Course topics: "Show all 12" on phones */
document.querySelectorAll('[data-wk-more]').forEach(b => b.addEventListener('click', () => {
  const ol = b.previousElementSibling, open = ol.classList.toggle('open');
  b.setAttribute('aria-expanded', open); b.hidden = open;
}));
/* Steps section: dark from 19:00 to 06:00 local time */
document.querySelectorAll('[data-daynight]').forEach(s => {
  const h = new Date().getHours(); s.classList.toggle('dark', h >= 19 || h < 6);
});
/* Pink light that trails the mouse, like a soft spotlight. Off on touch screens and with reduced motion. */
(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.body.classList.contains('app')) return;
  const g = document.createElement('div'); g.className = 'glow'; g.setAttribute('aria-hidden', 'true'); document.body.appendChild(g);
  let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, run = false;
  const step = () => {
    x += (tx - x) * .12; y += (ty - y) * .12;
    g.style.transform = `translate3d(${x}px,${y}px,0)`;
    if (Math.abs(tx - x) + Math.abs(ty - y) > .3) requestAnimationFrame(step); else run = false;
  };
  addEventListener('pointermove', e => {
    tx = e.clientX; ty = e.clientY; g.classList.add('on');
    const el = document.elementFromPoint(tx, ty);
    g.classList.toggle('hot', !!(el && el.closest('a,button,.format,.plan,select,input,textarea')));
    g.classList.toggle('screen', !!(el && el.closest('.dark,.format,.slider,.plan.hot,.sec.dark,footer')));
    if (!run) { run = true; requestAnimationFrame(step); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => g.classList.remove('on'));
})();

/* Album covers are dealt out the first time the card comes into view */
(() => {
  const els = document.querySelectorAll('[data-deal]'); if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('dealt')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('dealt'); io.unobserve(e.target); } }), { threshold: .4 });
  els.forEach(e => io.observe(e));
})();

/* Sideways swipe on touch screens: fn(+1) for a swipe to the left (next), fn(-1) for a swipe to the right (previous) */
function onSwipe(el, fn) {
  let x0 = null, y0 = 0, t0 = 0;
  el.addEventListener('touchstart', e => { if (e.touches.length !== 1) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
  el.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4 && Date.now() - t0 < 800) fn(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* Plan cards on phones: dots under the row show which card you are on; tap a dot to jump */
document.querySelectorAll('[data-snap], .rows, .topicgrid, .journey, .goals, .team').forEach(row => {
  const cards = [...row.children]; if (cards.length < 2) return;
  const dots = document.createElement('div'); dots.className = 'snap-dots'; dots.setAttribute('aria-hidden', 'true');
  cards.forEach((c, i) => { const b = document.createElement('i'); b.addEventListener('click', () => row.scrollTo({ left: c.offsetLeft - (row.clientWidth - c.clientWidth) / 2, behavior: 'smooth' })); dots.appendChild(b); });
  row.after(dots);
  const mark = () => {
    const mid = row.scrollLeft + row.clientWidth / 2;
    let best = 0, bd = 1e9; cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.clientWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === best));
  };
  row.addEventListener('scroll', () => requestAnimationFrame(mark), { passive: true }); mark();
});

// Speaking club times: set in one time zone (data-club-tz, New York by default; Tashkent on older markup);
// the other city and the visitor's own time are worked out for the next session, so summer time is handled
document.querySelectorAll('[data-club-day]').forEach(el => {
  try {
    const tz = el.dataset.clubTz || 'Asia/Tashkent', day = +el.dataset.clubDay, [hh, mm] = el.dataset.clubAt.split(':').map(Number), now = Date.now();
    const parts = (t, z) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
    const off = (t, z) => { const p = parts(t, z); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / 60000) * 60000; };
    const WD = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    let t = 0;
    for (let k = -1; k < 8 && !t; k++) {
      const p = parts(now + k * 864e5, tz);
      if (WD[p.weekday] !== day) continue;
      const g = Date.UTC(+p.year, +p.month - 1, +p.day, hh, mm), x = g - off(g - off(g, tz), tz);
      if (x + 90 * 60000 > now) t = x;
    }
    if (!t) return;
    const lang = document.documentElement.lang || 'en', loc = { uz: 'uz-Latn-UZ', ru: 'ru-RU', en: 'en-US' }[lang] || 'en-US';
    const hm = z => new Date(t).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', timeZone: z });
    const ny = el.querySelector('[data-ny]'), tk = el.querySelector('[data-tk]');
    if (ny) ny.textContent = hm('America/New_York');
    if (tk) tk.textContent = hm('Asia/Tashkent');
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (here && here !== 'Asia/Tashkent' && here !== 'America/New_York') {
      const you = el.querySelector('[data-you]'), wdn = new Date(t).toLocaleDateString('en-US', { weekday: 'short', timeZone: here });
      const wd = lang === 'uz' ? { Mon: 'dushanba', Tue: 'seshanba', Wed: 'chorshanba', Thu: 'payshanba', Fri: 'juma', Sat: 'shanba', Sun: 'yakshanba' }[wdn] : new Date(t).toLocaleDateString(loc, { weekday: 'long', timeZone: here });
      you.textContent = ({ uz: 'Sizning vaqtingiz: ', ru: 'По вашему времени: ', en: 'Your time: ' }[lang] || 'Your time: ') + wd + ', ' + hm(here); you.hidden = false;
    }
  } catch (e) {}
});


// "No US number?": a small window asks how to reach them and for their number with its country code
(() => {
  const forms = document.querySelectorAll('form.lead-form [data-no-us]');
  if (!forms.length) return;
  const lang = document.documentElement.lang || 'en', t = o => o[lang] || o.en;
  const TX = {
    h: { uz: 'AQSh raqamingiz yoʻqmi? Muammo emas', ru: 'Нет номера в США? Не страшно', en: 'No US number? No problem' },
    p: { uz: 'Siz bilan qanday bogʻlanaylik? Raqamni davlat kodi bilan yozing.', ru: 'Как с вами связаться? Укажите номер с кодом страны.', en: 'How should we reach you? Enter your number with its country code.' },
    how: { uz: 'Bogʻlanish usuli', ru: 'Способ связи', en: 'Contact me by' },
    call: { uz: 'Qoʻngʻiroq', ru: 'Звонок', en: 'Phone call' },
    ph: { uz: 'Telefon raqami', ru: 'Номер телефона', en: 'Phone number' },
    save: { uz: 'Saqlash', ru: 'Сохранить', en: 'Save' }, cancel: { uz: 'Bekor qilish', ru: 'Отмена', en: 'Cancel' },
    err: { uz: 'Usulni tanlang va raqamni davlat kodi bilan yozing (masalan +998).', ru: 'Выберите способ и укажите номер с кодом страны (например +998).', en: 'Choose a way and enter the number with its country code (e.g. +998).' },
    chip: { uz: 'orqali', ru: '·', en: '·' }, change: { uz: 'Oʻzgartirish', ru: 'Изменить', en: 'Change' }, back: { uz: 'AQSh raqamini yozaman', ru: 'Укажу номер в США', en: 'Use a US number' }
  };
  const M = { whatsapp: 'WhatsApp', telegram: 'Telegram', call: t(TX.call) };
  const dlg = document.createElement('dialog');
  dlg.className = 'nous-dlg';
  dlg.innerHTML = `<form method="dialog" class="nous-form" novalidate>
    <h3>${t(TX.h)}</h3><p class="muted">${t(TX.p)}</p>
    <p class="nous-l">${t(TX.how)}</p>
    <div class="nous-opts">${Object.entries(M).map(([k, v], i) => `<label><input type="radio" name="how" value="${k}"${i ? '' : ' checked'}><span>${v}</span></label>`).join('')}</div>
    <label class="nous-l">${t(TX.ph)}<input name="ph" type="tel" inputmode="tel" autocomplete="tel" maxlength="40" placeholder="+998 90 123 45 67"></label>
    <p class="nous-err" hidden>${t(TX.err)}</p>
    <div class="nous-btns"><button type="button" class="btn btn-s" data-x>${t(TX.cancel)}</button><button type="submit" class="btn btn-p">${t(TX.save)}</button></div>
  </form>`;
  document.body.appendChild(dlg);
  let cur = null;
  const df = dlg.querySelector('form'), err = dlg.querySelector('.nous-err');
  const open = f => {
    cur = f; err.hidden = true;
    df.ph.value = f.dataset.alt === '1' ? f.phone.value : '';
    const how = f.dataset.alt === '1' ? f.contact.value : 'whatsapp';
    df.querySelectorAll('input[name=how]').forEach(r => { r.checked = r.value === how; });
    dlg.showModal(); setTimeout(() => df.ph.focus(), 30);
  };
  const setAlt = (f, how, num) => {
    const us = f.querySelector('[data-us-field]'), chip = f.querySelector('[data-alt]'), btn = f.querySelector('[data-no-us]');
    if (how) {
      f.dataset.alt = '1'; f.contact.value = how; f.phone.value = num; f.phone.required = false; us.hidden = true;
      chip.innerHTML = `<span>${M[how]} ${t(TX.chip)} <b></b></span> <button type="button" class="link" data-alt-edit>${t(TX.change)}</button>`;
      chip.querySelector('b').textContent = num; chip.hidden = false; chip.classList.remove('bad');
      const m = f.querySelector('.form-msg'); if (m) { m.textContent = ''; m.className = 'form-msg'; }
      btn.textContent = t(TX.back);
      chip.querySelector('[data-alt-edit]').addEventListener('click', () => open(f));
    } else {
      delete f.dataset.alt; f.contact.value = ''; f.phone.value = ''; f.phone.required = true; us.hidden = false; chip.hidden = true;
      btn.textContent = { uz: 'AQSh raqamingiz yoʻqmi?', ru: 'Нет номера в США?', en: 'No US number?' }[lang] || 'No US number?';
    }
  };
  forms.forEach(b => b.addEventListener('click', () => { const f = b.closest('form'); if (f.dataset.alt === '1') { setAlt(f, '', ''); f.phone.focus(); } else open(f); }));
  dlg.querySelector('[data-x]').addEventListener('click', () => dlg.close());
  df.addEventListener('submit', e => {
    const how = (df.querySelector('input[name=how]:checked') || {}).value, num = df.ph.value.trim(), d = num.replace(/\D/g, '');
    if (!how || d.length < 8 || d.length > 15 || !/^\s*(\+|00)/.test(num)) { e.preventDefault(); err.hidden = false; df.ph.focus(); return; }
    setAlt(cur, how, num.replace(/^\s*00/, '+'));
  });
  // a sent form starts again with the US number
  document.querySelectorAll('form.lead-form .form-again').forEach(b => b.addEventListener('click', () => setAlt(b.closest('form'), '', '')));
})();

/* the login page wakes the platform's functions, so the teacher area opens without the first-call wait */
if (/\/login(\.html)?$/.test(location.pathname)) { ['/api/academy?action=ping', '/.netlify/functions/students?warm=1'].forEach(u => fetch(u, { cache: 'no-store' }).catch(() => {})); }
