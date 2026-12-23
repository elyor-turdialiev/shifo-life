/* Shifo Academy — live login and student/teacher areas (Netlify Identity).
   Talks to the site's own Identity endpoint at /.netlify/identity and the
   functions at /.netlify/functions/course and /.netlify/functions/students. */
(function () {
  const API = '/.netlify/identity';
  const KEY = 'shifo-auth';
  const page = document.body.dataset.page;
  const doc = document.documentElement;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (uz, ru, en) => `<span data-l="uz">${uz}</span><span data-l="ru">${ru}</span><span data-l="en">${en}</span>`;
  const T = (uz, ru, en) => ({ uz, ru, en })[document.documentElement.lang] || en;   // plain text, for <option>
  const I = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  /* phone: tab rows scroll sideways; keep the selected tab in view */
  let tabFix = 0;
  new MutationObserver(() => { cancelAnimationFrame(tabFix); tabFix = requestAnimationFrame(() => document.querySelectorAll('.mini-tabs').forEach(t => {
    if (t.scrollWidth <= t.clientWidth + 2) return; const b = t.querySelector('[aria-selected="true"]'); if (!b) return;
    const want = b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2; if (Math.abs(t.scrollLeft - want) > 4 && !t._user) t.scrollLeft = want;
  })); }).observe(document.documentElement, { childList: true, subtree: true });
  let TNAME = {};   // teacher id -> the name used in the CRM (a login's own name can differ, e.g. "Khuma")
  const tnm = t => (t && (TNAME[t.id] || t.name)) || '';
  /* on a phone, a table marked tbl-cards shows each row as a card: every cell gets its column's name */
  const cardify = root => root.querySelectorAll('table.tbl-cards').forEach(t => { const hs = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim() ? th.innerHTML : ''); t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (td.hasAttribute('colspan') || td.querySelector(':scope > .cl')) return; if (td.textContent.trim() === '—') td.classList.add('nil'); if (hs[i] && i) td.innerHTML = `<span class="cl">${hs[i]}</span><span class="cv">${td.innerHTML}</span>`; })); });
  let ME_ID = '';   // the logged-in person: their own name is not repeated on their lessons
  const toast = html => { const t = document.getElementById('toast'); if (!t) return; t.innerHTML = html; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3500); };

  /* ---------- session storage ---------- */
  const store = {
    read() { try { return JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } },
    write(s, remember) {
      try {
        const keep = remember === undefined ? !!localStorage.getItem(KEY) : remember;
        localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
        (keep ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(s));
      } catch (e) {}
    },
    clear() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {} }
  };
  const saveTokens = (t, remember) => store.write({ access: t.access_token, refresh: t.refresh_token, exp: Date.now() + (t.expires_in || 3600) * 1000 }, remember);

  /* ---------- Identity API ---------- */
  async function req(path, opts = {}) {
    const res = await fetch(API + path, opts);
    let body = null; try { body = await res.json(); } catch (e) {}
    if (!res.ok) { const err = new Error((body && (body.error_description || body.msg || body.error)) || res.statusText); err.status = res.status; throw err; }
    return body;
  }
  const form = o => new URLSearchParams(o).toString();
  const auth = {
    async login(email, password, remember) {
      const t = await req('/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'password', username: email, password }) });
      saveTokens(t, remember); return auth.user();
    },
    async token() {
      const s = store.read(); if (!s) return null;
      if (Date.now() < s.exp - 60000) return s.access;
      /* one refresh at a time: a refresh token works once, so parallel calls share the same refresh */
      if (!auth._refreshing) auth._refreshing = (async () => {
        try {
          const t = await req('/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form({ grant_type: 'refresh_token', refresh_token: s.refresh }) });
          saveTokens(t); return t.access_token;
        } catch (e) {
          const now = store.read();   // another tab may have refreshed already
          if (now && now.refresh !== s.refresh && Date.now() < now.exp - 60000) return now.access;
          store.clear(); return null;
        } finally { setTimeout(() => { auth._refreshing = null; }, 0); }
      })();
      return auth._refreshing;
    },
    async user() { const tk = await auth.token(); if (!tk) return null; try { return await req('/user', { headers: { Authorization: 'Bearer ' + tk } }); } catch (e) { return null; } },
    async update(data) { const tk = await auth.token(); return req('/user', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify(data) }); },
    recover: email => req('/recover', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }),
    verify: (type, token, password) => req('/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(password ? { type, token, password } : { type, token }) }),
    async logout() { const tk = await auth.token(); if (tk) { try { await fetch(API + '/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + tk } }); } catch (e) {} } store.clear(); }
  };
  const rolesOf = u => ((u && u.app_metadata && u.app_metadata.roles) || []).map(r => String(r).toLowerCase().trim());
  const homeFor = u => rolesOf(u).some(r => ['teacher', 'admin', 'ceo', 'manager', 'clinic'].includes(r)) ? 'teacher.html' : 'student.html';
  const nameOf = u => (u.user_metadata && u.user_metadata.full_name) || u.email.split('@')[0];
  const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('') || '•';
  async function fn(name, params) {
    const tk = await auth.token(); if (!tk) { location.replace('login.html'); throw new Error('login'); }
    const res = await fetch(`/.netlify/functions/${name}?${new URLSearchParams(params || {})}`, { headers: { Authorization: 'Bearer ' + tk } });
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) { store.clear(); location.replace('login.html'); }
    if (!res.ok) { const e = new Error(body.error || res.status); e.code = body.error; throw e; }
    return body;
  }

  /* ================= LOGIN ================= */
  if (page === 'login') {
    /* Student / Teacher switch: changes the selected tab; after log in the account's own role decides the area */
    const roleBtns = document.querySelectorAll('[data-role]');
    const setRole = r => roleBtns.forEach(b => b.setAttribute('aria-pressed', b.dataset.role === r));
    roleBtns.forEach(b => b.addEventListener('click', () => { setRole(b.dataset.role); history.replaceState(null, '', b.dataset.role === 'teacher' ? '#teacher' : location.pathname); }));
    setRole(location.hash === '#teacher' ? 'teacher' : 'student');
    const views = ['login', 'reset', 'invite', 'newpw'].reduce((o, k) => (o[k] = document.getElementById(k + '-view'), o), {});
    const show = v => Object.entries(views).forEach(([k, el]) => el && (el.hidden = k !== v));
    document.querySelectorAll('[data-show]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); show(a.dataset.show); }));
    document.querySelectorAll('[data-toggle-pw]').forEach(b => b.addEventListener('click', () => { const i = b.parentElement.querySelector('input'); i.type = i.type === 'password' ? 'text' : 'password'; }));
    document.querySelectorAll('.role').forEach(r => r.hidden = true); // role comes from the account itself
    const msg = (id, html, cls) => { const m = document.getElementById(id); m.innerHTML = html; m.className = 'form-msg ' + cls; };
    const busy = (f, on) => { const b = f.querySelector('button[type=submit]'); if (b) b.disabled = on; };
    const ERR = {
      creds: L('Email yoki parol notoʻgʻri.', 'Неверный email или пароль.', 'Wrong email or password.'),
      off: L('Kirish hali yoqilmagan. Shifo Academy bilan bogʻlaning.', 'Вход ещё не включён. Свяжитесь с Shifo Academy.', 'Log in isn’t switched on yet. Please contact Shifo Academy.'),
      link: L('Havola eskirgan yoki ishlatilgan. Yangisini soʻrang.', 'Ссылка устарела или уже использована. Запросите новую.', 'This link has expired or was already used. Ask for a new one.'),
      short: L('Parol kamida 8 belgidan iborat boʻlsin.', 'Пароль должен быть не короче 8 символов.', 'Use at least 8 characters for your password.'),
      match: L('Parollar mos emas.', 'Пароли не совпадают.', 'The passwords don’t match.'),
      net: L('Internet bilan bogʻliq muammo. Qayta urinib koʻring.', 'Проблема с интернетом. Попробуйте ещё раз.', 'Connection problem. Try again.')
    };
    const errText = e => e.status === 404 ? ERR.off : (e.status === 400 || e.status === 401 || e.status === 422) ? ERR.creds : ERR.net;

    // Already logged in → go straight in
    if (!location.hash) auth.user().then(u => { if (u) location.replace(homeFor(u)); });

    // Links from Identity emails
    const h = new URLSearchParams(location.hash.slice(1));
    let linkToken = null;
    if (h.get('invite_token')) { linkToken = h.get('invite_token'); show('invite'); }
    else if (h.get('recovery_token')) {
      show('newpw');
      auth.verify('recovery', h.get('recovery_token')).then(t => { saveTokens(t, true); history.replaceState(null, '', location.pathname); })
        .catch(() => msg('newpw-msg', ERR.link, 'err'));
    } else if (h.get('confirmation_token')) {
      auth.verify('signup', h.get('confirmation_token')).then(t => { saveTokens(t, true); return auth.user(); }).then(u => location.replace(homeFor(u))).catch(() => msg('login-msg', ERR.link, 'err'));
    } else if (location.hash === '#reset') show('reset');

    document.getElementById('login-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      if (!/\S+@\S+\.\S+/.test(f.email.value) || !f.password.value) return msg('login-msg', L('Email va parolni kiriting.', 'Введите email и пароль.', 'Enter your email and password.'), 'err');
      busy(f, true); msg('login-msg', L('Kirilmoqda…', 'Входим…', 'Logging in…'), 'ok');
      try { const u = await auth.login(f.email.value.trim(), f.password.value, f.remember.checked); location.replace(homeFor(u)); }
      catch (err) { msg('login-msg', errText(err), 'err'); busy(f, false); }
    });
    document.getElementById('reset-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      if (!/\S+@\S+\.\S+/.test(f.email.value)) return msg('reset-msg', L('Emailni toʻgʻri kiriting.', 'Введите корректный email.', 'Enter a valid email.'), 'err');
      busy(f, true);
      try { await auth.recover(f.email.value.trim()); } catch (err) { if (err.status === 404) { busy(f, false); return msg('reset-msg', ERR.off, 'err'); } }
      msg('reset-msg', L('Agar bu email roʻyxatda boʻlsa, parolni tiklash havolasi yuborildi. Pochtangizni tekshiring.', 'Если этот email зарегистрирован, мы отправили ссылку для восстановления. Проверьте почту.', 'If this email has an account, a reset link is on its way. Check your inbox.'), 'ok');
      busy(f, false);
    });
    document.getElementById('invite-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      if (f.password.value.length < 8) return msg('invite-msg', ERR.short, 'err');
      if (f.password.value !== f.password2.value) return msg('invite-msg', ERR.match, 'err');
      busy(f, true);
      try {
        const t = await auth.verify('signup', linkToken, f.password.value);
        saveTokens(t, true);
        if (f.fullname.value.trim()) await auth.update({ data: { full_name: f.fullname.value.trim() } });
        const u = await auth.user(); history.replaceState(null, '', location.pathname); location.replace(homeFor(u));
      } catch (err) { msg('invite-msg', ERR.link, 'err'); busy(f, false); }
    });
    document.getElementById('newpw-form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target;
      if (f.password.value.length < 8) return msg('newpw-msg', ERR.short, 'err');
      if (f.password.value !== f.password2.value) return msg('newpw-msg', ERR.match, 'err');
      busy(f, true);
      try { await auth.update({ password: f.password.value }); const u = await auth.user(); location.replace(homeFor(u)); }
      catch (err) { msg('newpw-msg', ERR.link, 'err'); busy(f, false); }
    });
    return;
  }

  if (page !== 'student' && page !== 'teacher') return;

  /* ================= AREAS ================= */
  const title = document.getElementById('view-title');
  const views = [...document.querySelectorAll('.view')];
  const navLinks = [...document.querySelectorAll('[data-view]')];
  const RENDER = {}, rendered = {};
  let USER = null, ALLOWED = null;

  function route() {
    let name = (location.hash || '#overview').slice(1);
    if (ALLOWED && !ALLOWED.includes(name)) name = ALLOWED[0];
    const v = views.find(x => x.id === 'view-' + name) || views[0];
    const key = v.id.slice(5);
    views.forEach(x => x.hidden = x !== v);
    navLinks.forEach(a => a.classList.toggle('on', a.dataset.view === key));
    document.querySelectorAll('.more-sheet a').forEach(a => a.classList.toggle('on', a.dataset.go === key));
    const mb = document.querySelector('[data-more]'); if (mb) { mb.classList.toggle('on', !!document.querySelector(`.tabbar a.in-more[data-view="${key}"]`)); closeMore(); }
    title.innerHTML = L(esc(v.dataset.titleUz), esc(v.dataset.titleRu), esc(v.dataset.titleEn));
    if (key === 'messages') rendered[key] = false;   // the conversation refreshes itself only while it is on screen
    if (!rendered[key] && RENDER[key]) { rendered[key] = true; RENDER[key](v); }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  /* phone: the bottom bar shows 4 screens + More; the rest open from More */
  const closeMore = () => { const sh = document.querySelector('.more-sheet'), mb = document.querySelector('[data-more]'); if (sh) sh.hidden = true; if (mb) mb.setAttribute('aria-expanded', 'false'); };
  const moreMenu = () => {
    const bar = document.querySelector('.tabbar'), mb = bar && bar.querySelector('[data-more]'); if (!mb) return;
    const shown = [...bar.querySelectorAll('a[data-view]')].filter(a => !a.hidden);
    if (shown.length <= 5) return;
    const first = (page === 'student' ? ['overview', 'course', 'homework', 'messages'] : (shown.some(a => a.dataset.view === 'leads') ? ['overview', 'leads', 'students', 'crm'] : ['overview', 'students', 'messages', 'crm'])).filter(k => shown.some(a => a.dataset.view === k));
    shown.forEach(a => { if (first.length < 4 && !first.includes(a.dataset.view)) first.push(a.dataset.view); });
    const extra = shown.filter(a => !first.includes(a.dataset.view)); extra.forEach(a => a.classList.add('in-more'));
    const sh = document.createElement('div'); sh.className = 'more-sheet'; sh.hidden = true; sh.setAttribute('role', 'menu');
    sh.innerHTML = extra.map(a => `<a href="#${a.dataset.view}" data-go="${a.dataset.view}" role="menuitem">${a.innerHTML}<span class="count" data-more-count="${a.dataset.view}" hidden></span></a>`).join('');
    document.body.appendChild(sh);
    mb.hidden = false; mb.setAttribute('aria-haspopup', 'menu'); mb.setAttribute('aria-expanded', 'false');
    mb.addEventListener('click', e => { e.stopPropagation(); const open = sh.hidden; sh.hidden = !open; mb.setAttribute('aria-expanded', String(open)); });
    document.addEventListener('click', e => { if (!e.target.closest('.more-sheet')) closeMore(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMore(); });
    route();
  };
  /* a count shown in the side menu is also shown in More, with a dot on the More button */
  const syncCounts = () => {
    document.querySelectorAll('[data-more-count]').forEach(c => { const src = document.querySelector(`.side a[data-view="${c.dataset.moreCount}"] .count`); c.textContent = src ? src.textContent : ''; c.hidden = !src || src.hidden || !src.textContent; });
    const mb = document.querySelector('[data-more]'); if (mb) mb.classList.toggle('dot', [...document.querySelectorAll('[data-more-count]')].some(c => !c.hidden));
  };
  new MutationObserver(syncCounts).observe(document.querySelector('.side') || document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  document.querySelectorAll('[data-logout]').forEach(a => a.addEventListener('click', async e => { e.preventDefault(); await auth.logout(); location.replace('login.html'); }));
  document.querySelectorAll('.icon-btn[aria-label="Notifications"]').forEach(b => b.addEventListener('click', () => toast(L('Yangi bildirishnomalar yoʻq.', 'Новых уведомлений нет.', 'No new notifications.'))));
  const loading = `<div class="card muted">${L('Yuklanmoqda…', 'Загрузка…', 'Loading…')}</div>`;
  const failed = e => `<div class="card"><p class="callout">${I('alert')}<span>${e && e.code === 'no_level'
    ? L('Akkauntingizga hali daraja biriktirilmagan. Shifo Academy bilan bogʻlaning.', 'К вашему аккаунту ещё не привязан уровень. Свяжитесь с Shifo Academy.', 'Your account doesn’t have a level yet. Please contact Shifo Academy.')
    : L('Yuklab boʻlmadi. Sahifani yangilang.', 'Не удалось загрузить. Обновите страницу.', 'Couldn’t load this. Refresh the page.')}</span></p></div>`;

  /* the book's lessons (homework, grammar, check questions) and the signed-in student's check results */
  const BOOKL = {};
  const bookLessons = (level, student) => {
    const k = level + '|' + (student || '');
    if (!BOOKL[k]) BOOKL[k] = api('lessons', { params: { level, ...(student ? { student } : {}) } }).catch(e => { delete BOOKL[k]; throw e; });
    return BOOKL[k];
  };
  /* one lesson check in the side panel: answer, mark on the server, see what was right */
  function runCheck(level, l, done) {
    const kind = q => q.k === 'gap' ? L('Gapni toʻldiring', 'Заполните пропуск', 'Complete the sentence') : q.k === 'def' ? L('Qaysi soʻz shu maʼnoni bildiradi?', 'Какое слово это означает?', 'Which word or phrase means this?') : `${L('Grammatika', 'Грамматика', 'Grammar')} · ${L(`${q.unit}-boʻlim`, `Раздел ${q.unit}`, `Unit ${q.unit}`)}`;
    const gapHtml = t => esc(t).replace('_____', '<span class="gap">_____</span>');
    const qHtml = (q, i) => `<fieldset class="ck-q" data-i="${i}"><legend><span class="ck-k">${i + 1} · ${kind(q)}</span><span class="ck-p">${q.k === 'def' ? `“${esc(q.p)}”` : gapHtml(q.p)}</span></legend>
      ${q.k === 'gram' ? `<input name="q${i}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" aria-label="Answer ${i + 1}">`
        : `<div class="ck-o">${q.o.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}"><span>${esc(o)}</span></label>`).join('')}</div>`}</fieldset>`;
    const p = openDrawer(`${dHead(esc(l.title), `${L(`${l.n}-dars`, `Урок ${l.n}`, `Lesson ${l.n}`)} · ${level.toUpperCase()} · ${l.review ? L('takrorlash', 'повторение', 'review') : L('tekshiruv', 'проверка', 'check')}`)}
      <form class="ck" novalidate>${l.q.map(qHtml).join('')}<p class="form-msg"></p><div class="ck-end"><button class="btn btn-p" type="submit">${I('check')}${L('Javoblarni tekshirish', 'Проверить ответы', 'Check my answers')}</button></div></form>`);
    p.classList.add('wide');
    const f = p.querySelector('form');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const answers = l.q.map((q, i) => q.k === 'gram' ? (f[`q${i}`].value || '').trim() : (f.querySelector(`[name=q${i}]:checked`) || {}).value);
      const miss = l.q.findIndex((q, i) => q.k !== 'gram' && answers[i] == null);
      const msg = f.querySelector('.form-msg');
      if (miss >= 0) { msg.innerHTML = L('Har bir savolga javob bering.', 'Ответьте на каждый вопрос.', 'Please answer every question.'); msg.className = 'form-msg err'; f.querySelectorAll('.ck-q')[miss].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      const btn = f.querySelector('[type=submit]'); btn.disabled = true; msg.innerHTML = ''; msg.className = 'form-msg';
      let r; try { r = await api('check', { body: { level, n: l.n, answers: answers.map((a, i) => l.q[i].k === 'gram' ? a : +a) } }); } catch (err) { msg.innerHTML = errMsg(err); msg.className = 'form-msg err'; btn.disabled = false; return; }
      f.querySelectorAll('input').forEach(x => { x.disabled = true; });
      l.q.forEach((q, i) => {
        const fs = f.querySelector(`.ck-q[data-i="${i}"]`); fs.classList.add(r.right[i] ? 'ok' : 'bad');
        if (q.k === 'gram') { if (!r.right[i]) fs.insertAdjacentHTML('beforeend', `<p class="ck-ans">${L('Toʻgʻri javob', 'Правильный ответ', 'Answer')}: <b>${esc(r.key[i].join(' / '))}</b></p>`); }
        else fs.querySelectorAll('.ck-o label').forEach((lb, j) => { if (j === r.key[i]) lb.classList.add('right'); else if (lb.querySelector('input').checked) lb.classList.add('wrong'); });
      });
      const pct = r.score / r.total, word = pct === 1 ? L('Aʼlo! Hammasi toʻgʻri.', 'Отлично! Всё верно.', 'Excellent, all correct!') : pct >= .7 ? L('Yaxshi natija.', 'Хороший результат.', 'Good work.') : L('Xatolarni koʻrib chiqing va qayta urinib koʻring.', 'Посмотрите ошибки и попробуйте ещё раз.', 'Look at the corrections, then try again.');
      f.insertAdjacentHTML('afterbegin', `<div class="ck-score top"><b>${r.score}/${r.total}</b><span>${word}</span></div>`);
      f.querySelector('.ck-end').innerHTML = `<div class="ck-score"><b>${r.score}/${r.total}</b><span>${word}${r.result && r.result.tries > 1 ? ` ${L('Eng yaxshi natija', 'Лучший результат', 'Best so far')}: ${r.result.best}/${r.total}.` : ''}${isTeacherPage ? ` <span class="muted">${L('(Oʻqituvchi sinovi saqlanmaydi.)', '(Попытка преподавателя не сохраняется.)', '(Teacher tries are not saved.)')}</span>` : ''}</span></div>
        <button type="button" class="btn btn-s" data-again>${L('Qayta urinish', 'Ещё раз', 'Try again')}</button>`;
      f.querySelector('[data-again]').addEventListener('click', () => runCheck(level, l, done));
      p.scrollTop = 0;
      done(r.result);
    });
  }
  const isTeacherPage = page === 'teacher';
  /* reviews: stars, the student's form, and the admin's list */
  const starsHtml = n => `<span class="stars" aria-label="${n}/5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  function reviewForm(cur, name, done) {
    const p = openDrawer(`${dHead(cur ? L('Fikringizni tahrirlash', 'Изменить отзыв', 'Edit your review') : L('Fikr qoldirish', 'Оставить отзыв', 'Write a review'), 'Shifo Academy')}
      <form id="rv-form" novalidate>
        <fieldset class="rv-stars"><legend>${L('Bahoingiz', 'Ваша оценка', 'Your rating')}</legend><div>${[5, 4, 3, 2, 1].map(i => `<input type="radio" name="stars" id="st${i}" value="${i}"${(cur ? cur.stars : 0) === i ? ' checked' : ''}><label for="st${i}" title="${i}">★</label>`).join('')}</div></fieldset>
        <label>${L('Kurs haqida fikringiz', 'Ваш отзыв о курсе', 'What would you tell a friend about the course?')}<textarea name="text" rows="5" maxlength="800" required minlength="20">${esc(cur ? cur.text : '')}</textarea></label>
        <label>${L('Ismingiz qanday koʻrsatilsin?', 'Как показать ваше имя?', 'How should your name appear?')}<select name="show"><option value="full"${cur && cur.show === 'first' ? '' : ' selected'}>${esc(name || '')}</option><option value="first"${cur && cur.show === 'first' ? ' selected' : ''}>${esc((name || '').split(/\s+/)[0] + ((name || '').split(/\s+/)[1] ? ' ' + name.split(/\s+/)[1][0] + '.' : ''))}</option></select></label>
        <p class="muted" style="font-size:.88rem">${L('Fikringiz tekshirilgandan soʻng Academy sahifasida chiqadi.', 'Отзыв появится на странице Academy после проверки.', 'Your review appears on the Academy page after we approve it.')}</p>
        <p class="form-msg"></p>
        <button class="btn btn-p" type="submit">${I('check')}${L('Yuborish', 'Отправить', 'Send review')}</button>
      </form>`);
    p.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, m = f.querySelector('.form-msg');
      const stars = (f.querySelector('[name=stars]:checked') || {}).value, text = f.text.value.trim();
      if (!stars || text.length < 20) { m.innerHTML = L('Baho tanlang va kamida 20 belgi yozing.', 'Выберите оценку и напишите хотя бы 20 символов.', 'Choose a rating and write at least 20 characters.'); m.className = 'form-msg err'; return; }
      f.querySelector('[type=submit]').disabled = true;
      try { const r = await api('review-save', { body: { stars: +stars, text, show: f.show.value } }); closeDrawer(); toast(L('Rahmat! Fikringiz yuborildi.', 'Спасибо! Отзыв отправлен.', 'Thank you! Your review was sent.')); done(r.review); }
      catch (err) { m.innerHTML = errMsg(err); m.className = 'form-msg err'; f.querySelector('[type=submit]').disabled = false; }
    });
  }

  /* course reader (shared) */
  async function renderCourse(v, opts) {
    v.innerHTML = loading;
    const isT = page === 'teacher';
    let level = opts.level, edition = opts.edition || 'student';
    async function draw() {
      let list;
      try { list = await fn('course', { level, edition }); } catch (e) { v.innerHTML = failed(e); return; }
      level = list.level;
      const lastKey = `shifo-sec-${level}-${edition}`;
      let sel = (() => { try { return localStorage.getItem(lastKey); } catch (e) { return null; } })() || (list.sections[1] && list.sections[1].id) || list.sections[0].id;
      const tools = isT ? `<div class="toolbar" style="margin-bottom:16px">
          <div class="mini-tabs" role="tablist" style="margin:0">${list.levels.map(l => `<button type="button" role="tab" data-lv="${l}" aria-selected="${l === level}">${l.toUpperCase()}</button>`).join('')}</div>
          <div class="mini-tabs" role="tablist" style="margin:0"><button type="button" role="tab" data-ed="student" aria-selected="${edition === 'student'}">${L('Talaba kitobi', 'Книга студента', 'Student Edition')}</button><button type="button" role="tab" data-ed="teacher" aria-selected="${edition === 'teacher'}">${L('Oʻqituvchi kitobi', 'Книга преподавателя', 'Teacher Edition')}</button></div></div>` : '';
      const lab = s => s.id === 'intro' ? L('Kirish', 'Введение', 'Introduction') : s.id === 'progress' ? L('Natijalarim', 'Мой прогресс', 'My progress') : s.id === 'grammar' ? L('Grammatika qoʻllanmasi', 'Грамматика', 'Grammar Handbook') : s.id === 'vocab' ? L('Lugʻat kitobi', 'Словарь', 'Vocabulary Book') : esc(s.title);
      const ico = { intro: 'book', progress: 'chart', grammar: 'cap', vocab: 'chat' };
      const items = list.sections.map(s => `<li${s.id === 'grammar' ? ' class="wl-sep"' : ''}><button type="button" data-sec="${esc(s.id)}" aria-current="${s.id === sel}"><span class="n">${s.week || I(ico[s.id] || 'book')}</span><span class="t">${lab(s)}</span></button></li>`).join('');
      v.innerHTML = `${tools}<div class="grid g12" style="align-items:start">
        <div class="card"><div class="card-h"><h3>Medical English · ${level.toUpperCase()}</h3><span class="tag rose">${edition === 'teacher' ? L('Oʻqituvchi', 'Преподаватель', 'Teacher') : L('Talaba', 'Студент', 'Student')}</span></div><ul class="weeklist">${items}</ul></div>
        <div id="sec-body">${loading}</div></div>`;
      const open = async (id, anchor) => {
        sel = id; try { localStorage.setItem(lastKey, id); localStorage.setItem('shifo-last-' + page, JSON.stringify({ level, edition, id })); } catch (e) {}
        v.querySelectorAll('[data-sec]').forEach(b => b.setAttribute('aria-current', b.dataset.sec === id));
        const box = v.querySelector('#sec-body'); box.innerHTML = loading;
        try {
          const r = await fn('course', { level, edition, section: id });
          const s = r.section;
          box.innerHTML = `<article class="card book"><p class="muted" style="font-size:.88rem;font-weight:600">${s.week ? L(s.week + '-hafta', 'Неделя ' + s.week, 'Week ' + s.week) + ' · ' + L(`${s.week * 3 - 2}–${s.week * 3}-darslar`, `Уроки ${s.week * 3 - 2}–${s.week * 3}`, `Lessons ${s.week * 3 - 2}–${s.week * 3}`) : 'Medical English · ' + level.toUpperCase()}</p><h2>${esc(s.title)}</h2>${s.html}</article>`;
          box.querySelectorAll('li.todo').forEach((li, i) => {   // "This week I can" lists: real tick boxes, remembered on this device
            const key = `shifo-todo-${level}-${edition}-${id}-${i}`; let on = false; try { on = localStorage.getItem(key) === '1'; } catch (e) {}
            li.innerHTML = `<label class="todo-l"><input type="checkbox"${on ? ' checked' : ''}><span>${li.innerHTML.replace(/^\s*☐\s*/, '')}</span></label>`;
            li.querySelector('input').addEventListener('change', e => { try { localStorage.setItem(key, e.target.checked ? '1' : '0'); } catch (err) {} });
          });
          if (s.week) lessonTasks(box, s.week);
          const target = anchor && box.querySelector('#' + anchor);
          if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); target.classList.add('flash'); setTimeout(() => target.classList.remove('flash'), 1600); }
          else if (window.innerWidth < 900) box.scrollIntoView({ behavior: 'smooth' });
        } catch (e) { box.innerHTML = failed(e); }
      };
      /* tasks for the week's 3 lessons: homework from the book, grammar links and the auto-marked check */
      const lessonTasks = async (box, week) => {
        const wrap = document.createElement('section'); wrap.className = 'ltasks'; wrap.id = 'tasks';
        wrap.innerHTML = `<h3>${L('Dars vazifalari', 'Задания к урокам', 'Lesson tasks')}</h3>${loading}`;
        box.appendChild(wrap);
        const head = box.querySelector('article.book > p.muted');
        if (head) head.insertAdjacentHTML('beforeend', ` · <a class="link" href="#tasks" data-jump>${L('Vazifalarga oʻtish', 'К заданиям', 'Go to the tasks')} ↓</a>`);
        box.querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); wrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
        let B; try { B = await bookLessons(level); } catch (e) { wrap.innerHTML = failed(e); return; }
        const ls = B.lessons.filter(l => l.week === week);
        const badge = l => { const c = B.checks[`${B.level}-${l.n}`]; return c ? `<span class="tag ${c.best === c.total ? '' : 'grey'}" title="${c.tries}">${I('star')}${c.best}/${c.total}</span>` : ''; };
        const card = l => `<article class="lt">
            <p class="lt-n">${L(`${l.n}-dars`, `Урок ${l.n}`, `Lesson ${l.n}`)} · ${esc(l.type)}</p>
            <h4>${esc(l.title)}</h4>
            ${l.cando ? `<p class="lt-can">${L('Bu darsdan keyin:', 'После урока я могу:', 'After this lesson I can:')} ${esc(l.cando)}</p>` : ''}
            <div class="lt-hw"><b>${I('edit')}${L('Uy vazifasi', 'Домашнее задание', 'Homework')}</b><p>${esc(l.hw)}</p></div>
            ${l.units.length ? `<div class="lt-gram"><span class="lt-gl">${I('cap')}${L('Grammatika', 'Грамматика', 'Grammar')}</span>${l.units.map(u => `<button type="button" class="lt-chip" data-unit="${u.n}" title="${esc(u.title)}"><span>${u.n} · ${esc(u.title.replace(/\s*\(.*\)$/, ''))}</span></button>`).join('')}</div>` : ''}
            <div class="lt-row"><button type="button" class="btn btn-p btn-sm" data-check="${l.n}">${I('check')}${l.review ? L('Takrorlash testi', 'Повторение', 'Review check') : L('Oʻzimni tekshirish', 'Проверить себя', 'Check yourself')} · ${l.q.length}</button><span data-badge="${l.n}">${badge(l)}</span></div>
          </article>`;
        wrap.innerHTML = `<h3>${L('Dars vazifalari', 'Задания к урокам', 'Lesson tasks')}</h3><p class="muted">${isT ? L('Talabalar har darsdan keyin qisqa testni bajaradi; natija sizga koʻrinadi.', 'После каждого урока студенты проходят короткую проверку; результат виден вам.', 'After each lesson students take a short check; you see their results.') : L('Har darsdan keyin: uy vazifasini bajaring va qisqa testni toping. Eng yaxshi natijangiz saqlanadi.', 'После каждого урока: сделайте домашнее задание и пройдите короткую проверку. Лучший результат сохраняется.', 'After each lesson: do the homework and take the short check. Your best score is saved.')}</p><div class="lt-grid">${ls.map(card).join('')}</div>`;
        wrap.querySelectorAll('[data-unit]').forEach(b => b.addEventListener('click', () => open('grammar', 'unit-' + b.dataset.unit)));
        wrap.querySelectorAll('[data-check]').forEach(b => b.addEventListener('click', () => {
          const l = ls.find(x => x.n === +b.dataset.check);
          runCheck(B.level, l, res => { if (res) { B.checks[`${B.level}-${l.n}`] = res; const el = wrap.querySelector(`[data-badge="${l.n}"]`); if (el) el.innerHTML = badge(l); } });
        }));
      };
      v.querySelectorAll('[data-sec]').forEach(b => b.addEventListener('click', () => open(b.dataset.sec)));
      v.querySelectorAll('[data-lv]').forEach(b => b.addEventListener('click', () => { level = b.dataset.lv; draw(); }));
      v.querySelectorAll('[data-ed]').forEach(b => b.addEventListener('click', () => { edition = b.dataset.ed; draw(); }));
      open(sel);
    }
    draw();
  }

  /* ================= Academy data (schedule, homework, payments) ================= */
  const LOC = { uz: 'uz-Latn-UZ', ru: 'ru-RU', en: 'en-GB' };
  // a moment shown as the wall clock of a time zone (Mavjuda opa's consultations run on Tashkent time)
  const inTz = (iso, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return new Date(+p.year, p.month - 1, +p.day, +p.hour, +p.minute); };
  const TZNAME = { 'Asia/Tashkent': () => T('Toshkent', 'Ташкент', 'Tashkent'), 'America/New_York': () => 'New York', 'America/Chicago': () => 'Chicago', 'America/Los_Angeles': () => 'Los Angeles' };
  const UZ_M = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
  const UZ_MS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
  const UZ_W = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
  const UZ_WS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
  const uzDate = (d, o) => { // browsers often lack Uzbek month and day names, so write them out
    const p = {}; new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(o.timeZone ? { timeZone: o.timeZone } : {}) }).formatToParts(d).forEach(x => { p[x.type] = x.value; });
    if (o.hour && !o.month && !o.weekday) return `${p.hour}:${p.minute}`;
    const w = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m = +p.month - 1;
    const mo = o.month ? (o.month === 'long' ? UZ_M : UZ_MS)[m] : '';
    let s = o.day && o.month ? `${+p.day}-${mo.toLowerCase()}` : mo;
    if (o.year) s += ` ${p.year}`;
    if (o.weekday) { const wd = (o.weekday === 'long' ? UZ_W : UZ_WS)[w]; s = s ? `${wd}, ${s}` : wd; }
    return s;
  };
  const fmt = (d, o) => L(...['uz', 'ru', 'en'].map(l => { if (l === 'uz') return esc(uzDate(d, o)); try { return esc(d.toLocaleString(LOC[l], o)); } catch (e) { return esc(d.toLocaleString('en-GB', o)); } }));
  const dayFmt = d => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
  const timeFmt = d => fmt(d, { hour: '2-digit', minute: '2-digit' });
  const monthTxtIn = (m, l) => { const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 1, 1, 12), o = { month: 'long', year: 'numeric' }; return l === 'uz' ? uzDate(d, o) : d.toLocaleString(LOC[l], o); };
  const monthTxt = m => { const [y, mo] = m.split('-').map(Number), d = new Date(y, mo - 1, 1, 12), o = { month: 'long', year: 'numeric' }; return T(uzDate(d, o), d.toLocaleString(LOC.ru, o), d.toLocaleString(LOC.en, o)); };   // plain text, for <option> and buttons
  const monthFmt = m => { const [y, mo] = m.split('-').map(Number); return fmt(new Date(y, mo - 1, 1, 12), { month: 'long', year: 'numeric' }); };
  const dateBlock = d => `<span class="when"><b>${d.getDate()}</b><span>${fmt(d, { month: 'short' })}</span></span>`;
  const pre = s => esc(s).replace(/\n/g, '<br>');
  const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '');

  async function api(action, o = {}) {
    const tk = await auth.token(); if (!tk) { location.replace('login.html'); throw new Error('login'); }
    const headers = { Authorization: 'Bearer ' + tk };
    let body;
    if (o.raw) { body = o.raw; headers['Content-Type'] = o.raw.type || 'application/octet-stream'; }
    else if (o.body) { body = JSON.stringify(o.body); headers['Content-Type'] = 'application/json'; }
    const res = await fetch(`${o.path || '/api/academy'}?${new URLSearchParams({ action, ...(o.params || {}) })}`, { method: o.body || o.raw ? 'POST' : 'GET', headers, body });
    if (o.blob && res.ok) return res.blob();
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { store.clear(); location.replace('login.html'); }
    if (!res.ok) { const e = new Error(data.error || res.status); e.code = data.error; throw e; }
    return data;
  }
  const ERRS = {
    teacher: L('Oʻqituvchini tanlang.', 'Выберите преподавателя.', 'Choose a teacher.'),
    start: L('Boʻsh vaqtni tanlang.', 'Выберите свободное время.', 'Pick a free time.'),
    no_room: L('Oʻqituvchining dars havolasini qoʻying.', 'Добавьте ссылку преподавателя на урок.', 'Add the teacher’s class link.'),
    addon_first: L('Add-on oylik paketga qoʻshiladi: avval paketni tanlang.', 'Доп. услуга добавляется к пакету месяца: сначала выберите пакет.', 'An add-on goes on top of a month’s package: pick the package first.'),
    unpaid: L('Avval toʻlov olinganini belgilang.', 'Сначала отметьте, что оплата получена.', 'Tick that the consultation is paid first.'),
    slot_taken: L('Bu vaqt band boʻlib qoldi. Boshqasini tanlang.', 'Это время уже заняли. Выберите другое.', 'That time was just taken. Pick another.'),
    past: L('Bu vaqt oʻtib ketgan: sana va vaqtni tekshiring.', 'Это время уже прошло: проверьте дату и время.', 'That time has passed: check the date and time.'),
    email: L('Toʻgʻri email yozing: kirish taklifi shu manzilga boradi.', 'Укажите верный email: приглашение уйдёт на него.', 'Enter a valid email: the login invite goes there.'),
    teacher_email: L('Bu email oʻqituvchiga tegishli.', 'Этот email принадлежит преподавателю.', 'That email belongs to a teacher.'),
    month_taken: L('Bu oylar uchun paket allaqachon bor. Avvalgi toʻlovni oʻzgartiring yoki boshqa oyni tanlang.', 'На эти месяцы пакет уже есть. Измените прежнюю оплату или выберите другой месяц.', 'These months already have a package. Edit that payment or pick another month.'),
    too_big: L('Fayl juda katta (4 MB gacha).', 'Файл слишком большой (до 4 МБ).', 'That file is too big (4 MB max).'),
    type: L('Faqat rasm yoki audio yuklash mumkin.', 'Можно загружать только фото или аудио.', 'Only photos and audio can be uploaded.'),
    reviewed: L('Bu vazifa allaqachon tekshirilgan.', 'Это задание уже проверено.', 'This homework has already been reviewed.'),
    empty: L('Javob yozing yoki fayl qoʻshing.', 'Напишите ответ или добавьте файл.', 'Write an answer or add a file.'),
    review: L('Baho tanlang va kamida 20 belgi yozing.', 'Выберите оценку и напишите хотя бы 20 символов.', 'Choose a rating and write at least 20 characters.'),
    link: L('Havola https:// bilan boshlanishi kerak.', 'Ссылка должна начинаться с https://', 'The link must start with https://'),
    admin: L('Toʻlovlarni faqat administrator oʻzgartiradi.', 'Оплаты меняет только администратор.', 'Only the admin can change payments.'),
    daily_limit: L('Bugungi mashgʻulot bajarildi. Ertaga yana!', 'Сегодняшняя практика уже пройдена. До завтра!', 'You’ve done today’s practice. See you tomorrow!'),
    ai_busy: L('AI hozir javob bera olmadi. Qayta urinib koʻring.', 'AI сейчас не ответил. Попробуйте ещё раз.', 'The AI didn’t answer just now. Please try again.'),
    not_set_up: L('Nutq mashqi hali sozlanmagan.', 'Разговорная практика ещё не настроена.', 'Speaking practice isn’t set up yet.'),
    time_up: L('Mashgʻulot vaqti tugadi.', 'Время практики закончилось.', 'This practice session has ended.'),
    ended: L('Mashgʻulot tugagan.', 'Практика уже завершена.', 'This practice session has ended.')
  };
  const speakApi = (action, o = {}) => api(action, { ...o, path: '/api/speak' });
  const errMsg = e => ERRS[e && e.code] || L('Saqlab boʻlmadi. Qayta urinib koʻring.', 'Не удалось сохранить. Попробуйте ещё раз.', 'Couldn’t save. Please try again.');

  /* drawer */
  const drawer = document.getElementById('drawer');
  const openDrawer = html => { drawer.querySelector('.panel-d').innerHTML = html; drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); const f = drawer.querySelector('input, textarea, select'); if (f) f.focus(); return drawer.querySelector('.panel-d'); };
  const closeDrawer = () => { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); };
  drawer.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeDrawer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer(); });
  const dHead = (title, sub) => `<div class="card-h" style="margin:0 0 6px"><div>${sub ? `<p class="muted" style="font-size:.88rem;font-weight:600">${sub}</p>` : ''}<h2 id="drawer-title" style="font-size:1.4rem">${title}</h2></div><button type="button" class="icon-btn" data-close aria-label="Close">${I('x')}</button></div>`;

  /* lessons */
  const lessonState = l => {
    const s = Date.parse(l.start), e = s + (l.minutes || 60) * 60000, now = Date.now();
    return now > e ? 'past' : now >= s - 15 * 60000 ? 'open' : 'soon';
  };
  const joinBtn = l => {
    const st = lessonState(l);
    if (st === 'past') return `<span class="tag grey">${L('Oʻtdi', 'Прошло', 'Done')}</span>`;
    const url = l.link || l.room;
    if (!url) return `<span class="tag grey">${L('Havola yoʻq', 'Нет ссылки', 'No link yet')}</span>`;
    if (st === 'open') return `<a class="btn btn-p btn-sm" href="${esc(url)}" target="_blank" rel="noopener">${I('video')}${L('Qoʻshilish', 'Войти', 'Join')}</a>`;
    if (new Date(l.start).toDateString() !== new Date().toDateString()) return '';   // "Opens 17:45" only makes sense on the day itself
    return `<button type="button" class="btn btn-s btn-sm" disabled title="${{ uz: 'Havola dars boshlanishidan 15 daqiqa oldin ochiladi', ru: 'Ссылка откроется за 15 минут до начала', en: 'The link opens 15 minutes before the lesson' }[doc.lang] || ''}">${I('clock')}<span>${L('Ochiladi', 'Откроется в', 'Opens')} ${timeFmt(new Date(Date.parse(l.start) - 15 * 60000))}</span></button>`;
  };
  const lessonItem = (l, extra) => {
    const d = new Date(l.start);
    const kind = l.kind && l.kind !== 'teach' ? ' · ' + KIND[l.kind] : '';
    const t = l.teacher && tnm(l.teacher) && page === 'teacher' && l.teacher.id !== ME_ID ? ' · ' + esc(tnm(l.teacher)) : '';
    return `<li>${dateBlock(d)}<div class="what"><b>${l.title ? esc(l.title) : L('Dars', 'Урок', 'Lesson')}</b><span>${dayFmt(d)} · ${timeFmt(d)} · ${l.minutes || 60} ${L('daq', 'мин', 'min')}${kind}${l.who ? ' · ' + esc(l.who) : ''}${t}</span>${l.note ? `<span class="lnote">${esc(l.note)}</span>` : ''}${l.status && l.status !== 'planned' ? `<span class="lstat">${STAT[l.status]}</span>` : ''}</div>${extra || (l.status && l.status !== 'planned' && lessonState(l) === 'past' ? '' : joinBtn(l))}</li>`;
  };
  /* CRM: lesson types, lesson outcomes, package usage */
  const KIND = { teach: L('Dars', 'Урок', 'Teaching'), speak: L('Nutq', 'Разговор', 'Speaking'), mentor: L('Mentorlik', 'Менторство', 'Mentoring') };
  const KT = { get teach() { return T('Dars', 'Урок', 'Teaching'); }, get speak() { return T('Nutq', 'Разговор', 'Speaking'); }, get mentor() { return T('Mentorlik', 'Менторство', 'Mentoring'); } };
  const UT = k => k === 'mentor' ? T('uchrashuv', 'встр.', 'sessions') : T('soat', 'ч', 'h');
  const UNIT = (k, n) => k === 'mentor' ? (n === 1 ? L('uchrashuv', 'встреча', 'session') : L('uchrashuv', 'встр.', 'sessions')) : L('soat', 'ч', 'h');
  const num = n => String(Math.round(n * 100) / 100);
  const STAT = {
    taught: `<span class="tag">${I('check')}${L('Oʻtildi', 'Проведено', 'Taught')}</span>`,
    late: `<span class="tag warn">${L('Kech bekor / kelmadi', 'Поздняя отмена / неявка', 'Late cancel / no-show')}</span>`,
    cancelled: `<span class="tag grey">${L('Oldindan bekor qilindi', 'Отменено заранее', 'Cancelled in time')}</span>`
  };
  const payTags = () => ({ paid: `<span class="tag">${I('check')}${L('Toʻlangan', 'Оплачено', 'Paid')}</span>`, partial: `<span class="tag warn">${L('Qisman', 'Частично', 'Partly paid')}</span>`, due: `<span class="tag warn">${L('Kutilmoqda', 'Ожидается', 'Due')}</span>`, overdue: `<span class="tag bad">${L('Muddati oʻtgan', 'Просрочено', 'Overdue')}</span>` });
  const markBtns = l => `<span class="mark" role="group" aria-label="Mark"><button type="button" class="btn btn-p btn-xs" data-mark="${esc(l.id)}|taught" title="${T('Dars oʻtildi', 'Занятие проведено', 'Lesson taught')}">${I('check')}${L('Oʻtildi', 'Проведено', 'Taught')}</button><button type="button" class="btn btn-s btn-xs" data-mark="${esc(l.id)}|late" title="${T('24 soatdan kam vaqt qolganda bekor qilindi yoki kelmadi: hisoblanadi', 'Отмена менее чем за 24 ч или неявка: засчитывается', 'Cancelled under 24h or no-show: counts as used')}">${L('Kech / kelmadi', 'Поздно / неявка', 'Late / no-show')}</button><button type="button" class="btn btn-s btn-xs" data-mark="${esc(l.id)}|cancelled" title="${T('24+ soat oldin bekor qilindi: hisoblanmaydi', 'Отменено за 24+ ч: не засчитывается', 'Cancelled 24h+ before: not counted')}">${L('Bekor', 'Отмена', 'Cancelled')}</button></span>`;
  const isPast = l => Date.parse(l.start) + (l.minutes || 60) * 60000 <= Date.now();
  const unmarked = l => isPast(l) && (!l.status || l.status === 'planned');
  const partBar = (k, p) => {
    if (p.unl) return `<div class="pbar unl"><div class="pbar-h"><b>${KIND[k]}</b><span>${num(p.used)} ${UNIT(k, p.used)}</span></div>
      <div class="pbar-t"><i style="width:100%"></i></div><small>${L('Cheklovsiz', 'Без ограничений', 'No limit')}</small></div>`;
    const total = p.own + p.carry, used = p.used, pct = total ? Math.min(100, used / total * 100) : (used ? 100 : 0);
    return `<div class="pbar${p.over ? ' over' : ''}"><div class="pbar-h"><b>${KIND[k]}</b><span>${num(Math.min(used, total || used))} / ${num(total)} ${UNIT(k, total)}</span></div>
      <div class="pbar-t"><i style="width:${pct}%"></i></div>
      <small>${p.over ? L(`${num(p.over)} ${UNIT(k, p.over)} paketdan tashqari`, `${num(p.over)} ${UNIT(k, p.over)} сверх пакета`, `${num(p.over)} ${UNIT(k, p.over)} over the package`) : L(`${num(p.left)} ${UNIT(k, p.left)} qoldi`, `Осталось ${num(p.left)} ${UNIT(k, p.left)}`, `${num(p.left)} ${UNIT(k, p.left)} left`)}${p.carry ? ` · ${L(`${num(p.carry)} oʻtgan oydan`, `${num(p.carry)} с прошлого месяца`, `${num(p.carry)} carried over`)}` : ''}</small></div>`;
  };
  const curMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' }).slice(0, 7);
  const curMonthLocal = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const nextMonthKey = () => { const d = new Date(); d.setDate(15); d.setMonth(d.getMonth() + 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  /* weekly timetable: days 1 (Mon) .. 7 (Sun), times in the timetable's own time zone */
  const DSH = { 1: L('Du', 'Пн', 'Mon'), 2: L('Se', 'Вт', 'Tue'), 3: L('Ch', 'Ср', 'Wed'), 4: L('Pa', 'Чт', 'Thu'), 5: L('Ju', 'Пт', 'Fri'), 6: L('Sh', 'Сб', 'Sat'), 7: L('Ya', 'Вс', 'Sun') };
  const DFULL = { get 1() { return T('Dushanba', 'Понедельник', 'Monday'); }, get 2() { return T('Seshanba', 'Вторник', 'Tuesday'); }, get 3() { return T('Chorshanba', 'Среда', 'Wednesday'); }, get 4() { return T('Payshanba', 'Четверг', 'Thursday'); }, get 5() { return T('Juma', 'Пятница', 'Friday'); }, get 6() { return T('Shanba', 'Суббота', 'Saturday'); }, get 7() { return T('Yakshanba', 'Воскресенье', 'Sunday'); } };
  const myTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Tashkent'; } catch (e) { return 'Asia/Tashkent'; } })();
  const TZS = [...new Set(['Asia/Tashkent', myTz, 'America/Chicago', 'America/New_York', 'America/Los_Angeles', 'Europe/Riga'])];
  const tzNameIn = (z, l) => (({ 'Asia/Tashkent': { uz: 'Toshkent', ru: 'Ташкент', en: 'Tashkent' }, 'America/Chicago': { uz: 'Chikago', ru: 'Чикаго', en: 'Chicago' }, 'America/New_York': { uz: 'Nyu-York', ru: 'Нью-Йорк', en: 'New York' }, 'America/Los_Angeles': { uz: 'Los-Anjeles', ru: 'Лос-Анджелес', en: 'Los Angeles' }, 'Europe/Riga': { uz: 'Riga', ru: 'Рига', en: 'Riga' } })[z] || {})[l] || String(z || '').split('/').pop().replace(/_/g, ' ');
  const tzName = z => ({ 'Asia/Tashkent': T('Toshkent', 'Ташкент', 'Tashkent'), 'America/Chicago': T('Chikago', 'Чикаго', 'Chicago'), 'America/New_York': T('Nyu-York', 'Нью-Йорк', 'New York'), 'America/Los_Angeles': T('Los-Anjeles', 'Лос-Анджелес', 'Los Angeles'), 'Europe/Riga': T('Riga', 'Рига', 'Riga') })[z] || z.split('/').pop().replace(/_/g, ' ');
  const tzOff = (ts, z) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ts)).map(x => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ts; };
  const zoned = (y, m, d, h, mi, z) => { const g = Date.UTC(y, m, d, h, mi); let t = g - tzOff(g, z); t = g - tzOff(t, z); return t; };
  /* one month of lessons from the weekly pattern: month 'YYYY-MM' */
  const ttMonth = (tt, month) => {
    const [y, mo] = month.split('-').map(Number), days = new Date(Date.UTC(y, mo, 0)).getUTCDate(), z = tt.tz || 'Asia/Tashkent', lessons = [];
    for (let d = 1; d <= days; d++) {
      const wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay() || 7;
      tt.slots.filter(x => +x.day === wd).forEach(x => { const [h, mi] = x.time.split(':').map(Number); lessons.push({ start: new Date(zoned(y, mo - 1, d, h, mi, z)).toISOString(), minutes: +x.minutes, kind: x.kind }); });
    }
    return { lessons, from: new Date(zoned(y, mo - 1, 1, 0, 0, z)).toISOString(), to: new Date(zoned(y, mo, 1, 0, 0, z)).toISOString() };
  };
  const ttChips = tt => tt.slots.slice().sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)).map(x => `<span class="tt-chip"><b>${DSH[x.day]}</b> ${esc(x.time)} · ${x.minutes} ${L('daq', 'мин', 'min')}${x.kind !== 'teach' ? ' · ' + KIND[x.kind] : ''}</span>`).join('');
  const packageCard = (bal, title) => {
    const m = (bal || []).find(x => x.month === curMonth());
    if (!m) return `<div class="card pkg"><div class="card-h"><h3>${title}</h3></div><p class="muted">${L('Bu oy uchun paket yoʻq.', 'На этот месяц пакета нет.', 'No package for this month.')}</p></div>`;
    return `<div class="card pkg"><div class="card-h"><h3>${title}</h3><span class="tag rose">${m.name ? esc(m.name) : L('Paketsiz', 'Без пакета', 'No package')}${m.addons ? ' + ' + m.addons.map(a => esc(a.replace(/^Add-on: /, ''))).join(', ') : ''} · ${monthFmt(m.month)}${m.of ? ` · ${L(`${m.part}/${m.of}-oy`, `месяц ${m.part} из ${m.of}`, `month ${m.part} of ${m.of}`)}` : ''}</span></div>
      <div class="pbars">${['teach', 'speak', 'mentor'].map(k => partBar(k, m.parts[k])).join('')}</div></div>`;
  };
  /* Next lesson: one card with a live countdown and the Start (teacher) / Join (student) button */
  const UNITS = { uz: ['daq', 'soat', 'kun'], ru: ['мин', 'ч', 'д'], en: ['min', 'h', 'd'] };
  const span = ms => {
    const [mi, ho, da] = UNITS[doc.lang] || UNITS.en, m = Math.max(1, Math.ceil(ms / 60000));
    if (m < 60) return `${m} ${mi}`;
    const h = Math.floor(m / 60), r = m % 60;
    if (h < 24) return r ? `${h} ${ho} ${r} ${mi}` : `${h} ${ho}`;
    const d = Math.floor(h / 24), rh = h % 24;
    return rh ? `${d} ${da} ${rh} ${ho}` : `${d} ${da}`;
  };
  const countTxt = l => {
    const s = Date.parse(l.start), e = s + (l.minutes || 60) * 60000, now = Date.now();
    if (now >= s) return { uz: `Davom etmoqda · ${span(e - now)} qoldi`, ru: `Идёт · осталось ${span(e - now)}`, en: `In progress · ${span(e - now)} left` }[doc.lang] || `In progress · ${span(e - now)} left`;
    return { uz: `${span(s - now)}dan keyin boshlanadi`, ru: `Начнётся через ${span(s - now)}`, en: `Starts in ${span(s - now)}` }[doc.lang] || `Starts in ${span(s - now)}`;
  };
  // teacher side: open the room from 15 minutes before until the end
  // Start class opens the teacher's room and tells the site the class began; Finish class marks it taught
  const startBtn = (l, big) => {
    const url = l.link || l.room, sz = big ? '' : ' btn-sm', key = `${esc(l.student || '')}|${esc(l.id)}`;
    if (l.status && l.status !== 'planned') return '';
    if (l.started) return `${url ? `<a class="btn btn-s${sz}" href="${esc(url)}" target="_blank" rel="noopener">${I('video')}${L('Darsga qaytish', 'Вернуться на урок', 'Back to class')}</a>` : ''}<button type="button" class="btn btn-p${sz}" data-finish="${key}">${I('check')}${L('Darsni tugatish', 'Завершить урок', 'Finish class')}</button>`;
    if (!url || lessonState(l) !== 'open') return '';
    return `<a class="btn btn-p${sz}" href="${esc(url)}" target="_blank" rel="noopener" data-start="${key}">${I('video')}${L('Darsni boshlash', 'Начать урок', 'Start class')}</a>`;
  };
  const NEXT = new Map();
  let canSetRooms = false;
  const nextGo = (l, teacherSide) => {
    const url = l.link || l.room, st = lessonState(l);
    if (teacherSide && l.started) return startBtn(l, true);
    if (!url) return teacherSide
      ? (canSetRooms ? `<button type="button" class="btn btn-s" data-room-jump>${I('video')}${L('Dars havolasini qoʻying', 'Укажите ссылку на урок', 'Set the class link')}</button>`
        : `<span class="tag grey">${L('Dars havolasi hali yoʻq: administratorga yozing', 'Ссылки на урок пока нет: напишите администратору', 'No class link yet: ask the admin')}</span>`)
      : `<span class="tag grey">${L('Havola darsdan oldin qoʻshiladi', 'Ссылка появится перед уроком', 'The link is added before the lesson')}</span>`;
    if (st === 'open') return teacherSide ? startBtn(l, true) : `${l.started ? `<span class="tag">${L('Dars boshlandi', 'Урок начался', 'Class has started')}</span> ` : ''}<a class="btn btn-p" href="${esc(url)}" target="_blank" rel="noopener">${I('video')}${L('Darsga qoʻshilish', 'Войти на урок', 'Join lesson')}</a>`;
    return `<button type="button" class="btn btn-s" disabled>${I('clock')}${L('Ochiladi', 'Откроется в', 'Opens at')} ${timeFmt(new Date(Date.parse(l.start) - 15 * 60000))}</button>`;
  };
  const nextCard = (l, teacherSide, who) => {
    if (!l) return '';
    NEXT.set(l.id, { l, teacherSide, who });
    const d = new Date(l.start), kind = l.kind && l.kind !== 'teach' ? ' · ' + KIND[l.kind] : '';
    return `<div class="card next-card" data-next-id="${esc(l.id)}" data-next-state="${lessonState(l)}${l.link || l.room ? '' : '-nolink'}">
      ${dateBlock(d)}
      <div class="nc-what"><p class="k">${L('Keyingi dars', 'Следующий урок', 'Next lesson')}</p>
        <h3>${l.title ? esc(l.title) : L('Dars', 'Урок', 'Lesson')}${who ? ` · ${esc(who)}` : ''}</h3>
        <p class="muted">${dayFmt(d)} · ${timeFmt(d)} · ${l.minutes || 60} ${L('daq', 'мин', 'min')}${kind}</p></div>
      <div class="nc-go"><p class="nc-count" data-count>${countTxt(l)}</p>${nextGo(l, teacherSide)}</div></div>`;
  };
  setInterval(() => document.querySelectorAll('.next-card').forEach(c => {
    const x = NEXT.get(c.dataset.nextId); if (!x) return;
    if (lessonState(x.l) === 'past') { c.remove(); return; }
    const st = lessonState(x.l) + (x.l.link || x.l.room ? '' : '-nolink');
    if (st !== c.dataset.nextState) c.outerHTML = nextCard(x.l, x.teacherSide, x.who);
    else c.querySelector('[data-count]').textContent = countTxt(x.l);
  }), 20000);
  /* ---------- Speaking club: shared weekend sessions, shown in local time (and Tashkent time) ---------- */
  const HERE = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })();
  const clubWhen = s => { const d = new Date(s.start);
    return `<b>${fmt(d, { weekday: 'long', day: 'numeric', month: 'short' })}, ${timeFmt(d)}</b>${HERE === 'Asia/Tashkent' ? '' : `<span>${fmt(d, { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' })} ${L('Toshkent vaqti', 'по Ташкенту', 'Tashkent time')}</span>`}`; };
  const clubGo = (c, s) => {
    const st = lessonState(s);
    if (!c.link) return st === 'open' ? `<span class="tag grey">${L('Havola hali yoʻq', 'Ссылки пока нет', 'No link yet')}</span>` : '';
    if (st === 'open') return `<a class="btn btn-p btn-sm" href="${esc(c.link)}" target="_blank" rel="noopener">${I('video')}${L('Qoʻshilish', 'Войти', 'Join')}</a>`;
    return new Date(s.start).toDateString() === new Date().toDateString() ? `<button type="button" class="btn btn-s btn-sm" disabled>${I('clock')}<span>${L('Ochiladi', 'Откроется в', 'Opens')} ${timeFmt(new Date(Date.parse(s.start) - 15 * 60000))}</span></button>` : '';
  };
  const clubCard = (c, staffSide) => {
    if (!c) return '';
    const open = staffSide || c.access;
    const list = (c.next || []).slice(0, 2).map(s => `<li><div class="what">${clubWhen(s)}</div>${open ? `<div class="row-act">${clubGo(c, s)}</div>` : ''}</li>`).join('');
    const tag = staffSide ? '' : c.access ? `<span class="tag">${L('Siz uchun bepul', 'Для вас бесплатно', 'Free for you')}</span>` : `<span class="tag rose">${L('Aʼzolik', 'Членство', 'Membership')}</span>`;
    return `<div class="card club-card" data-club><div class="card-h"><h3>${I('chat')}${L('Speaking club', 'Разговорный клуб', 'Speaking club')}</h3>${tag}</div>
      <p class="muted club-sub">${L(`Har shanba va yakshanba, ${c.minutes} daqiqa, onlayn. Vaqt sizning mahalliy vaqtingizda.`, `Каждую субботу и воскресенье, ${c.minutes} минут, онлайн. Время указано по вашему часовому поясу.`, `Every Saturday and Sunday, ${c.minutes} minutes, online. Times are in your local time.`)}</p>
      <ul class="list club-list">${list}</ul>
      ${open ? '' : `<div class="club-join"><p>${L('Speaking club’ga qoʻshilish uchun aʼzolik kerak: oyiga 59.99 USD. Bogʻlaning, toʻlovni tushuntiramiz.', 'Для участия в клубе нужно членство: 59.99 USD в месяц. Свяжитесь с нами, расскажем об оплате.', 'Joining the club needs a membership: 59.99 USD a month. Get in touch and we’ll explain how to pay.')}</p><a class="btn btn-p btn-sm" href="/${esc(doc.lang || 'en')}/academy.html#club">${L('Aʼzo boʻlish', 'Вступить', 'Join the club')}</a></div>`}
      ${staffSide ? '<div class="club-staff"></div>' : ''}</div>`;
  };
  // "Add your class room link": go to the room form on the overview
  document.addEventListener('click', e => {
    if (e.target.closest('[data-room-jump]')) { sessionStorage.setItem('shifo-room-jump', '1'); if (location.hash === '#students') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#students'; }
    const more = e.target.closest('[data-uncap]');
    if (more) { const ul = more.previousElementSibling; ul.classList.toggle('open'); more.innerHTML = ul.classList.contains('open') ? L('Kamroq koʻrsatish', 'Свернуть', 'Show fewer') : more.dataset.all; }
  });
  // long lists: the first 5, then "Show all"
  const capList = (items, render, n = 5) => {
    if (!items.length) return '';
    const all = `${L('Hammasini koʻrsatish', 'Показать все', 'Show all')} (${items.length})`;
    return `<ul class="list${items.length > n ? ' capped' : ''}">${items.map(render).join('')}</ul>${items.length > n ? `<button type="button" class="link show-all" data-uncap data-all="${esc(all)}">${all}</button>` : ''}`;
  };
  const splitLessons = list => {
    const now = Date.now(), end = l => Date.parse(l.start) + (l.minutes || 60) * 60000;
    return { next: list.filter(l => end(l) > now), past: list.filter(l => end(l) <= now).reverse() };
  };

  /* chat: one shared thread per student (student, their teacher, the admin team) */
  const ROLE_T = { student: L('Talaba', 'Студент', 'Student'), teacher: L('Oʻqituvchi', 'Преподаватель', 'Teacher'), admin: L('Administrator', 'Администратор', 'Admin'), ceo: 'CEO', manager: L('Menejer', 'Менеджер', 'Account manager') };
  const linkify = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, '<br>');
  let chatTimer = 0;
  const mountThread = (box, o) => {         // o: { sid (staff) | null (student), title, sub, back }
    clearInterval(chatTimer);
    const params = o.sid ? { student: o.sid } : {};
    box.innerHTML = `<div class="chat-h">${o.back ? `<button type="button" class="icon-btn chat-back" aria-label="Back">${I('arrowl')}</button>` : ''}<div><b>${o.title}</b>${o.sub ? `<span>${o.sub}</span>` : ''}</div></div>
      <div class="chat-list" aria-live="polite">${loading}</div>
      <form class="chat-form"><textarea name="text" rows="1" maxlength="2000" placeholder="${T('Xabar yozing…', 'Напишите сообщение…', 'Write a message…')}" aria-label="Message"></textarea><button class="btn btn-p chat-send" type="submit" aria-label="Send">${I('send')}</button></form>`;
    const listEl = box.querySelector('.chat-list'), f = box.querySelector('form'), ta = f.text;
    let last = '';
    const draw = msgs => {
      const key = msgs.length ? msgs[msgs.length - 1].id + msgs.length : '0';
      if (key === last) return; last = key;
      const near = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 80;
      let day = '';
      listEl.innerHTML = msgs.length ? msgs.map(m => { const d = new Date(m.at), dk = d.toDateString(), sep = dk !== day ? `<p class="chat-day">${dayFmt(d)}</p>` : ''; day = dk;
        return `${sep}<div class="msg${m.from.id === ME_ID ? ' mine' : ''}${m.from.role === 'student' ? '' : ' staff'}">${m.from.id === ME_ID ? '' : `<p class="msg-who">${esc(m.from.name)} · ${ROLE_T[m.from.role] || ''}</p>`}<div class="msg-b">${linkify(m.text)}</div><time>${timeFmt(d)}</time></div>`; }).join('')
        : `<div class="chat-empty">${I('chat')}<p>${o.empty}</p></div>`;
      if (near || !listEl.dataset.ready) listEl.scrollTop = listEl.scrollHeight; listEl.dataset.ready = '1';
    };
    const pull = async () => { try { draw((await api('chat', { params })).messages); unreadPoll(); } catch (e) { if (!listEl.dataset.ready) listEl.innerHTML = failed(e); } };
    pull();
    chatTimer = setInterval(() => { if (!box.isConnected || box.closest('.view').hidden) { clearInterval(chatTimer); return; } if (!document.hidden) pull(); }, 10000);
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); f.requestSubmit(); } });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const text = ta.value.trim(); if (!text) return;
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try { const r = await api('chat-send', { body: { ...(o.sid ? { student: o.sid } : {}), text } }); ta.value = ''; grow(); last = ''; listEl.dataset.ready = ''; draw(r.messages); if (o.sent) o.sent(r.messages); }
      catch (err) { toast(errMsg(err)); }
      btn.disabled = false; ta.focus();
    });
    if (o.back) box.querySelector('.chat-back').addEventListener('click', o.back);
  };
  let unreadPoll = () => {};
  let lastPoll = 0;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastPoll > 60000) { lastPoll = Date.now(); unreadPoll(); } });

  /* homework */
  const hwState = h => h.review ? 'reviewed' : h.submission ? 'in' : 'todo';
  const HWTAG = {
    todo: `<span class="tag warn">${L('Topshirilmagan', 'Не сдано', 'To do')}</span>`,
    in: `<span class="tag rose">${L('Tekshiruvda', 'На проверке', 'Handed in')}</span>`,
    reviewed: `<span class="tag">${I('check')}${L('Tekshirildi', 'Проверено', 'Reviewed')}</span>`
  };
  const dueText = h => h.due ? `${L('Muddat', 'Срок', 'Due')}: ${dayFmt(new Date(h.due + 'T12:00:00'))}` : L('Muddatsiz', 'Без срока', 'No due date');
  const fileCache = {};
  async function fileURL(student, key) {
    if (fileCache[key]) return fileCache[key];
    const blob = await api('file', { params: { key, ...(student ? { student } : {}) }, blob: true });
    return (fileCache[key] = URL.createObjectURL(blob));
  }
  const filesHtml = files => (files || []).length ? `<div class="files">${files.map(f => f.type.startsWith('image/')
    ? `<a class="thumb" href="#" data-file="${esc(f.key)}" data-kind="img" aria-label="${esc(f.name)}"><span class="ph">${I('image')}</span></a>`
    : `<div class="aud" data-file="${esc(f.key)}" data-kind="audio"><span class="ph">${I('mic')}${esc(f.name)}</span></div>`).join('')}</div>` : '';
  async function hydrateFiles(root, student) {
    for (const el of root.querySelectorAll('[data-file]')) {
      try {
        const url = await fileURL(student, el.dataset.file);
        if (el.dataset.kind === 'img') { el.innerHTML = `<img src="${url}" alt="">`; el.href = url; el.target = '_blank'; el.rel = 'noopener'; }
        else el.innerHTML = `<audio controls preload="metadata" src="${url}"></audio>`;
      } catch (e) { el.classList.add('broken'); }
    }
  }
  const answerHtml = h => h.submission ? `<div class="answer-box"><p class="lbl">${L('Javob', 'Ответ', 'Answer')} · ${dayFmt(new Date(h.submission.at))}</p>${h.submission.text ? `<div class="answer">${pre(h.submission.text)}</div>` : ''}${filesHtml(h.submission.files)}</div>` : '';
  const reviewHtml = h => h.review ? `<div class="fb">${h.review.score ? `<span class="score">${h.review.score}/10</span> ` : ''}<b>${L('Oʻqituvchi izohi', 'Отзыв преподавателя', 'Teacher’s feedback')}:</b> ${pre(h.review.feedback || '—')}</div>` : '';

  /* photos: shrink before upload so phone pictures stay small */
  function shrinkImage(file) {
    return new Promise(resolve => {
      if (!/^image\/(jpeg|png|webp|heic|heif)/.test(file.type) && !file.type.startsWith('image/')) return resolve(file);
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1800, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(b => resolve(b && b.size < file.size ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file), 'image/jpeg', .85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  /* student hand-in form */
  function handIn(h, onSaved) {
    const keep = h.submission && !h.review ? (h.submission.files || []).slice() : [];
    const added = [];   // {file, url}
    let rec = null, chunks = [], timer = null;
    const p = openDrawer(`${dHead(esc(h.title), dueText(h))}
      ${h.text ? `<div class="answer" style="margin:6px 0 18px">${pre(h.text)}</div>` : ''}
      <form id="hand-in" novalidate>
        <label>${L('Javobingiz', 'Ваш ответ', 'Your answer')}<textarea name="text" placeholder="">${esc(h.submission && !h.review ? h.submission.text : '')}</textarea></label>
        <div class="attach">
          <label class="btn btn-s btn-sm file-pick">${I('image')}${L('Rasm qoʻshish', 'Добавить фото', 'Add photos')}<input type="file" accept="image/*" multiple hidden data-pick="image"></label>
          <button type="button" class="btn btn-s btn-sm" data-rec ${window.MediaRecorder ? '' : 'hidden'}>${I('mic')}<span>${L('Ovoz yozish', 'Записать голос', 'Record voice')}</span></button>
          <label class="btn btn-s btn-sm file-pick">${I('upload')}${L('Audio fayl', 'Аудиофайл', 'Audio file')}<input type="file" accept="audio/*" hidden data-pick="audio"></label>
        </div>
        <ul class="att-list" id="att"></ul>
        <p class="form-msg" id="hand-msg"></p>
        <button class="btn btn-p" type="submit">${I('upload')}${L('Topshirish', 'Сдать', 'Hand in')}</button>
      </form>`);
    const list = p.querySelector('#att'), msg = p.querySelector('#hand-msg');
    const say = (html, cls) => { msg.innerHTML = html; msg.className = 'form-msg ' + cls; };
    const draw = () => {
      list.innerHTML = keep.map((f, i) => `<li>${f.type.startsWith('image/') ? I('image') : I('mic')}<span>${esc(f.name)}</span><button type="button" class="icon-btn" data-rm-keep="${i}" aria-label="Remove">${I('x')}</button></li>`).join('') +
        added.map((a, i) => `<li>${a.file.type.startsWith('image/') ? `<img src="${a.url}" alt="">` : I('mic')}<span>${esc(a.file.name)}</span><small>${a.file.size < 1048576 ? Math.max(1, Math.round(a.file.size / 1024)) + ' KB' : (a.file.size / 1048576).toFixed(1) + ' MB'}</small><button type="button" class="icon-btn" data-rm="${i}" aria-label="Remove">${I('x')}</button></li>`).join('');
      list.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => { added.splice(+b.dataset.rm, 1); draw(); }));
      list.querySelectorAll('[data-rm-keep]').forEach(b => b.addEventListener('click', () => { keep.splice(+b.dataset.rmKeep, 1); draw(); }));
    };
    const add = async files => {
      for (const f of files) {
        const file = f.type.startsWith('image/') ? await shrinkImage(f) : f;
        if (file.size > 4.4 * 1048576) { say(ERRS.too_big, 'err'); continue; }
        added.push({ file, url: URL.createObjectURL(file) });
      }
      draw();
    };
    p.querySelectorAll('[data-pick]').forEach(inp => inp.addEventListener('change', () => { add([...inp.files]); inp.value = ''; }));
    const recBtn = p.querySelector('[data-rec]');
    recBtn.addEventListener('click', async () => {
      if (rec) { rec.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
        rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 48000 } : { audioBitsPerSecond: 48000 });
        chunks = []; const t0 = Date.now();
        rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        rec.onstop = () => {
          stream.getTracks().forEach(t => t.stop()); clearInterval(timer);
          const mime = (rec.mimeType || 'audio/webm').split(';')[0], ext = mime.includes('mp4') ? 'm4a' : 'webm';
          const n = added.filter(a => a.file.type.startsWith('audio/')).length + 1;
          add([new File(chunks, `voice-${n}.${ext}`, { type: mime })]);
          rec = null; recBtn.classList.remove('recording'); recBtn.querySelector('span').innerHTML = L('Ovoz yozish', 'Записать голос', 'Record voice');
        };
        rec.start(); recBtn.classList.add('recording');
        const tick = () => { const s = Math.floor((Date.now() - t0) / 1000); recBtn.querySelector('span').innerHTML = `${L('Toʻxtatish', 'Стоп', 'Stop')} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s >= 600) rec && rec.stop(); };
        tick(); timer = setInterval(tick, 500);
      } catch (e) { say(L('Mikrofonga ruxsat berilmadi.', 'Нет доступа к микрофону.', 'Microphone access was not allowed.'), 'err'); }
    });
    p.querySelector('#hand-in').addEventListener('submit', async e => {
      e.preventDefault();
      if (rec) rec.stop();
      const f = e.target, text = f.text.value.trim();
      if (!text && !keep.length && !added.length) return say(ERRS.empty, 'err');
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try {
        const files = keep.slice();
        for (let i = 0; i < added.length; i++) {
          say(`${L('Yuklanmoqda', 'Загрузка', 'Uploading')} ${i + 1}/${added.length}…`, 'ok');
          const a = added[i];
          const r = await api('upload', { params: { hw: h.id, name: a.file.name, type: a.file.type || 'application/octet-stream' }, raw: a.file });
          files.push(r.file);
        }
        say(L('Saqlanmoqda…', 'Сохраняем…', 'Saving…'), 'ok');
        const r = await api('submit', { body: { id: h.id, text, files } });
        closeDrawer(); onSaved(r.homework);
        toast(L('Topshirildi. Oʻqituvchingiz tekshiradi.', 'Сдано. Преподаватель проверит.', 'Handed in. Your teacher will review it.'));
      } catch (err) { say(errMsg(err), 'err'); btn.disabled = false; }
    });
  }

  /* ================= Speaking practice (AI) ================= */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const LV = { b1: 1, b2: 2, c1: 3 };
  const tr = o => o ? L(esc(o.uz || o.en), esc(o.ru || o.en), esc(o.en)) : '';
  const CRIT = [['fluency', L('Ravonlik', 'Беглость', 'Fluency')], ['vocabulary', L('Soʻz boyligi', 'Словарный запас', 'Vocabulary')], ['grammar', L('Grammatika', 'Грамматика', 'Grammar')], ['clarity', L('Aniqlik', 'Ясность', 'Clarity')], ['task', L('Vazifa', 'Задание', 'Task')]];
  let VOICE = null;
  const pickVoice = () => {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang));
    VOICE = vs.find(v => /Google US English|Samantha|Natural|Aria|Jenny|Ava/i.test(v.name)) || vs.find(v => /en[-_]US/i.test(v.lang)) || vs[0] || null;
  };
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  const sayAloud = (text, level, on) => {
    if (!on || !window.speechSynthesis || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (VOICE) u.voice = VOICE;
    u.lang = (VOICE && VOICE.lang) || 'en-US'; u.rate = level === 'b1' ? .9 : 1;
    speechSynthesis.speak(u);
  };
  const scoreChart = list => {
    const pts = list.filter(s => s.eval).slice(0, 12).reverse();
    if (pts.length < 2) return `<p class="muted" style="font-size:.92rem">${L('Ikki va undan koʻp mashgʻulotdan keyin bu yerda rivojlanish grafigi chiqadi.', 'После двух и более занятий здесь появится график прогресса.', 'After two or more sessions, your progress chart appears here.')}</p>`;
    const W = 320, H = 120, P = 14, x = i => P + i * (W - 2 * P) / (pts.length - 1), y = v => H - P - (v - 1) * (H - 2 * P) / 9;
    const line = pts.map((s, i) => `${x(i).toFixed(1)},${y(s.eval.overall).toFixed(1)}`).join(' ');
    return `<svg class="spark-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Scores"><line x1="${P}" x2="${W - P}" y1="${y(5)}" y2="${y(5)}" class="mid"/><polyline points="${line}"/>${pts.map((s, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(s.eval.overall).toFixed(1)}" r="4"><title>${s.eval.overall}/10</title></circle>`).join('')}</svg>`;
  };
  const resultHtml = (s, sc) => {
    const e = s.eval;
    if (!e) return `<div class="card"><h3>${s.note === 'too_short' ? L('Baholash uchun juda qisqa', 'Слишком коротко для оценки', 'Too short to score') : L('Baho hali tayyor emas', 'Оценка ещё не готова', 'Not scored yet')}</h3><p class="muted" style="margin-top:8px">${s.note === 'too_short' ? L('Baho olish uchun kamida 3 marta gapiring.', 'Чтобы получить оценку, ответьте хотя бы 3 раза.', 'Speak at least 3 times to get a score.') : L('Qayta urinib koʻring.', 'Попробуйте ещё раз.', 'Please try again.')}</p></div>`;
    return `<div class="sp-result">
      <div class="card sp-score"><div class="big"><b>${e.overall}</b><span>/10</span></div><div><p class="k">${sc ? tr(sc.title) : ''}</p><p>${L('Koʻrsatilgan daraja', 'Показанный уровень', 'Level shown')}: <b>${esc(e.level_shown)}</b></p><p class="muted">${esc(e.summary)}</p></div></div>
      <div class="card"><h3>${L('Mezonlar', 'Критерии', 'Scores')}</h3><div class="bars">${CRIT.map(([k, t]) => `<div class="bar"><span>${t}</span><i style="--v:${e.scores[k] * 10}%"></i><b>${e.scores[k]}</b></div>`).join('')}</div></div>
      ${e.strengths.length ? `<div class="card"><h3>${L('Yaxshi chiqdi', 'Получилось хорошо', 'What went well')}</h3><ul class="ticks">${e.strengths.map(x => `<li>${I('check')}${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${e.corrections.length ? `<div class="card"><h3>${L('Tuzatishlar', 'Исправления', 'Corrections')}</h3><div class="fixes">${e.corrections.map(c => `<div class="fix"><p class="said">${esc(c.said)}</p><p class="better">${I('arrow')}${esc(c.better)}</p><p class="why">${esc(c.why)}</p></div>`).join('')}</div></div>` : ''}
      <div class="card next"><p class="k">${I('sparkle')}${L('Keyingi qadam', 'Следующий шаг', 'Practise next')}</p><p>${esc(e.next_step)}</p></div>
    </div>`;
  };
  const transcriptHtml = s => `<div class="chat static">${s.turns.map(t => `<div class="msg ${t.r}"><p>${esc(t.t)}</p></div>`).join('')}</div>`;

  /* ================= start ================= */
  (async function start() {
    USER = await auth.user();
    if (!USER) { location.replace('login.html'); return; }
    ME_ID = USER.id || '';
    const roles = rolesOf(USER), isCeo = roles.includes('ceo'), isManager = roles.includes('manager');
    const isAdmin = roles.includes('admin') || isCeo, isMoney = isAdmin || isManager;        // isAdmin: admin or CEO (everything)
    const isTeacher = isMoney || roles.includes('teacher'), isLimited = isTeacher && !isMoney;  // isTeacher: any staff; isLimited: a teacher only
    const isClinic = isAdmin || roles.includes('clinic');
    canSetRooms = isMoney;
    if (page === 'teacher' && !isTeacher && !isClinic) { location.replace('student.html'); return; }
    if (page === 'student' && (isTeacher || isClinic)) { location.replace('teacher.html'); return; }
    if (page === 'teacher') {   /* show only the screens this account may use */
      const can = k => k === 'bookings' ? isClinic : k === 'leads' ? isMoney : isTeacher;
      ALLOWED = views.map(x => x.id.slice(5)).filter(can);
      navLinks.forEach(a => { if (!can(a.dataset.view)) a.hidden = true; });
    }
    moreMenu();
    const name = nameOf(USER), level = ['b1', 'b2', 'c1'].find(l => roles.includes(l));
    document.getElementById('me').innerHTML = `<span class="avatar${isTeacher ? ' c3' : ''}">${esc(initials(name))}</span><div><b>${esc(name)}</b><span>${isTeacher || isClinic ? (isCeo ? 'CEO' : isAdmin ? L('Administrator', 'Администратор', 'Admin') : isManager ? L('Hisob menejeri', 'Аккаунт-менеджер', 'Account manager') : isTeacher ? L('Oʻqituvchi', 'Преподаватель', 'Teacher') : L('Klinika', 'Клиника', 'Clinic')) : 'Medical English' + (level ? ' · ' + level.toUpperCase() : '')}</span></div><a href="login.html" data-logout aria-label="Log out">${I('logout')}</a>`;
    document.querySelectorAll('#me [data-logout]').forEach(a => a.addEventListener('click', async e => { e.preventDefault(); await auth.logout(); location.replace('login.html'); }));
    const last = (() => { try { return JSON.parse(localStorage.getItem('shifo-last-' + page) || 'null'); } catch (e) { return null; } })();
    const rerender = (...keys) => keys.forEach(k => { rendered[k] = false; const v = document.getElementById('view-' + k); if (v && !v.hidden && RENDER[k]) { rendered[k] = true; RENDER[k](v); } });

    /* ---------------- STUDENT ---------------- */
    if (page === 'student') {
      let D = null;
      const load = async () => D || (D = await api('me'));
      const setCounts = () => document.querySelectorAll('[data-hw-count]').forEach(c => { const n = D ? D.homework.filter(h => hwState(h) === 'todo').length : 0; c.textContent = n; c.hidden = !n; });
      load().then(setCounts).catch(() => {});

      RENDER.overview = async v => {
        v.innerHTML = loading;
        try { await load(); } catch (e) { v.innerHTML = failed(e); return; }
        const { next } = splitLessons(D.schedule), todo = D.homework.filter(h => hwState(h) === 'todo');
        const fb = D.homework.find(h => h.review);
        const due = (D.payments || []).find(p => p.status !== 'paid');
        const payBar = due ? `<a class="pay-due${due.status === 'overdue' ? ' late' : ''}" href="#payments">${I('wallet')}<span><b>${monthFmt(due.month)}: ${due.status === 'overdue' ? L('toʻlov muddati oʻtgan', 'оплата просрочена', 'payment overdue') : L('toʻlov kutilmoqda', 'ожидается оплата', 'payment due')}</b> ${L('Batafsil', 'Подробнее', 'See details')}</span></a>` : '';
        v.innerHTML = `${payBar}<div class="grid g21">
          <div class="card hello"><svg class="bg"><use href="#mark-light"/></svg>
            <h2>${L('Salom', 'Здравствуйте', 'Hello')}, ${esc(name.split(' ')[0])}!</h2>
            <p>${level ? L(`Sizning darajangiz: ${level.toUpperCase()}`, `Ваш уровень: ${level.toUpperCase()}`, `Your level: ${level.toUpperCase()}`) : L('Kursingiz, darslaringiz va vazifalaringiz shu yerda.', 'Здесь ваш курс, занятия и задания.', 'Your course, lessons and homework are here.')}</p>
            <div class="actions"><a class="btn btn-w" href="#course">${I('book')}${last ? L('Davom ettirish', 'Продолжить', 'Continue the course') : L('Kursni ochish', 'Открыть курс', 'Open my course')}</a><a class="btn btn-ghost" href="#schedule">${I('calendar')}${L('Jadval', 'Расписание', 'Schedule')}</a></div></div>
          <div class="card kpi"><p class="k">${I('edit')}${L('Uy vazifasi', 'Домашка', 'Homework')}</p><b>${todo.length}</b><small>${L('topshirish kerak', 'нужно сдать', 'to hand in')}</small></div>
        </div>
        ${next[0] ? `<div style="margin-top:18px">${nextCard(next[0], false, '')}</div>` : ''}
        ${D.club ? `<div style="margin-top:18px">${clubCard(D.club, false)}</div>` : ''}
        <div style="margin-top:18px">${packageCard(D.balance, L('Mening paketim', 'Мой пакет', 'My package'))}</div>
        <div class="grid g2 ov-pair" style="margin-top:18px">
          <div class="card"><div class="card-h"><h3>${L('Keyingi darslar', 'Ближайшие занятия', 'Next lessons')}</h3><a class="link" href="#schedule">${L('Hammasi', 'Все', 'See all')}</a></div>
            ${next.length > 1 ? `<ul class="list">${next.slice(1, 4).map(l => lessonItem(l)).join('')}</ul>` : `<p class="muted">${next.length ? L('Keyingi darsdan keyin hozircha dars yoʻq.', 'После следующего занятия пока ничего нет.', 'Nothing planned after the next lesson yet.') : L('Hozircha rejalashtirilgan dars yoʻq.', 'Пока нет запланированных занятий.', 'No lessons planned yet.')}</p>`}</div>
          <div class="card"><div class="card-h"><h3>${L('Uy vazifasi', 'Домашнее задание', 'Homework')}</h3><a class="link" href="#homework">${L('Hammasi', 'Все', 'See all')}</a></div>
            ${todo.length ? todo.slice(0, 3).map(h => `<div class="hwi slim"><span class="ico">${I('edit')}</span><div><b>${esc(h.title)}</b><span class="meta">${dueText(h)}</span></div>${HWTAG.todo}</div>`).join('') : `<p class="muted">${L('Topshirilmagan vazifa yoʻq.', 'Несданных заданий нет.', 'Nothing to hand in.')}</p>`}
            ${fb ? `<p style="margin:18px 0 8px;font-weight:600;color:var(--ink);font-size:.95rem">${L('Oxirgi izoh', 'Последний отзыв', 'Latest feedback')}</p><div class="hwi slim"><span class="ico">${I('check')}</span><div><b>${esc(fb.title)}</b><span class="meta">${esc((fb.review.feedback || '').slice(0, 140))}</span></div>${fb.review.score ? `<span class="score">${fb.review.score}/10</span>` : ''}</div>` : ''}</div>
        </div>
        <div class="card rv-card" style="margin-top:18px" id="my-rv">${loading}</div>`;
        const box = v.querySelector('#my-rv');
        const paint = (r, nm) => {
          box.innerHTML = r ? `<div class="card-h"><h3>${L('Sizning fikringiz', 'Ваш отзыв', 'Your review')}</h3><span class="tag ${r.ok ? '' : 'warn'}">${r.ok ? L('Chop etilgan', 'Опубликован', 'Published') : L('Tekshirilmoqda', 'На проверке', 'Waiting for approval')}</span></div>
              ${starsHtml(r.stars)}<p class="rv-text">${pre(r.text)}</p><button type="button" class="btn btn-s btn-sm" data-rv-edit>${I('edit')}${L('Tahrirlash', 'Изменить', 'Edit')}</button>`
            : `<div class="rv-empty"><span class="fi">${I('star')}</span><div><h3>${L('Kurs sizga yoqyaptimi?', 'Как вам курс?', 'How is your course going?')}</h3><p class="muted">${L('Fikringiz boshqa talabalarga tanlashda yordam beradi.', 'Ваш отзыв поможет другим студентам сделать выбор.', 'A short review helps other students decide.')}</p></div><button type="button" class="btn btn-p btn-sm" data-rv-edit>${I('star')}${L('Fikr qoldirish', 'Оставить отзыв', 'Write a review')}</button></div>`;
          box.querySelector('[data-rv-edit]').addEventListener('click', () => reviewForm(r, nm || name, nr => paint(nr, nm)));
        };
        api('my-review').then(r => paint(r.review, r.name || name), () => { box.remove(); });
      };

      RENDER.course = v => renderCourse(v, { level, edition: 'student' });

      RENDER.schedule = async v => {
        v.innerHTML = loading;
        try { await load(); } catch (e) { v.innerHTML = failed(e); return; }
        const { next, past } = splitLessons(D.schedule);
        const TTs = D.timetable && D.timetable.slots && D.timetable.slots.length ? D.timetable : null;
        v.innerHTML = `${next[0] ? `<div style="margin-bottom:18px">${nextCard(next[0], false, '')}</div>` : ''}${TTs ? `<div class="card tt-card" style="margin-bottom:18px"><div class="card-h"><h3>${L('Haftalik jadval', 'Расписание на неделю', 'Weekly timetable')}</h3><span class="muted" style="font-size:.88rem">${L('Vaqt', 'Время', 'Times')}: ${esc(tzName(TTs.tz))}</span></div><div class="tt-chips">${ttChips(TTs)}</div></div>` : ''}
          <div class="card"><div class="card-h"><h3>${L('Keyingi darslar', 'Ближайшие занятия', 'Upcoming lessons')}</h3><span class="tag rose">${L('Onlayn', 'Онлайн', 'Online')}</span></div>
          ${next.length ? capList(next, l => lessonItem(l)) : `<p class="muted">${L('Oʻqituvchingiz darslarni qoʻshganda shu yerda koʻrinadi.', 'Занятия появятся здесь, когда преподаватель их добавит.', 'Lessons appear here when your teacher adds them.')}</p>`}</div>
          ${past.length ? `<div class="card" style="margin-top:18px"><div class="card-h"><h3>${L('Oʻtgan darslar', 'Прошедшие занятия', 'Past lessons')}</h3></div>${capList(past.slice(0, 30), l => lessonItem(l))}</div>` : ''}
          <p class="note">${L('Vaqt sizning mahalliy vaqtingizda. Havola dars boshlanishidan 15 daqiqa oldin ochiladi.', 'Время указано по вашему часовому поясу. Ссылка откроется за 15 минут до начала.', 'Times are in your local time. The link opens 15 minutes before the lesson.')}</p>`;
      };

      RENDER.homework = async v => {
        v.innerHTML = loading;
        try { await load(); } catch (e) { v.innerHTML = failed(e); return; }
        const card = h => {
          const st = hwState(h);
          return `<div class="hwi hw-card"><span class="ico">${I(st === 'reviewed' ? 'check' : 'edit')}</span>
            <div><b>${esc(h.title)}</b><span class="meta">${dueText(h)}${h.submission ? ' · ' + L('Topshirildi', 'Сдано', 'Handed in') + ' ' + dayFmt(new Date(h.submission.at)) : ''}</span></div>
            <div class="hw-act">${HWTAG[st]}${st !== 'reviewed' ? `<button type="button" class="btn ${st === 'todo' ? 'btn-p' : 'btn-s'} btn-sm" data-hand="${esc(h.id)}">${I('upload')}${st === 'todo' ? L('Topshirish', 'Сдать', 'Hand in') : L('Oʻzgartirish', 'Изменить', 'Change')}</button>` : ''}</div>
            ${h.text ? `<div class="task">${pre(h.text)}</div>` : ''}
            ${answerHtml(h)}${reviewHtml(h)}</div>`;
        };
        const groups = [['todo', L('Topshirish kerak', 'Нужно сдать', 'To hand in')], ['in', L('Tekshiruvda', 'На проверке', 'Waiting for review')], ['reviewed', L('Tekshirildi', 'Проверено', 'Reviewed')]];
        v.innerHTML = D.homework.length ? groups.map(([k, t]) => { const items = D.homework.filter(h => hwState(h) === k); return items.length ? `<h3 class="grp">${t} · ${items.length}</h3><div class="hw">${items.map(card).join('')}</div>` : ''; }).join('')
          : `<div class="card"><h3>${L('Hozircha uy vazifasi yoʻq', 'Пока нет домашних заданий', 'No homework yet')}</h3><p class="muted" style="margin-top:8px">${L('Oʻqituvchingiz vazifa berganda shu yerda paydo boʻladi.', 'Задания появятся здесь, когда преподаватель их даст.', 'Homework appears here when your teacher sets it.')}</p></div>`;
        v.querySelectorAll('[data-hand]').forEach(b => b.addEventListener('click', () => handIn(D.homework.find(h => h.id === b.dataset.hand), hw => { D.homework = hw; setCounts(); rerender('homework', 'overview'); })));
        hydrateFiles(v);
      };

      RENDER.speaking = async v => {
        v.innerHTML = loading;
        let D2; try { D2 = await speakApi('list'); } catch (e) { v.innerHTML = failed(e); return; }
        const SC = D2.scenarios, scOf = id => SC.find(x => x.id === id);
        const mine = LV[level] || 1;
        const open = D2.sessions.find(s => !s.ended && Date.now() - Date.parse(s.started) < D2.maxMinutes * 60000);
        const scored = D2.sessions.filter(s => s.eval), avg = scored.length ? (scored.slice(0, 5).reduce((a, s) => a + s.eval.overall, 0) / Math.min(5, scored.length)).toFixed(1) : '—';
        const sorted = SC.filter(x => LV[x.level] <= mine).sort((a, b) => (b.level === level) - (a.level === level) || LV[b.level] - LV[a.level]);
        v.innerHTML = `<div class="grid g21">
            <div class="card hello sp-hello"><svg class="bg"><use href="#mark-light"/></svg>
              <h2>${L('AI bilan nutq mashqi', 'Разговорная практика с AI', 'Speaking practice with AI')}</h2>
              <p>${L('Vaziyatni tanlang, AI bilan ingliz tilida gaplashing va baho hamda tuzatishlarni oling.', 'Выберите ситуацию, поговорите с AI по-английски и получите оценку и исправления.', 'Pick a scene, talk with the AI in English, and get scores and corrections.')}</p>
              <p class="sp-left">${open ? I('mic') + L('Boshlangan mashgʻulotingiz bor.', 'У вас есть начатая практика.', 'You have a session in progress.') : D2.left > 0 ? I('check') + L('Bugun 1 ta mashgʻulot mavjud', 'Сегодня доступна 1 практика', '1 session available today') : I('clock') + L('Bugungi mashgʻulot bajarildi. Keyingisi ertaga.', 'Сегодняшняя практика пройдена. Следующая завтра.', 'Today’s session is done. Next one tomorrow.')}</p>
              ${open ? `<div class="actions"><button type="button" class="btn btn-w" data-resume="${esc(open.id)}">${I('mic')}${L('Davom ettirish', 'Продолжить', 'Continue')}</button></div>` : ''}
            </div>
            <div class="card"><div class="card-h"><h3>${L('Rivojlanish', 'Прогресс', 'Progress')}</h3><span class="avg"><b>${avg}</b>/10</span></div>${scoreChart(D2.sessions)}<p class="muted" style="font-size:.82rem;margin-top:6px">${L('Oxirgi 5 ta mashgʻulotning oʻrtachasi', 'Среднее за последние 5 практик', 'Average of your last 5 sessions')}</p></div>
          </div>
          ${!SR ? `<div class="callout" style="margin-top:18px">${I('mic')}<span>${L('Ovozli kiritish Chrome, Edge yoki Safari’da ishlaydi. Bu brauzerda javobni yozishingiz mumkin.', 'Голосовой ввод работает в Chrome, Edge или Safari. В этом браузере можно печатать ответы.', 'Voice input works in Chrome, Edge or Safari. In this browser you can type your answers.')}</span></div>` : ''}
          <h3 class="grp" style="margin-top:28px">${L('Vaziyatni tanlang', 'Выберите ситуацию', 'Choose a scene')}</h3>
          <div class="grid g3 scenes">${sorted.map(x => `<div class="card scene"><div class="card-h" style="margin-bottom:10px"><span class="tag ${x.level === level ? 'rose' : 'grey'}">${x.level.toUpperCase()}</span><span class="muted who">${tr(x.who)}</span></div>
            <h3>${tr(x.title)}</h3><p class="muted">${tr(x.goal)}</p>
            <button type="button" class="btn ${x.level === level ? 'btn-p' : 'btn-s'} btn-sm" data-start="${esc(x.id)}" ${D2.left > 0 && !open ? '' : 'disabled'}>${I('mic')}${L('Boshlash', 'Начать', 'Start')}</button></div>`).join('')}</div>
          ${D2.sessions.length ? `<div class="card" style="margin-top:18px"><div class="card-h"><h3>${L('Oʻtgan mashgʻulotlar', 'Прошлые практики', 'Past sessions')}</h3></div><ul class="list">${D2.sessions.filter(s => s.ended).map(s => { const d = new Date(s.started), sc = scOf(s.scenario); return `<li>${dateBlock(d)}<div class="what"><b>${sc ? tr(sc.title) : esc(s.scenario)}</b><span>${dayFmt(d)} · ${s.turns} ${L('javob', 'ответов', 'replies')}</span></div>${s.eval ? `<button type="button" class="btn btn-s btn-sm" data-result="${esc(s.id)}"><b>${s.eval.overall}/10</b></button>` : s.note === 'score_failed' ? `<button type="button" class="btn btn-p btn-sm" data-rescore="${esc(s.id)}">${L('Baholash', 'Оценить', 'Get score')}</button>` : `<span class="tag grey">${L('Baholanmadi', 'Без оценки', 'Not scored')}</span>`}</li>`; }).join('')}</ul></div>` : ''}`;

        v.querySelectorAll('[data-start]').forEach(b => b.addEventListener('click', async () => {
          b.disabled = true;
          try { const r = await speakApi('start', { body: { scenario: b.dataset.start } }); room(v, r.session, scOf(r.session.scenario)); }
          catch (e) { toast(errMsg(e)); b.disabled = false; }
        }));
        v.querySelectorAll('[data-resume]').forEach(b => b.addEventListener('click', async () => {
          try { const r = await speakApi('session', { params: { id: b.dataset.resume } }); room(v, r.session, scOf(r.session.scenario)); } catch (e) { toast(errMsg(e)); }
        }));
        const showResult = (s, sc) => { const p = openDrawer(`${dHead(sc ? tr(sc.title) : '', dayFmt(new Date(s.started)))}${resultHtml(s, sc)}<details class="tx"><summary>${L('Suhbat matni', 'Текст разговора', 'Transcript')}</summary>${transcriptHtml(s)}</details>`); p.classList.add('wide'); };
        v.querySelectorAll('[data-result]').forEach(b => b.addEventListener('click', async () => {
          try { const r = await speakApi('session', { params: { id: b.dataset.result } }); showResult(r.session, scOf(r.session.scenario)); } catch (e) { toast(errMsg(e)); }
        }));
        v.querySelectorAll('[data-rescore]').forEach(b => b.addEventListener('click', async () => {
          b.disabled = true;
          try { const r = await speakApi('finish', { body: { id: b.dataset.rescore, lang: doc.lang } }); showResult(r.session, scOf(r.session.scenario)); rerender('speaking'); }
          catch (e) { toast(errMsg(e)); b.disabled = false; }
        }));

        /* the conversation */
        function room(v, S, sc) {
          let voiceOn = true, rec = null, busy = false, finished = false;
          const maxT = D2.maxTurns, mineCount = () => S.turns.filter(t => t.r === 'me').length;
          v.innerHTML = `<div class="card room">
              <div class="room-h"><div><p class="k"><span class="tag rose">${esc(S.level.toUpperCase())}</span> ${sc ? tr(sc.who) : ''}</p><h3>${sc ? tr(sc.title) : ''}</h3><p class="muted sc-goal">${sc ? tr(sc.goal) : ''}</p></div>
                <div class="room-tools"><span class="turns" id="turns"></span><button type="button" class="icon-btn" id="voice" aria-label="Voice">${I('volume')}</button><button type="button" class="btn btn-s btn-sm" id="end" title="${{ uz: 'Tugatish va baho olish', ru: 'Завершить и получить оценку', en: 'Finish and get feedback' }[doc.lang] || ''}">${I('check')}${L('Tugatish', 'Завершить', 'Finish')}</button></div></div>
              <div class="chat" id="chat" aria-live="polite"></div>
              <div class="talk">
                ${SR ? `<button type="button" class="mic" id="mic" aria-label="Speak">${I('mic')}</button><p class="hint" id="hint">${L('Bosing va gapiring', 'Нажмите и говорите', 'Tap and speak')}</p>` : ''}
                <form class="type" id="type"><input name="t" autocomplete="off" maxlength="600" placeholder="${{ uz: 'Yoki shu yerga yozing…', ru: 'Или напишите здесь…', en: 'Or type here…' }[doc.lang] || ''}"><button class="icon-btn" type="submit" aria-label="Send">${I('send')}</button></form>
              </div>
            </div>`;
          const chat = v.querySelector('#chat'), hint = v.querySelector('#hint'), mic = v.querySelector('#mic'), form = v.querySelector('#type');
          const counter = () => { v.querySelector('#turns').innerHTML = `${mineCount()}/${maxT}`; };
          const add = (r, t, cls) => { const d = document.createElement('div'); d.className = `msg ${r}${cls ? ' ' + cls : ''}`; d.innerHTML = `<p>${esc(t)}</p>${r === 'ai' && window.speechSynthesis ? `<button type="button" class="replay" aria-label="Play">${I('play')}</button>` : ''}`; const rb = d.querySelector('.replay'); if (rb) rb.addEventListener('click', () => sayAloud(t, S.level, true)); chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d; };
          S.turns.forEach(t => add(t.r, t.t)); counter();
          const last = S.turns[S.turns.length - 1]; if (last && last.r === 'ai') sayAloud(last.t, S.level, voiceOn);
          v.querySelector('#voice').addEventListener('click', e => { voiceOn = !voiceOn; e.currentTarget.innerHTML = I(voiceOn ? 'volume' : 'mute'); if (!voiceOn && window.speechSynthesis) speechSynthesis.cancel(); });
          async function send(text) {
            text = (text || '').trim(); if (!text || busy || finished) return;
            busy = true; add('me', text); const wait = add('ai', '…', 'typing');
            try {
              const r = await speakApi('turn', { body: { id: S.id, text } });
              S.turns.push({ r: 'me', t: text }, { r: 'ai', t: r.reply });
              wait.remove(); add('ai', r.reply); counter(); sayAloud(r.reply, S.level, voiceOn);
              if (r.turns >= maxT) finish();
            } catch (e) {
              wait.remove(); chat.lastChild.classList.add('unsent');
              if (e.code === 'time_up' || e.code === 'ended') finish(); else toast(errMsg(e));
            } finally { busy = false; }
          }
          form.addEventListener('submit', e => { e.preventDefault(); const t = form.t.value; form.t.value = ''; send(t); });
          if (mic) mic.addEventListener('click', () => {
            if (rec) { rec.stop(); return; }
            if (busy || finished) return;
            if (window.speechSynthesis) speechSynthesis.cancel();
            rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.continuous = false;
            let fin = '';
            rec.onresult = e => { let mid = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t; else mid += t; } hint.textContent = (fin + mid) || '…'; };
            rec.onerror = e => { hint.innerHTML = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? L('Mikrofonga ruxsat bering yoki yozing.', 'Разрешите доступ к микрофону или печатайте.', 'Allow the microphone, or type instead.') : L('Eshitilmadi. Qayta bosing.', 'Не расслышали. Нажмите ещё раз.', 'Didn’t catch that. Tap again.'); };
            rec.onend = () => { mic.classList.remove('on'); rec = null; const t = fin.trim(); if (t) { hint.innerHTML = L('Bosing va gapiring', 'Нажмите и говорите', 'Tap and speak'); send(t); } };
            mic.classList.add('on'); hint.innerHTML = L('Tinglayapman…', 'Слушаю…', 'Listening…');
            try { rec.start(); } catch (e) { mic.classList.remove('on'); rec = null; }
          });
          async function finish() {
            if (finished) return; finished = true;
            if (rec) rec.stop(); if (window.speechSynthesis) speechSynthesis.cancel();
            v.innerHTML = `<div class="card sp-wait">${I('sparkle')}<h3>${L('Nutqingiz baholanmoqda…', 'Оцениваем вашу речь…', 'Scoring your speaking…')}</h3><p class="muted">${L('Bir necha soniya.', 'Несколько секунд.', 'A few seconds.')}</p></div>`;
            let r; try { r = await speakApi('finish', { body: { id: S.id, lang: doc.lang } }); }
            catch (e) { toast(errMsg(e)); rendered.speaking = false; RENDER.speaking(v); return; }
            v.innerHTML = `<button type="button" class="link back" data-back>${I('arrowl')}${L('Nutq mashqi', 'Разговорная практика', 'Speaking practice')}</button>${resultHtml(r.session, sc)}<details class="tx card"><summary>${L('Suhbat matni', 'Текст разговора', 'Transcript')}</summary>${transcriptHtml(r.session)}</details>`;
            v.querySelector('[data-back]').addEventListener('click', () => RENDER.speaking(v));
          }
          v.querySelector('#end').addEventListener('click', finish);
          const left = Date.parse(S.started) + D2.maxMinutes * 60000 - Date.now();
          setTimeout(() => { if (!finished && v.isConnected) finish(); }, Math.max(1000, left));
        }
      };

      RENDER.messages = async v => {
        v.innerHTML = `<div class="card chat-card solo"></div><p class="note">${L('Oʻqituvchingiz va Shifo Life jamoasi koʻradi. Odatda bir kun ichida javob beramiz.', 'Видят ваш преподаватель и команда Shifo Life. Обычно отвечаем в течение дня.', 'Your teacher and the Shifo Life team see this. We usually answer within a day.')}</p>`;
        mountThread(v.querySelector('.chat-card'), { sid: null, title: L('Shifo Life jamoasi', 'Команда Shifo Life', 'Shifo Life team'), sub: L('Oʻqituvchingiz va administratorlar', 'Ваш преподаватель и администраторы', 'Your teacher and the admins'),
          empty: L('Savolingiz bormi? Shu yerga yozing: dars, toʻlov yoki boshqa narsa haqida.', 'Есть вопрос? Напишите здесь: про занятия, оплату или что-то ещё.', 'Have a question? Write here: about lessons, payments or anything else.') });
      };
      unreadPoll = async () => { try { const n = (await api('chat-unread')).unread; document.querySelectorAll('[data-msg-count]').forEach(c => { c.textContent = n; c.hidden = !n; }); } catch (e) {} };
      unreadPoll(); setInterval(() => { if (!document.hidden) unreadPoll(); }, 120000);
      RENDER.payments = async v => {
        v.innerHTML = loading;
        try { await load(); } catch (e) { v.innerHTML = failed(e); return; }
        const P = D.payments || [], B = D.balance || [];
        const PT = payTags();
        const hist = B.map(m => `<tr><td><b>${monthFmt(m.month)}</b><br><span class="muted" style="font-size:.85rem">${m.name ? esc(m.name) + (m.of ? ` · ${L(`${m.part}/${m.of}-oy`, `${m.part}/${m.of} мес.`, `month ${m.part}/${m.of}`)}` : '') : L('Paketsiz', 'Без пакета', 'No package')}</span></td>${['teach', 'speak', 'mentor'].map(k => { const p = m.parts[k]; return `<td>${p.unl ? `${num(p.used)} / ∞` : `${num(p.used)} / ${num(p.own + p.carry)}${p.over ? ` <span class="tag bad">+${num(p.over)}</span>` : ''}`}</td>`; }).join('')}<td>${(P.find(x => x.month === m.month) || {}).status ? PT[P.find(x => x.month === m.month).status] : m.of && m.part > 1 ? `<span class="muted" style="font-size:.85rem">${L(`${monthFmt(m.from)} toʻlovida`, `в оплате за ${monthFmt(m.from)}`, `in the ${monthFmt(m.from)} payment`)}</span>` : ''}</td></tr>`).join('');
        v.innerHTML = `${packageCard(B, L('Shu oy', 'Этот месяц', 'This month'))}
          <div class="card" style="margin-top:18px"><div class="card-h"><h3>${L('Oylar boʻyicha', 'По месяцам', 'Month by month')}</h3><span class="muted" style="font-size:.9rem">${L('ishlatildi / jami', 'использовано / всего', 'used / total')}</span></div>
            ${B.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${L('Oy', 'Месяц', 'Month')}</th><th>${KIND.teach}, ${UNIT('teach')}</th><th>${KIND.speak}, ${UNIT('speak')}</th><th>${KIND.mentor}</th><th>${L('Toʻlov', 'Оплата', 'Payment')}</th></tr></thead><tbody>${hist}</tbody></table></div>`
              : `<p class="muted">${L('Hozircha maʼlumot yoʻq.', 'Пока нет данных.', 'Nothing here yet.')}</p>`}
            <p class="note">${L('Oyning oxirida ishlatilmagan soatlar keyingi oyga bir marta oʻtadi. 24 soatdan kam vaqt qolganda bekor qilingan yoki qoldirilgan dars hisoblanadi.', 'Неиспользованные часы переходят на следующий месяц один раз. Занятие, отменённое менее чем за 24 часа, или пропущенное, засчитывается.', 'Unused hours move to the next month once. A lesson cancelled less than 24 hours before, or missed, counts as used.')}</p></div>
          ${P.length ? `<div class="card" style="margin-top:18px"><div class="card-h"><h3>${L('Toʻlovlar', 'Оплаты', 'Payments')}</h3><span class="muted" style="font-size:.9rem">USD</span></div><div class="months">${P.map(p => `<div class="month ${p.status}"><b>${monthFmt(p.month)}</b><span>${p.amount ? money(p.amount) : ''}</span><div>${PT[p.status]}</div>${p.note ? `<span class="pnote">${esc(p.note)}</span>` : ''}</div>`).join('')}</div>
            <p class="note">${L('Toʻlov boʻyicha savollar boʻlsa, bizga yozing.', 'Вопросы по оплате? Напишите нам.', 'Questions about a payment? Write to us.')} <a class="link" href="#messages">${L('Xabar yozish', 'Написать', 'Send a message')}</a></p></div>` : ''}`;
      };
    }

    /* ---------------- TEACHER / ADMIN ---------------- */
    if (page === 'teacher' && isTeacher) {
      let roster = null, board = null, staffList = [], crmHidden = null, inactiveList = [], roomsMap = {};
      const getRoster = async () => {
        if (roster) return roster;
        const [r, c, hp] = await Promise.all([fn('students'), isLimited ? api('crm') : null, api('people').catch(() => ({ students: [], staff: [], inactive: [] }))]);
        /* students and teachers added by hand in the CRM */
        const byName = (a, b) => (a.name || a.email).localeCompare(b.name || b.email);
        /* a CRM student who got a login (same email) is listed once, under the CRM record, marked as having a login */
        const logins = new Map((r.students || []).map(u => [String(u.email || '').toLowerCase(), u]));
        (hp.students || []).forEach(m => { const u = m.email && logins.get(String(m.email).trim().toLowerCase()); if (u) { m.login = true; m.confirmed = u.confirmed; m.lastLogin = u.lastLogin; m.level = m.level || u.level; logins.delete(String(m.email).trim().toLowerCase()); } });
        r.students = [...logins.values()].map(u => ({ ...u, teacher: (hp.assign || {})[u.id] || null })).concat(hp.students || []).sort(byName); if (hp.self) ME_ID = hp.self; const crmMails = new Set((hp.staff || []).map(t => String(t.email || '').trim().toLowerCase()).filter(Boolean)); TNAME = {}; const crmByMail = {}; (hp.staff || []).forEach(t => { TNAME[t.id] = t.name; if (t.email) crmByMail[String(t.email).trim().toLowerCase()] = t.name; }); Object.values(hp.assign || {}).forEach(a => { if (a && a.id && a.name && !TNAME[a.id]) TNAME[a.id] = a.name; }); (r.staff || []).forEach(t => { const n = crmByMail[String(t.email || '').toLowerCase()]; if (n) TNAME[t.id] = n; else if (TNAME[t.id]) t.name = TNAME[t.id]; });
        r.staff = (r.staff || []).filter(t => !crmMails.has(String(t.email || '').toLowerCase())).concat(hp.staff || []).sort(byName);   /* a CRM teacher who got a login is listed once, under the CRM record */ r.inactive = hp.inactive || [];
        staffList = r.staff || []; inactiveList = r.inactive || []; roomsMap = hp.rooms || {};
        crmHidden = c ? c.hidden || [] : [];
        return (roster = r.students.filter(x => !crmHidden.includes(x.id)));   // a teacher sees their own and unassigned students
      };
      // the teacher's student list (Netlify Identity) goes along, so every student's lessons are found
      const idsParam = async () => { try { return { ids: (await getRoster()).map(x => x.id).join(',') }; } catch (e) { return {}; } };
      const getBoard = async (fresh) => (!fresh && board) || (board = await api('board', { params: await idsParam() }), board.self && (ME_ID = board.self), board);
      const who = id => { const s = (roster || []).find(x => x.id === id); return s ? (s.name || s.email) : ''; };
      const setCounts = () => document.querySelectorAll('[data-review-count]').forEach(c => { const n = board ? board.review.filter(h => !h.review).length : 0; c.textContent = n; c.hidden = !n; });
      Promise.all([getRoster(), getBoard()]).then(setCounts).catch(() => {});

      /* review drawer (shared by To review and the student page) */
      function reviewDrawer(sid, h, onSaved) {
        const p = openDrawer(`${dHead(esc(h.title), esc(who(sid)) + ' · ' + dayFmt(new Date(h.submission.at)))}
          ${h.text ? `<p class="lbl">${L('Vazifa', 'Задание', 'Task')}</p><div class="task">${pre(h.text)}</div>` : ''}
          ${answerHtml(h)}
          <form id="review-form" style="margin-top:18px">
            <label>${L('Baho', 'Оценка', 'Score')}<select name="score"><option value="">—</option>${Array.from({ length: 10 }, (_, i) => `<option${h.review && h.review.score === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></label>
            <label>${L('Izoh', 'Отзыв', 'Feedback')}<textarea name="feedback">${esc(h.review ? h.review.feedback : '')}</textarea></label>
            <p class="form-msg" id="rv-msg"></p>
            <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save feedback')}</button>
          </form>`);
        hydrateFiles(p, sid);
        p.querySelector('#review-form').addEventListener('submit', async e => {
          e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true;
          try {
            const r = await api('review', { body: { student: sid, id: h.id, score: f.score.value, feedback: f.feedback.value } });
            closeDrawer(); await getBoard(true); setCounts(); onSaved && onSaved(r.homework);
            toast(L('Izoh saqlandi. Talaba uni koʻradi.', 'Отзыв сохранён. Студент его увидит.', 'Feedback saved. The student can see it now.'));
          } catch (err) { const m = p.querySelector('#rv-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; btn.disabled = false; }
        });
      }

      /* Today: new applications, open payments, unmarked lessons by teacher, students without a teacher or login, teachers without a link */
      const paintToday = async box => {
        let crm = null, leads = [];
        try { [crm, leads] = await Promise.all([api('crm', { params: { month: curMonth(), ...(await idsParam()) } }), api('leads').then(r => r.leads || []).catch(() => [])]); }
        catch (e) { box.innerHTML = box.querySelector('.card-h').outerHTML + failed(e); return; }
        const rows = crm.rows || {}, list = roster || [];
        const fresh = leads.filter(x => x.stage === 'applied').length;
        const vals = Object.values(rows);
        const open = vals.filter(r => r.pay && !r.pay.prepaid && ['due', 'overdue', 'partial'].includes(r.pay.status)).length;
        const nopkg = list.filter(s => rows[s.id] && !rows[s.id].pay).length;
        const unmarked = {}; vals.forEach(r => { if (r.toMark) { const n = tnm(r.teacher) || L('Tayinlanmagan', 'Без преподавателя', 'No teacher'); unmarked[n] = (unmarked[n] || 0) + r.toMark; } });
        const um = Object.entries(unmarked).sort((a, b) => b[1] - a[1]), umN = um.reduce((a, x) => a + x[1], 0);
        const noT = list.filter(s => !(s.teacher && s.teacher.id)).length, noLogin = list.filter(s => s.manual && !s.login).length;
        const noLink = staffList.filter(t => !roomsMap[t.id]);
        const item = (n, icon, text, href, act) => n ? `<li><span class="t-n">${n}</span><div class="what"><b>${text}</b></div><a class="btn btn-s btn-sm" href="${href}"${act ? ` data-today="${act}"` : ''}>${L('Ochish', 'Открыть', 'Open')}</a></li>` : '';
        const items = [
          item(fresh, 'filter', L('yangi ariza', 'новых заявок', 'new applications'), '#leads'),
          item(open, 'wallet', L('ochiq toʻlov (shu oy)', 'неоплаченных счетов (этот месяц)', 'open payments this month'), '#crm'),
          item(nopkg, 'wallet', L('talabada shu oy paket yoʻq', 'студентов без пакета в этом месяце', 'students with no package this month'), '#crm'),
          umN ? `<li><span class="t-n">${umN}</span><div class="what"><b>${L('belgilanmagan dars', 'неотмеченных занятий', 'lessons not marked')}</b><span>${um.map(([n, c]) => `${esc(n)} ${c}`).join(' · ')}</span></div><a class="btn btn-s btn-sm" href="#crm">${L('Ochish', 'Открыть', 'Open')}</a></li>` : '',
          item(noT, 'users', L('talabaga oʻqituvchi tayinlanmagan', 'студентов без преподавателя', 'students without a teacher'), '#students', 'noteacher'),
          item(noLogin, 'user', L('talabada login yoʻq', 'студентов без логина', 'students without a login'), '#students', 'all'),
          noLink.length ? `<li><span class="t-n">${noLink.length}</span><div class="what"><b>${L('oʻqituvchida dars havolasi yoʻq', 'преподавателей без ссылки на урок', 'teachers without a class link')}</b><span>${noLink.map(t => esc(t.name || t.email)).join(' · ')}</span></div><a class="btn btn-s btn-sm" href="#students" data-today="links">${L('Ochish', 'Открыть', 'Open')}</a></li>` : ''
        ].filter(Boolean);
        const head = box.querySelector('.card-h').outerHTML;
        box.innerHTML = head + (items.length ? `<ul class="list today-list">${items.join('')}</ul>` : `<p class="muted">${L('Hammasi joyida.', 'Всё в порядке.', 'All clear.')}</p>`);
        box.querySelectorAll('[data-today]').forEach(a => a.addEventListener('click', () => {
          const k = a.dataset.today; openStudent = null; rendered.students = false;
          if (k === 'noteacher') sessionStorage.setItem('shifo-tf', 'none'); else if (k === 'all') sessionStorage.setItem('shifo-tf', 'all');
          if (k === 'links') sessionStorage.setItem('shifo-room-jump', '1');
        }));
      };
      RENDER.overview = async v => {
        v.innerHTML = loading;
        try { await Promise.all([getRoster(), getBoard()]); } catch (e) { v.innerHTML = failed(e); return; }
        const waiting = board.review.filter(h => !h.review), week = board.lessons.filter(l => Date.parse(l.start) < Date.now() + 7 * 864e5);
        const myRoom = board.room || '';
        const teaches = !isMoney || !!myRoom || roster.some(s => s.teacher && s.teacher.id === ME_ID);
        /* the teacher's own permanent class link; a manager who does not teach sees none */
        const roomLine = myRoom ? `<p class="hello-link">${I('video')}<span>${L('Dars havolangiz', 'Ваша ссылка на урок', 'Your class link')}: <b>${esc(myRoom.replace(/^https:\/\//, ''))}</b></span><button type="button" class="btn btn-ghost btn-sm" data-copy-myroom>${L('Nusxalash', 'Копировать', 'Copy')}</button></p>`
            + `<p class="hello-link hello-tip">${I('alert')}<span>${L('Darsni boshlashdan oldin shu brauzerda <b>Shifo Gmail</b>ingizga kiring. Boshqa akkaunt bilan Meet sizni mehmon deb biladi va kutish xonasiga qoʻyadi.', 'Перед началом урока войдите в свой <b>Shifo Gmail</b> в этом браузере. С другим аккаунтом Meet считает вас гостем и ставит в зал ожидания.', 'Before you start a class, sign in to your <b>Shifo Gmail</b> in this browser. With any other account, Meet treats you as a guest and puts you in the waiting room.')}</span></p>`
          : !isMoney ? `<p class="hello-link">${I('video')}<span>${L('Dars havolangiz hali qoʻyilmagan: administratorga yozing.', 'Ссылка на урок ещё не указана: напишите администратору.', 'Your class link isn’t set yet: ask the admin.')}</span></p>` : '';
        v.innerHTML = `<div class="card hello"><svg class="bg"><use href="#mark-light"/></svg>
            <h2>${L('Xayrli kun', 'Добрый день', 'Good day')}, ${esc(name.split(' ')[0])}!</h2>
            <p>${teaches ? L('Talabalaringiz, darslar va uy vazifalari shu yerda.', 'Здесь ваши студенты, занятия и домашние задания.', 'Your students, lessons and homework are here.') : L('Maktab boʻyicha nima eʼtibor talab qilishi yuqorida.', 'Выше — то, что требует внимания по школе.', 'What needs attention across the school is above.')}</p>
            ${teaches ? roomLine : ''}
            <div class="actions"><a class="btn btn-w" href="#students">${I('users')}${L('Talabalar', 'Студенты', 'Students')}</a>${isMoney ? `<a class="btn btn-ghost" href="#leads">${I('funnel')}${L('Voronka', 'Воронка', 'Funnel')}</a>` : ''}${teaches ? `<a class="btn btn-ghost" href="#course">${I('book')}${L('Oʻqituvchi kitobi', 'Книга преподавателя', 'Teacher Edition')}</a>` : ''}</div></div>
        <div class="grid g4 kpis" style="margin-top:18px">
          <div class="card kpi"><p class="k">${I('edit')}${L('Tekshirish kerak', 'Ждут проверки', 'To review')}</p><b>${waiting.length}</b><small>${L('topshirilgan ish', 'сданных работ', 'hand-ins')}</small></div>
          <div class="card kpi"><p class="k">${I('users')}${L('Talabalar', 'Студенты', 'Students')}</p><b>${roster.length}</b><small>${L('jami', 'всего', 'in total')}</small></div>
          <div class="card kpi"><p class="k">${I('calendar')}${L('Shu hafta', 'На этой неделе', 'This week')}</p><b>${week.length}</b><small>${L('dars', 'занятий', 'lessons')}</small></div>
          <div class="card kpi"><p class="k">${I('check')}${L('Tekshirilgan', 'Проверено', 'Reviewed')}</p><b>${board.review.length - waiting.length}</b><small>${L('ish', 'работ', 'hand-ins')}</small></div>
        </div>
        <div class="grid g2 ov-pair" style="margin-top:18px">
          <div class="card"><div class="card-h"><h3>${L('Keyingi darslar', 'Ближайшие занятия', 'Next lessons')}</h3><a class="link" href="#schedule">${L('Hammasi', 'Все', 'See all')}</a></div>
            ${board.lessons.length ? `<ul class="list">${board.lessons.slice(0, 4).map(l => lessonItem({ ...l, who: who(l.student) })).join('')}</ul>` : `<p class="muted">${L('Rejalashtirilgan dars yoʻq.', 'Нет запланированных занятий.', 'No lessons planned.')}</p>`}</div>
          <div class="card"><div class="card-h"><h3>${L('Tekshirish kerak', 'Ждут проверки', 'To review')}</h3><a class="link" href="#review">${L('Hammasi', 'Все', 'See all')}</a></div>
            ${waiting.length ? waiting.slice(0, 4).map(h => `<div class="hwi slim"><span class="avatar sm">${esc(initials(who(h.student) || '?'))}</span><div><b>${esc(h.title)}</b><span class="meta">${esc(who(h.student))} · ${dayFmt(new Date(h.submission.at))}</span></div><button type="button" class="btn btn-p btn-sm" data-rv="${esc(h.student)}|${esc(h.id)}">${L('Tekshirish', 'Проверить', 'Review')}</button></div>`).join('') : `<p class="muted">${L('Hammasi tekshirildi.', 'Всё проверено.', 'All caught up.')}</p>`}</div>
        </div>`;
        /* the teacher's own available times: trial lessons are booked only into them */
        if (board.avail && teaches) {
          const A = board.avail, DN = [T('Du', 'Пн', 'Mon'), T('Se', 'Вт', 'Tue'), T('Ch', 'Ср', 'Wed'), T('Pa', 'Чт', 'Thu'), T('Ju', 'Пт', 'Fri'), T('Sh', 'Сб', 'Sat'), T('Ya', 'Вс', 'Sun')];
          const has = Object.values(A.week).some(r => r.length);
          v.querySelector('.ov-pair').insertAdjacentHTML('beforebegin', `<div class="card av-card" style="margin-top:18px"><div class="card-h"><h3>${I('calendar')}${L('Sinov darslari uchun boʻsh vaqtim', 'Моё свободное время для пробных', 'My free times for trial lessons')} <span class="muted">(${TZNAME[A.tz] ? TZNAME[A.tz]() : esc(A.tz)})</span></h3><button type="button" class="btn ${has ? 'btn-s' : 'btn-p'} btn-sm" data-av-mine>${I('edit')}${has ? L('Oʻzgartirish', 'Изменить', 'Edit') : L('Kiritish', 'Указать', 'Set my times')}</button></div>
            ${has ? `<p class="av-week">${[1, 2, 3, 4, 5, 6, 7].filter(d => A.week[d].length).map(d => `<span><b>${DN[d - 1]}</b> ${A.week[d].map(r => r.join('–')).join(', ')}</span>`).join('')}</p>`
            : `<p class="muted" style="margin:0">${L('Hali kiritilmagan. Haftalik boʻsh vaqtingizni bir marta kiriting: Maftuna sinov darslarini faqat shu vaqtlarga yozadi.', 'Ещё не указано. Укажите один раз свободное время на неделю: Мафтуна будет ставить пробные только в эти часы.', 'Not set yet. Enter your weekly free times once: Maftuna books trial lessons only into them.')}</p>`}</div>`);
          v.querySelector('[data-av-mine]').addEventListener('click', () => availEditor(board.self, name, A, () => { board = null; rerender('overview'); }));
        }
        /* Speaking club: hosts and managers see the sessions, mark who came, managers change the settings */
        const C = board.club;
        if (C) {
          v.querySelector('.ov-pair').insertAdjacentHTML('beforebegin', `<div style="margin-top:18px">${clubCard(C, true)}</div>`);
          const todo = C.past.filter(x => !x.marked);
          const box = v.querySelector('.club-staff');
          box.innerHTML = `${C.past.length ? `<p class="club-h">${L('Kim keldi?', 'Кто пришёл?', 'Who came?')}</p><ul class="list">${C.past.slice().reverse().map(x => `<li><div class="what">${clubWhen(x)}</div><div class="row-act">${x.marked ? `<span class="tag">${x.present.length + (x.teachers || []).length + (x.guests || []).length} ${L('kishi', 'чел.', 'came')}</span><button type="button" class="btn btn-s btn-sm" data-club-mark="${esc(x.start)}">${I('edit')}${L('Oʻzgartirish', 'Изменить', 'Change')}</button>` : `<button type="button" class="btn btn-p btn-sm" data-club-mark="${esc(x.start)}">${I('check')}${L('Belgilash', 'Отметить', 'Mark')}</button>`}</div></li>`).join('')}</ul>` : ''}
            ${C.manage ? `<div class="club-set"><span class="muted">${C.link ? esc(C.link.replace(/^https:\/\//, '')) : L('Havola qoʻyilmagan', 'Ссылка не указана', 'No class link yet')} · ${C.hosts.length ? esc(C.hosts.map(h => { const t = staffList.find(x => x.id === h); return t ? (t.name || t.email) : '?'; }).join(', ')) : L('Boshlovchi tanlanmagan', 'Ведущие не выбраны', 'No hosts chosen')}</span><button type="button" class="btn btn-s btn-sm" data-club-set>${I('edit')}${L('Sozlash', 'Настроить', 'Settings')}</button></div>` : ''}`;
          if (todo.length) v.querySelector('.club-card .card-h').insertAdjacentHTML('beforeend', `<span class="tag warn">${todo.length} ${L('belgilanmagan', 'не отмечено', 'to mark')}</span>`);
          box.querySelectorAll('[data-club-mark]').forEach(b => b.addEventListener('click', () => {
            const x = C.past.find(y => y.start === b.dataset.clubMark);
            const tSel = new Set((x.teachers || []).map(t => t.id)), guests = (x.guests || []).slice();
            const pick = (name, id, label, on) => `<label class="check"><input type="checkbox" name="${name}" value="${esc(id)}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
            const p = openDrawer(`${dHead(L('Kim keldi?', 'Кто пришёл?', 'Who came?'), clubWhen(x).replace('</b><span>', '</b> · <span>'))}
              <form id="club-mark-form"><p class="muted" style="margin:0 0 4px">${L('Kelganlarni belgilang. Boshlovchi soatlari bir marta hisoblanadi; talabalar paketidan soat yechilmaydi.', 'Отметьте пришедших. Часы ведущего считаются один раз; из пакетов студентов часы не списываются.', 'Tick who came. The host’s hours count once; students’ package hours are not used.')}</p>
              <p class="club-h">${L('Talabalar', 'Студенты', 'Students')}</p>
              ${C.roster.length ? `<div class="club-roster">${C.roster.map(r => pick('p', r.id, r.name, x.present.includes(r.id))).join('')}</div>` : `<p class="muted">${L('Hozircha kirish huquqi bor talaba yoʻq.', 'Пока нет студентов с доступом.', 'No students with access yet.')}</p>`}
              <p class="club-h">${L('Oʻqituvchilar', 'Преподаватели', 'Teachers')}</p>
              ${staffList.length ? `<div class="club-roster">${staffList.map(t => pick('t', t.id, t.name || t.email, tSel.has(t.id))).join('')}</div>` : `<p class="muted">${L('Oʻqituvchilar roʻyxati boʻsh.', 'Список преподавателей пуст.', 'No teachers in the list yet.')}</p>`}
              <p class="club-h">${L('Mehmonlar', 'Гости', 'Guests')}</p>
              <p class="muted" style="margin:0 0 8px">${L('Saytda akkaunti yoʻq kishilar: ismini yozing.', 'Те, у кого нет аккаунта на сайте: впишите имя.', 'People without an account on the site: type their name.')}</p>
              <div class="club-guests"></div>
              <div class="club-add"><input type="text" maxlength="80" autocomplete="off" placeholder="${T('Ism va familiya', 'Имя и фамилия', 'Full name')}" aria-label="${T('Mehmon ismi', 'Имя гостя', 'Guest name')}"><button type="button" class="btn btn-s btn-sm" data-guest-add>${I('plus')}${L('Qoʻshish', 'Добавить', 'Add')}</button></div>
              <p class="form-msg"></p><button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button></form>`);
            const gBox = p.querySelector('.club-guests'), gIn = p.querySelector('.club-add input');
            const drawGuests = () => {
              gBox.innerHTML = guests.map((g, k) => `<span class="chip">${esc(g)}<button type="button" class="chip-x" data-guest-x="${k}" aria-label="${T('Olib tashlash', 'Убрать', 'Remove')}: ${esc(g)}">${I('x')}</button></span>`).join('');
              gBox.querySelectorAll('[data-guest-x]').forEach(b => b.addEventListener('click', () => { guests.splice(+b.dataset.guestX, 1); drawGuests(); }));
            };
            const addGuest = () => { const v = gIn.value.trim().replace(/\s+/g, ' ').slice(0, 80); if (v && !guests.some(g => g.toLowerCase() === v.toLowerCase())) { guests.push(v); drawGuests(); } gIn.value = ''; gIn.focus(); };
            p.querySelector('[data-guest-add]').addEventListener('click', addGuest);
            gIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addGuest(); } });
            drawGuests();
            p.querySelector('form').addEventListener('submit', async e => {
              e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true;
              if (gIn.value.trim()) addGuest();
              const teachers = [...f.querySelectorAll('input[name=t]:checked')].map(i => { const t = staffList.find(y => y.id === i.value); return { id: i.value, name: t ? (t.name || t.email) : '' }; });
              try { await api('club-mark', { body: { start: x.start, present: [...f.querySelectorAll('input[name=p]:checked')].map(i => i.value), teachers, guests } }); board = null; crmCache = {}; closeDrawer(); toast(L('Saqlandi.', 'Сохранено.', 'Saved.')); rerender('overview'); }
              catch (err) { f.querySelector('.form-msg').innerHTML = errMsg(err); f.querySelector('.form-msg').className = 'form-msg err'; btn.disabled = false; }
            });
          }));
          const setBtn = box.querySelector('[data-club-set]');
          if (setBtn) setBtn.addEventListener('click', () => {
            const DAYS = [[1, T('Dushanba', 'Понедельник', 'Monday')], [2, T('Seshanba', 'Вторник', 'Tuesday')], [3, T('Chorshanba', 'Среда', 'Wednesday')], [4, T('Payshanba', 'Четверг', 'Thursday')], [5, T('Juma', 'Пятница', 'Friday')], [6, T('Shanba', 'Суббота', 'Saturday')], [7, T('Yakshanba', 'Воскресенье', 'Sunday')]];
            const row = s => `<div class="club-row"><select name="day" aria-label="Day">${DAYS.map(([n, t]) => `<option value="${n}"${s.day === n ? ' selected' : ''}>${t}</option>`).join('')}</select><input name="time" type="time" value="${esc(s.time)}" aria-label="Time" required><button type="button" class="icon-btn" data-row-x aria-label="Remove">${I('x')}</button></div>`;
            const p = openDrawer(`${dHead(L('Speaking club sozlamalari', 'Настройки клуба', 'Speaking club settings'), '')}
              <form id="club-set-form">
                <label>${L('Vaqt zonasi', 'Часовой пояс', 'Time zone')}<select name="tz">${[['America/New_York', T('Nyu-York', 'Нью-Йорк', 'New York')], ['Asia/Tashkent', T('Toshkent', 'Ташкент', 'Tashkent')]].map(([k, t]) => `<option value="${k}"${(C.tz || 'Asia/Tashkent') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
                <p class="club-h">${L('Vaqtlar (tanlangan zona boʻyicha)', 'Время (в выбранном поясе)', 'Times (in that time zone)')}</p><div class="club-rows">${C.sessions.map(row).join('')}</div>
                <button type="button" class="btn btn-s btn-sm" data-row-add>${I('plus')}${L('Vaqt qoʻshish', 'Добавить время', 'Add a time')}</button>
                <label style="margin-top:16px">${L('Davomiyligi (daqiqa)', 'Длительность (мин)', 'Length (minutes)')}<input name="minutes" type="number" min="30" max="180" step="15" value="${C.minutes}"></label>
                <label>${L('Mashgʻulot havolasi', 'Ссылка на встречу', 'Class link')}<input name="link" type="url" inputmode="url" maxlength="500" placeholder="https://..." value="${esc(C.link || '')}"></label>
                <p class="club-h">${L('Boshlovchilar', 'Ведущие', 'Hosts')}</p><div class="club-roster">${staffList.map(t => `<label class="check"><input type="checkbox" name="h" value="${esc(t.id)}"${C.hosts.includes(t.id) ? ' checked' : ''}><span>${esc(t.name || t.email)}</span></label>`).join('')}</div>
                <p class="form-msg"></p><button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button></form>`);
            const rows = p.querySelector('.club-rows');
            p.querySelector('[data-row-add]').addEventListener('click', () => rows.insertAdjacentHTML('beforeend', row({ day: 6, time: '19:00' })));
            rows.addEventListener('click', e => { const x = e.target.closest('[data-row-x]'); if (x && rows.children.length > 1) x.closest('.club-row').remove(); });
            p.querySelector('form').addEventListener('submit', async e => {
              e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'), m = f.querySelector('.form-msg'), link = f.link.value.trim();
              if (link && !/^https:\/\/\S+$/i.test(link)) { m.innerHTML = L('Havola https:// bilan boshlanishi kerak.', 'Ссылка должна начинаться с https://.', 'The link must start with https://.'); m.className = 'form-msg err'; return; }
              btn.disabled = true;
              const sessions = [...rows.querySelectorAll('.club-row')].map(r => ({ day: +r.querySelector('[name=day]').value, time: r.querySelector('[name=time]').value }));
              try { await api('club-save', { body: { club: { tz: f.tz.value, sessions, minutes: +f.minutes.value, link, hosts: [...f.querySelectorAll('input[name=h]:checked')].map(i => i.value) } } }); board = null; closeDrawer(); toast(L('Saqlandi.', 'Сохранено.', 'Saved.')); rerender('overview'); }
              catch (err) { m.innerHTML = errMsg(err); m.className = 'form-msg err'; btn.disabled = false; }
            });
          });
        }
        const myNext = board.lessons.find(l => !l.teacher || l.teacher.id === ME_ID);
        if (myNext) v.insertAdjacentHTML('afterbegin', `<div class="next-wrap" style="margin-bottom:18px">${nextCard(myNext, true, who(myNext.student))}</div>`);
        /* lessons that ended and still need marking: taught, late cancel / no-show, cancelled in time */
        const tm = board.toMark || [];
        if (tm.length) {
          v.insertAdjacentHTML('afterbegin', `<div class="card tomark" style="margin-bottom:18px"><div class="card-h"><h3>${isMoney ? L('Belgilanmagan darslar', 'Неотмеченные занятия', 'Lessons to mark') : L('Darslarni belgilang', 'Отметьте занятия', 'Mark your lessons')}</h3><span class="tag warn">${tm.length}</span></div>
            <p class="muted" style="margin:-4px 0 10px;font-size:.9rem">${L('Paket hisobi shundan olinadi.', 'Из этого считается пакет студента.', 'This is what counts the student’s package.')}</p>
            <ul class="list">${tm.slice(0, 8).map(l => lessonItem({ ...l, who: who(l.student) }, `<div class="row-act">${markBtns(l)}</div>`)).join('')}</ul></div>`);
          v.querySelectorAll('.tomark [data-mark]').forEach(b => b.addEventListener('click', async () => {
            const [id, status] = b.dataset.mark.split('|'), l = tm.find(x => x.id === id); b.disabled = true;
            try { await api('lesson-mark', { body: { student: l.student, id, status } }); crmCache = {}; board = null; rerender('overview'); toast(L('Belgilandi.', 'Отмечено.', 'Marked.')); }
            catch (e) { b.disabled = false; toast(errMsg(e)); }
          }));
        }
        if (isMoney) {   /* the CEO, admin and managers: what needs attention across the school */
          v.insertAdjacentHTML('afterbegin', `<div class="card today" id="today-card" style="margin-bottom:18px"><div class="card-h"><h3>${L('Bugun', 'Сегодня', 'Today')}</h3><span class="muted" style="font-size:.88rem">${L('Eʼtibor talab qiladi', 'Требует внимания', 'Needs attention')}</span></div>${loading}</div>`);
          paintToday(v.querySelector('#today-card'));
        }
        const nw = v.querySelector('.next-wrap'); if (nw) v.prepend(nw);   // the next lesson stays on top
        const cp = v.querySelector('[data-copy-myroom]');
        if (cp) cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(myRoom); toast(L('Havola nusxalandi.', 'Ссылка скопирована.', 'Link copied.')); } catch (e) { toast(esc(myRoom)); } });
        if (isAdmin) {
          v.insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:18px" id="rv-admin">${loading}</div>`);
          const box = v.querySelector('#rv-admin');
          const paint = list => {
            const wait = list.filter(r => !r.ok).length;
            box.innerHTML = `<div class="card-h"><h3>${L('Talabalar fikrlari', 'Отзывы студентов', 'Student reviews')}</h3>${wait ? `<span class="tag warn">${wait} ${L('kutmoqda', 'ждут', 'waiting')}</span>` : ''}</div>
              <p class="muted" style="margin:-4px 0 12px;font-size:.9rem">${L('Chop etilgan fikrlar Academy sahifasida koʻrinadi.', 'Опубликованные отзывы видны на странице Academy.', 'Published reviews show on the Academy page.')}</p>
              ${list.length ? list.map(r => `<div class="rv-row"><div>${starsHtml(r.stars)}<b>${esc(r.name)}</b> <span class="muted">· ${esc(r.level || '')} · ${dayFmt(new Date(r.at))}</span><p class="rv-text">${pre(r.text)}</p></div>
                <div class="rv-act"><span class="tag ${r.ok ? '' : 'warn'}">${r.ok ? L('Chop etilgan', 'Опубликован', 'Published') : L('Kutmoqda', 'Ждёт', 'Waiting')}</span>
                <button type="button" class="btn ${r.ok ? 'btn-s' : 'btn-p'} btn-sm" data-rv-ok="${esc(r.id)}" data-v="${r.ok ? '' : '1'}">${r.ok ? L('Yashirish', 'Скрыть', 'Hide') : L('Chop etish', 'Опубликовать', 'Publish')}</button>
                <button type="button" class="btn btn-s btn-sm" data-rv-del="${esc(r.id)}">${L('Oʻchirish', 'Удалить', 'Delete')}</button></div></div>`).join('')
                : `<p class="muted">${L('Hozircha fikrlar yoʻq. Talabalar oʻz sahifasida fikr qoldirishi mumkin.', 'Отзывов пока нет. Студенты оставляют их на своей странице.', 'No reviews yet. Students can write one from their overview page.')}</p>`}`;
            box.querySelectorAll('[data-rv-ok]').forEach(b => b.addEventListener('click', async () => { b.disabled = true; try { paint((await api('review-mod', { body: { id: b.dataset.rvOk, ok: !!b.dataset.v } })).reviews); } catch (e) { toast(errMsg(e)); b.disabled = false; } }));
            box.querySelectorAll('[data-rv-del]').forEach(b => b.addEventListener('click', async () => {
              if (!b.dataset.sure) { b.dataset.sure = '1'; b.innerHTML = L('Ishonchingiz komilmi?', 'Точно удалить?', 'Sure? Tap again'); return; }
              b.disabled = true; try { paint((await api('review-mod', { body: { id: b.dataset.rvDel, remove: true } })).reviews); } catch (e) { toast(errMsg(e)); b.disabled = false; }
            }));
          };
          api('reviews-all').then(r => paint(r.reviews), e => { box.innerHTML = failed(e); });
        }
        v.querySelectorAll('[data-rv]').forEach(b => b.addEventListener('click', () => { const [sid, id] = b.dataset.rv.split('|'); reviewDrawer(sid, board.review.find(h => h.student === sid && h.id === id), () => rerender('overview', 'review')); }));
      };

      RENDER.schedule = async v => {
        v.innerHTML = loading;
        try { await Promise.all([getRoster(), getBoard(true)]); } catch (e) { v.innerHTML = failed(e); return; }
        const tOf = l => l.teacher || ((roster.find(s => s.id === l.student) || {}).teacher) || null;
        const tIds = [...new Set(board.lessons.map(l => (tOf(l) || {}).id).filter(Boolean))];
        if (schedT !== 'all' && !tIds.includes(schedT)) schedT = 'all';
        const shownL = schedT === 'all' ? board.lessons : board.lessons.filter(l => (tOf(l) || {}).id === schedT);
        const tChips = tIds.length > 1 ? `<div class="club-filters sched-filters" role="group" aria-label="${T('Oʻqituvchi', 'Преподаватель', 'Teacher')}">${[['all', L('Hammasi', 'Все', 'All'), board.lessons.length]].concat(tIds.map(id => [id, tnm(board.lessons.map(tOf).find(t => t && t.id === id)), board.lessons.filter(l => (tOf(l) || {}).id === id).length]).sort((a, b) => a[1].localeCompare(b[1]))).map(([k, t, n]) => `<button type="button" class="chip-btn" data-st="${esc(k)}" aria-pressed="${schedT === k}">${k === 'all' ? t : esc(t)} <b>${n}</b></button>`).join('')}</div>` : '';
        v.innerHTML = `${tChips}<div class="card"><div class="card-h"><h3>${L('Barcha talabalar darslari', 'Занятия всех студентов', 'Lessons for all students')}</h3><span class="muted" style="font-size:.9rem">${L('Darsni talaba sahifasida qoʻshing', 'Добавляйте занятия на странице студента', 'Add lessons on a student’s page')}</span></div>
          ${shownL.length ? capList(shownL, l => lessonItem({ ...l, who: who(l.student) }, `<div class="row-act">${startBtn(l)}<a class="btn btn-s btn-sm" href="#students" data-goto="${esc(l.student)}">${L('Ochish', 'Открыть', 'Open')}</a></div>`)) : `<p class="muted">${L('Rejalashtirilgan dars yoʻq.', 'Нет запланированных занятий.', 'No lessons planned.')}</p>`}</div>`;
        const myNext = board.lessons.find(l => !l.teacher || l.teacher.id === ME_ID);
        if (myNext) v.insertAdjacentHTML('afterbegin', `<div style="margin-bottom:18px">${nextCard(myNext, true, who(myNext.student))}</div>`);
        v.querySelectorAll('[data-goto]').forEach(a => a.addEventListener('click', () => { openStudent = a.dataset.goto; rendered.students = false; }));
        v.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { schedT = b.dataset.st; RENDER.schedule(v); }));
      };

      /* messages: inbox of student threads (a teacher sees their own students; the admin team sees everyone) */
      let chatStudent = null, inboxThreads = [];
      const msgCount = () => document.querySelectorAll('[data-msg-count]').forEach(c => { const n = inboxThreads.filter(t => t.unread).length; c.textContent = n; c.hidden = !n; });
      const ago = iso => { const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? timeFmt(d) : dayFmt(d); };
      let drawInbox = () => {};
      unreadPoll = async () => { try { inboxThreads = (await api('chat-unread')).threads || []; msgCount(); drawInbox(); } catch (e) {} };
      unreadPoll(); setInterval(() => { if (!document.hidden) unreadPoll(); }, 120000);
      RENDER.messages = async v => {
        v.innerHTML = loading;
        try { await getRoster(); inboxThreads = (await api('chat-unread')).threads || []; } catch (e) { v.innerHTML = failed(e); return; }
        msgCount();
        let find = '';
        v.innerHTML = `<div class="inbox${chatStudent ? ' open' : ''}"><div class="card inbox-list"><input type="search" placeholder="${T('Talabani topish', 'Найти студента', 'Find a student')}" aria-label="Find a student"><ul></ul></div>
          <div class="card chat-card"><div class="chat-empty big">${I('chat')}<p>${L('Talabani tanlang: suhbat shu yerda ochiladi.', 'Выберите студента: переписка откроется здесь.', 'Pick a student: the conversation opens here.')}</p></div></div></div>`;
        const box = v.querySelector('.inbox'), ul = v.querySelector('.inbox-list ul'), card = v.querySelector('.chat-card');
        drawInbox = () => {
          if (!ul.isConnected) return;
          const th = sid => inboxThreads.find(t => t.student === sid);
          const people = roster.filter(st => (!st.manual || st.login) && (!find || `${st.name} ${st.email}`.toLowerCase().includes(find)))
            .sort((a, b) => { const A = th(a.id), B = th(b.id); return A && B ? B.at.localeCompare(A.at) : A ? -1 : B ? 1 : (a.name || a.email).localeCompare(b.name || b.email); });
          ul.innerHTML = people.map(st => { const t = th(st.id); return `<li><button type="button" class="inbox-i${chatStudent === st.id ? ' on' : ''}${t && t.unread ? ' unread' : ''}" data-chat="${esc(st.id)}"><span class="avatar">${esc(initials(st.name || st.email))}</span>
            <span class="ii-t"><b>${esc(st.name || st.email)}</b><small>${t ? `${t.from === 'staff' ? esc(t.by || '') + ': ' : ''}${esc(t.text)}` : L('Hali xabar yoʻq', 'Сообщений пока нет', 'No messages yet')}</small></span>
            <span class="ii-r">${t ? `<time>${ago(t.at)}</time>` : ''}${t && t.unread ? `<i class="dot" aria-label="Unread"></i>` : ''}</span></button></li>`; }).join('') || `<li class="muted" style="padding:12px">${L('Login qilgan talabalar hali yoʻq. Xabarlar talaba saytga kirgach ishlaydi.', 'Пока нет студентов с логином. Сообщения работают, когда студент входит на сайт.', 'No students with a login yet. Messages work once a student signs in to the site.')}</li>`;
          ul.querySelectorAll('[data-chat]').forEach(b => b.addEventListener('click', () => openChat(b.dataset.chat)));
        };
        const openChat = sid => {
          chatStudent = sid; box.classList.add('open');
          const st = roster.find(x => x.id === sid) || { name: '' };
          ul.querySelectorAll('[data-chat]').forEach(b => b.classList.toggle('on', b.dataset.chat === sid));
          mountThread(card, { sid, title: esc(st.name || st.email || ''), sub: st.level ? `Medical English · ${st.level.toUpperCase()}` : '',
            empty: L('Hali xabar yoʻq. Birinchi xabarni yozing.', 'Сообщений пока нет. Напишите первым.', 'No messages yet. Write the first one.'),
            back: () => { chatStudent = null; box.classList.remove('open'); clearInterval(chatTimer); drawInbox(); },
            sent: () => unreadPoll() });
        };
        v.querySelector('.inbox-list input').addEventListener('input', e => { find = e.target.value.trim().toLowerCase(); drawInbox(); });
        drawInbox();
        if (chatStudent && roster.some(x => x.id === chatStudent)) openChat(chatStudent); else box.classList.remove('open');
      };

      RENDER.review = async v => {
        v.innerHTML = loading;
        try { await Promise.all([getRoster(), getBoard(true)]); } catch (e) { v.innerHTML = failed(e); return; }
        setCounts();
        const waiting = board.review.filter(h => !h.review), done = board.review.filter(h => h.review).slice(0, 30);
        const item = h => `<div class="hwi"><span class="avatar">${esc(initials(who(h.student) || '?'))}</span><div><b>${esc(h.title)}</b><span class="meta">${esc(who(h.student))} · ${L('topshirildi', 'сдано', 'handed in')} ${dayFmt(new Date(h.submission.at))}${h.submission.files.length ? ' · ' + h.submission.files.length + ' ' + L('fayl', 'файл.', 'file(s)') : ''}</span></div>
          ${h.review ? `<button type="button" class="btn btn-s btn-sm" data-rv="${esc(h.student)}|${esc(h.id)}">${h.review.score ? h.review.score + '/10' : L('Tekshirildi', 'Проверено', 'Reviewed')}</button>` : `<button type="button" class="btn btn-p btn-sm" data-rv="${esc(h.student)}|${esc(h.id)}">${L('Tekshirish', 'Проверить', 'Review')}</button>`}</div>`;
        v.innerHTML = `<h3 class="grp">${L('Tekshirish kerak', 'Ждут проверки', 'Waiting for review')} · ${waiting.length}</h3><div class="hw">${waiting.map(item).join('') || `<div class="card muted">${L('Hammasi tekshirildi.', 'Всё проверено.', 'All caught up.')}</div>`}</div>
          ${done.length ? `<h3 class="grp">${L('Tekshirilgan', 'Проверено', 'Reviewed')} · ${done.length}</h3><div class="hw">${done.map(item).join('')}</div>` : ''}`;
        v.querySelectorAll('[data-rv]').forEach(b => b.addEventListener('click', () => { const [sid, id] = b.dataset.rv.split('|'); reviewDrawer(sid, board.review.find(h => h.student === sid && h.id === id), () => rerender('review', 'overview')); }));
      };

      /* students list + one student's page */
      /* ---------------- CRM ---------------- */
      let schedT = 'all';   // the teacher shown on the Schedule screen
      let crmCache = {}, crmMonth = curMonth(), crmTab = 'students';
      /* Start class / Finish class, wherever the buttons are */
      document.addEventListener('click', async e => {
        const st = e.target.closest('[data-start]'), fin = e.target.closest('[data-finish]');
        if (!st && !fin) return;
        const [sid, id] = (st ? st.dataset.start : fin.dataset.finish).split('|');
        if (!sid || !id) return;
        if (fin) fin.disabled = true;
        try {
          if (st) await api('lesson-start', { body: { student: sid, id } });
          if (st) toast(L('Meet ochildi. Kutish xonasini koʻrsangiz, Meet’da oʻng yuqoridagi rasmingizni bosing va Shifo Gmail’ga oʻting.', 'Meet открыт. Если видите зал ожидания, нажмите на свой значок справа вверху в Meet и переключитесь на Shifo Gmail.', 'Meet is open. If you see a waiting room, click your picture at the top right in Meet and switch to your Shifo Gmail.'));
          else { await api('lesson-mark', { body: { student: sid, id, status: 'taught' } }); toast(L('Dars tugadi va “Oʻtildi” deb belgilandi.', 'Урок завершён и отмечен как проведённый.', 'Class finished and marked as taught.')); }
          board = null; crmCache = {};
          rerender('overview', 'schedule', 'students');
        } catch (err) { if (fin) fin.disabled = false; toast(errMsg(err)); }
      });
      /* each teacher's class link, set once by the CEO, admin or a manager */
      const roomForm = t => {
        const cur = roomsMap[t.id] || '';
        const p = openDrawer(`${dHead(L('Dars havolasi', 'Ссылка на урок', 'Class link'), esc(t.name || t.email))}
          <form id="room-form">
            <p class="muted" style="margin:0 0 14px">${L('Oʻqituvchining doimiy Google Meet havolasini bir marta qoʻying. “Darsni boshlash” shu havolani ochadi, talabalar esa oʻz sahifasidan qoʻshiladi.', 'Вставьте постоянную ссылку Google Meet преподавателя один раз. «Начать урок» открывает её, а студенты входят со своей страницы.', 'Paste the teacher’s permanent Google Meet link once. “Start class” opens it, and students join from their own page.')}</p>
            <label>Google Meet<input name="link" type="url" inputmode="url" maxlength="500" placeholder="https://meet.google.com/abc-defg-hij" value="${esc(cur)}"></label>
            <p class="form-msg"></p>
            <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
          </form>`);
        p.querySelector('form').addEventListener('submit', async e => {
          e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'), m = f.querySelector('.form-msg'), link = f.link.value.trim();
          if (link && !/^https:\/\/\S+$/i.test(link)) { m.innerHTML = L('Havola https:// bilan boshlanishi kerak.', 'Ссылка должна начинаться с https://.', 'The link must start with https://.'); m.className = 'form-msg err'; return; }
          btn.disabled = true;
          try { await api('room-save', { body: { teacher: t.id, link } }); roster = null; board = null; closeDrawer(); toast(L('Havola saqlandi.', 'Ссылка сохранена.', 'Link saved.')); rerender('students', 'overview'); }
          catch (err) { m.innerHTML = errMsg(err); m.className = 'form-msg err'; btn.disabled = false; }
        });
      };
      const getCrm = async m => crmCache[m] || (crmCache[m] = await api('crm', { params: { month: m, ...(await idsParam()) } }));
      const shiftMonth = (m, d) => { const [y, mo] = m.split('-').map(Number), x = new Date(Date.UTC(y, mo - 1 + d, 15)); return x.toISOString().slice(0, 7); };
      /* ---------- the student funnel: Applied → Reached → Trial arranged → Payment instructions sent → Payment received → Enrolled ---------- */
      const FLOW = ['applied', 'reached', 'trial', 'payinfo', 'paid', 'scheduled'];
      const CONSULT_FLOW = ['applied', 'reached', 'paid', 'waitlist', 'scheduled'], OTHER_FLOW = ['applied', 'reached', 'done'];
      let trackNow = 'academy';   // which funnel is being drawn: some steps read differently in each
      const STG = {
        applied: { t: () => L('Ariza keldi', 'Заявка', 'Applied'), tt: () => T('Ariza keldi', 'Заявка', 'Applied'), hint: () => L('Bogʻlaning', 'Свяжитесь', 'Reach out'), ic: 'mail' },
        reached: { t: () => L('Bogʻlanildi', 'Связались', 'Reached'), tt: () => T('Bogʻlanildi', 'Связались', 'Reached'), hint: () => trackNow === 'consult' ? L('Toʻlovni oling', 'Получите оплату', 'Take the payment') : trackNow === 'other' ? L('Savoliga javob bering', 'Ответьте на вопрос', 'Answer their question') : trackNow === 'club' ? L('Toʻlov yoʻriqnomasini yuboring', 'Отправьте реквизиты для оплаты', 'Send the payment instructions') : L('Sinov darsini belgilang', 'Назначьте пробный урок', 'Arrange the trial'), ic: 'phone' },
        confirmed: { t: () => L('Tasdiqladi', 'Подтвердил', 'Confirmed'), tt: () => T('Tasdiqladi', 'Подтвердил', 'Confirmed'), hint: () => trackNow === 'club' ? L('Toʻlov yoʻriqnomasini yuboring', 'Отправьте реквизиты для оплаты', 'Send the payment instructions') : L('Sinov darsini belgilang', 'Назначьте пробный урок', 'Arrange the trial'), ic: 'check' },
        trial: { t: () => L('Sinov belgilandi', 'Пробный назначен', 'Trial arranged'), tt: () => T('Sinov belgilandi', 'Пробный назначен', 'Trial arranged'), hint: () => L('Toʻlov yoʻriqnomasini yuboring', 'Отправьте реквизиты для оплаты', 'Send the payment instructions'), ic: 'calendar' },
        payinfo: { t: () => L('Toʻlov yoʻriqnomasi yuborildi', 'Реквизиты отправлены', 'Payment instructions sent'), tt: () => T('Toʻlov yoʻriqnomasi yuborildi', 'Реквизиты отправлены', 'Payment instructions sent'), hint: () => L('Toʻlovni tekshiring', 'Проверьте оплату', 'Check the payment'), ic: 'send' },
        paid: { t: () => L('Toʻlov olindi', 'Оплата получена', 'Payment received'), tt: () => T('Toʻlov olindi', 'Оплата получена', 'Payment received'), hint: () => trackNow === 'consult' ? L('Navbatga qoʻying', 'Поставьте в очередь', 'Put on the waitlist') : trackNow === 'club' ? L('Telegram guruhiga qoʻshing', 'Добавьте в Telegram-группу', 'Add to the Telegram group') : L('Talaba qiling', 'Зачислите', 'Enrol them'), ic: 'wallet' },
        scheduled: { t: () => trackNow === 'consult' ? L('Konsultatsiya belgilandi', 'Консультация назначена', 'Consultation booked') : L('Talaba boʻldi', 'Зачислен(а)', 'Enrolled'), tt: () => trackNow === 'consult' ? T('Konsultatsiya belgilandi', 'Консультация назначена', 'Consultation booked') : T('Talaba boʻldi', 'Зачислен(а)', 'Enrolled'), hint: () => trackNow === 'consult' ? L('Vaqti belgilandi', 'Время назначено', 'Time is set') : L('Talaba boʻldi', 'Стал студентом', 'Now a student'), ic: 'star' },
        done: { t: () => L('Javob berildi', 'Ответили', 'Answered'), tt: () => T('Javob berildi', 'Ответили', 'Answered'), hint: () => L('Yakunlandi', 'Готово', 'Done'), ic: 'check' },
        lost: { t: () => L('Qiziqmadi', 'Не заинтересован', 'Not interested'), tt: () => T('Qiziqmadi', 'Не заинтересован', 'Not interested'), hint: () => '', ic: 'x' },
        access: { t: () => L('Kirish berildi', 'Доступ выдан', 'Access granted'), tt: () => T('Kirish berildi', 'Доступ выдан', 'Access granted'), hint: () => L('Klubda', 'В клубе', 'In the club'), ic: 'check' },
        waitlist: { t: () => L('Konsultatsiya navbati', 'Очередь на консультацию', 'Consultation waitlist'), tt: () => T('Konsultatsiya navbati', 'Очередь на консультацию', 'Consultation waitlist'), hint: () => L('Vaqt belgilang', 'Назначьте время', 'Book a time'), ic: 'clock' }
      };
      const flowFor = ld => { const k = trackOf(ld || {}); return k === 'consult' ? CONSULT_FLOW : k === 'other' ? OTHER_FLOW : FLOW; };
      const nextOf = (k, ld) => { const F = flowFor(ld); return k === 'waitlist' ? null : F[F.indexOf(k) + 1] || null; };
      const leadErr = (p, err) => { const m = p.querySelector('.form-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; };
      const GROUPS = { academy: 'Shifo Academy', abroad: 'Shifo Abroad', clinic: 'Shifo Clinic', media: 'Shifo Media', other: T('Umumiy savol', 'Общий вопрос', 'General question') };
      // The choices people make on the website forms (submission-created.mjs keeps only these values)
      const DET = {
        level: [L('Darajasi', 'Уровень', 'Level'), { unsure: T('Bilmaydi', 'Не знает', 'Not sure'), a2: T('A2 yoki past', 'A2 или ниже', 'A2 or lower'), b1: 'B1', b2: 'B2', c1: 'C1' }],
        time: [L('Sinov vaqti', 'Время урока', 'Trial time'), { morning: T('Ertalab', 'Утром', 'Morning'), afternoon: T('Kunduzi', 'Днём', 'Afternoon'), evening: T('Kechqurun', 'Вечером', 'Evening'), weekend: T('Dam olish kuni', 'В выходные', 'Weekend') }],
        need: [L('Kerak', 'Нужно', 'Needs'), { study: T('Oʻqish yoʻllari', 'Пути учёбы', 'Study pathways'), docs: T('Reja va hujjatlar', 'План и документы', 'Planning and documents'), diploma: T('Diplomni baholatish', 'Оценка диплома', 'Diploma evaluation'), settle: T('Moslashish', 'Адаптация', 'Settling in'), family: T('Oila uchun', 'Для семьи', 'For the family'), other: T('Boshqa', 'Другое', 'Something else') }],
        where: [L('Hozir', 'Сейчас в', 'Now in'), { uz: T('Oʻzbekiston', 'Узбекистан', 'Uzbekistan'), us: T('AQSh', 'США', 'USA'), other: T('Boshqa davlat', 'Другая страна', 'Another country') }],
        plan: [L('Tarif', 'Тариф', 'Plan'), { unsure: T('Tanlashga yordam kerak', 'Нужна помощь с выбором', 'Needs help choosing') }],
        page: [L('Sahifa', 'Страница', 'Page'), {}],
        from: [L('Qayerdan', 'Откуда', 'Came from'), { direct: T('Toʻgʻridan-toʻgʻri', 'Напрямую', 'Direct') }]
      };
      const REACH = { telegram: 'Telegram', whatsapp: 'WhatsApp', call: T('Qoʻngʻiroq', 'Звонок', 'Phone call'), email: 'Email' };
      const detailRows = ld => Object.entries(DET).filter(([k]) => ld.details && ld.details[k]).map(([k, [lbl, vals]]) => `<div><dt>${lbl}</dt><dd>${esc(vals[ld.details[k]] || ld.details[k])}</dd></div>`).join('')
        + (ld.contact ? `<div><dt>${L('Aloqa', 'Связь', 'Reach by')}</dt><dd>${esc(REACH[ld.contact] || ld.contact)}</dd></div>` : '');
      const SUB = { 'academy-general': 'General English', 'academy-medical': 'Medical English', 'academy-intense': 'Medical English Intense', 'academy-3m': '3-Month Program', 'academy-sat': 'SAT Prep', 'academy-club': 'Speaking Club', 'media-guest': T('Podkast mehmoni', 'Гость подкаста', 'Podcast guest') };
      const groupOf = v => Object.keys(GROUPS).find(g => String(v || '').startsWith(g)) || 'other';
      const interestTxt = v => v ? (GROUPS[v] || (GROUPS[groupOf(v)] ? `${GROUPS[groupOf(v)].replace('Shifo ', '')} · ${SUB[v] || v.split('-').slice(1).join(' ')}` : v)) : '—';
      const SRC = { website: L('Sayt', 'Сайт', 'Website'), instagram: 'Instagram', telegram: 'Telegram', phone: L('Qoʻngʻiroq', 'Звонок', 'Phone call'), referral: L('Tavsiya', 'Рекомендация', 'Referral'), other: L('Boshqa', 'Другое', 'Other') };
      const todayKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const contactLinks = ld => {
        const raw = String(ld.phone || '').trim(), user = ld.telegram || (raw.startsWith('@') ? raw.slice(1) : ''), digits = raw.startsWith('@') ? '' : raw.replace(/[^\d]/g, '');
        const b = (k, html) => [k, html];
        const out = [];
        if (digits.length >= 7) out.push(b('call', `href="tel:+${digits}">${I('phone')}${L('Qoʻngʻiroq', 'Позвонить', 'Call')}`), b('whatsapp', `href="https://wa.me/${digits}" target="_blank" rel="noopener">${I('chat')}WhatsApp`));
        if (user) out.push(b('telegram', `href="https://t.me/${encodeURIComponent(user)}" target="_blank" rel="noopener">${I('send')}Telegram`));
        else if (digits.length >= 7) out.push(b('telegram', `href="https://t.me/+${digits}" target="_blank" rel="noopener">${I('send')}Telegram`));
        if (ld.email) out.push(b('email', `href="mailto:${encodeURIComponent(ld.email).replace('%40', '@')}">${I('mail')}Email`));
        out.sort((x, y) => (y[0] === ld.contact) - (x[0] === ld.contact));
        return out.map(([k, h]) => `<a class="btn ${k === ld.contact ? 'btn-p' : 'btn-s'} btn-sm" ${h}</a>`).join('');
      };
      const digitsOf = v => String(v || '').replace(/\D/g, '');
      // Same email or phone as another lead: probably the same person applying twice
      const dupOf = (x, list) => list.some(y => y.id !== x.id && ((x.email && y.email === x.email) || (digitsOf(x.phone).length >= 8 && digitsOf(y.phone) === digitsOf(x.phone))));
      const noteTxt = t => { const m = /^No answer \(attempt (\d+)\)(\. )?/.exec(t || ''); return m ? L(`Javob yoʻq (${m[1]}-urinish)`, `Нет ответа (попытка ${m[1]})`, `No answer (attempt ${m[1]})`) + (m[2] ? '. ' : '') + esc(t.slice(m[0].length)) : esc(t || ''); };
      let leadsCache = null, leadStage = 'applied', leadGroup = 'all', leadFind = '', leadTrack = 'academy', clubFilter = 'applied', listFilter = {};
      const getLeads = async () => leadsCache || (leadsCache = (await api('leads')).leads);
      const leadCount = () => document.querySelectorAll('[data-lead-count]').forEach(c => { const n = leadsCache ? leadsCache.filter(x => x.stage === 'applied').length : 0; c.textContent = n; c.hidden = !n; });
      if (isMoney) getLeads().then(leadCount).catch(() => {});
      const moveLead = async (ld, body, v) => {
        const r = await api('lead-update', { body: { id: ld.id, ...body } });
        leadsCache = leadsCache.map(x => x.id === ld.id ? r.lead : x); leadCount(); return r.lead;
      };

      /* Three funnels: Academy (trial, payment, enrol), Speaking Club (simpler: no trial, no website) and everything else */
      const trackOf = x => x.interest === 'academy-club' ? 'club' : x.stage === 'waitlist' || x.consult || String(x.interest || '').startsWith('abroad') ? 'consult' : String(x.interest || '').startsWith('academy') ? (x.format === 'group' ? 'group' : 'academy') : 'other';
      const OPEN = x => !['scheduled', 'lost', 'access'].includes(x.stage);
      const trackTabs = list => `<div class="mini-tabs track-tabs wrap-tabs" role="tablist" aria-label="${T('Voronka', 'Воронка', 'Funnel')}">${[['academy', 'Shifo Academy'], ['group', L('Guruh darslari', 'Групповые занятия', 'Group classes')], ['club', 'Speaking Club'], ['consult', L('Konsultatsiyalar', 'Консультации', 'Consultations')], ['other', L('Boshqa savollar', 'Другие вопросы', 'Other questions')]].map(([k, t]) => { const n = list.filter(x => trackOf(x) === k && x.stage === 'applied').length; return `<button type="button" role="tab" data-track="${k}" aria-selected="${leadTrack === k}">${t}${n ? ` <span class="tt-n">${n}</span>` : ''}</button>`; }).join('')}</div>`;
      const bindTracks = v => v.querySelectorAll('[data-track]').forEach(b => b.addEventListener('click', () => { leadTrack = b.dataset.track; leadStage = 'applied'; RENDER.leads(v); }));
      const lastNoteOf = x => { const h = (x.history || []).slice().reverse().find(e => e.note); return h ? noteTxt(h.note) : x.message ? esc(x.message) : ''; };
      // Speaking Club: Applied → Reached → Payment instructions sent → Payment received; then the next payment date
      const CLUB_FLOW = ['applied', 'reached', 'payinfo', 'paid'];
      const clubStage = x => CLUB_FLOW.includes(x.stage) || x.stage === 'lost' ? x.stage : ['scheduled', 'access'].includes(x.stage) ? 'paid' : x.stage === 'waitlist' ? 'applied' : 'reached';
      const CLUB_NEXT = { applied: () => STG.reached.t(), reached: () => STG.payinfo.t(), payinfo: () => STG.paid.t() };
      const clubTag = k => `<span class="tag ${k === 'applied' ? 'rose' : k === 'lost' ? 'grey' : k === 'paid' ? 'ok' : 'blue'}">${STG[k].t()}</span>`;
      const payTag = (d, today) => { if (!d) return '<span class="muted">—</span>'; const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10); return `<span class="${d < today ? 'tag bad' : d <= soon ? 'tag warn' : ''}">${dayFmt(new Date(d + 'T12:00:00'))}</span>`; };
      const clubView = (v, list) => {
        trackNow = 'club';
        const today = todayKey(), fq = leadFind.toLowerCase();
        const all = list.filter(x => trackOf(x) === 'club' && (!fq || `${x.name} ${x.phone} ${x.email || ''} ${x.telegram || ''} ${x.message || ''}`.toLowerCase().includes(fq)));
        const cnt = k => all.filter(x => k === 'active' ? clubStage(x) !== 'lost' : clubStage(x) === k).length;
        const rows = all.filter(x => clubFilter === 'active' ? clubStage(x) !== 'lost' : clubStage(x) === clubFilter)
          .sort((a, b) => CLUB_FLOW.indexOf(clubStage(a)) - CLUB_FLOW.indexOf(clubStage(b)) || (a.nextPay || '9').localeCompare(b.nextPay || '9') || b.at.localeCompare(a.at));
        const due = all.filter(x => clubStage(x) === 'paid' && x.nextPay && x.nextPay <= new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)).length;
        v.innerHTML = `${trackTabs(list)}<div class="lead-tools">
            <input id="lead-find" type="search" placeholder="${T('Ism, telefon yoki email', 'Имя, телефон или email', 'Name, phone or email')}" value="${esc(leadFind)}" aria-label="Search">
            <button type="button" class="btn btn-p btn-sm" data-lead-add>${I('plus')}${L('Ariza qoʻshish', 'Добавить заявку', 'Add a lead')}</button>
          </div>
          <div class="club-filters" role="group" aria-label="${T('Bosqich', 'Этап', 'Step')}">${CLUB_FLOW.map(k => [k, STG[k].t()]).concat([['lost', STG.lost.t()]]).map(([k, t]) => `<button type="button" class="chip-btn" data-cf="${k}" aria-pressed="${clubFilter === k}">${t} <b>${cnt(k)}</b></button>`).join('')}</div>
          ${due ? `<p class="club-due"><span class="tag warn">${I('wallet')}${L(`${due} kishining toʻlovi yaqin yoki oʻtgan`, `Скоро или уже пора платить: ${due}`, `${due} payment${due > 1 ? 's' : ''} due soon or overdue`)}</span></p>` : ''}
          ${rows.length ? `<div class="card" style="padding:8px 12px"><div class="tbl-wrap"><table class="tbl club-tbl tbl-cards"><thead><tr><th>${L('Ism', 'Имя', 'Name')}</th><th>${L('Aloqa', 'Связь', 'Contact')}</th><th>${L('Bosqich', 'Этап', 'Step')}</th><th>${L('Keyingi toʻlov', 'Следующая оплата', 'Next payment')}</th><th>${L('Oxirgi izoh', 'Последняя заметка', 'Latest note')}</th><th>${L('Ariza', 'Заявка', 'Applied')}</th></tr></thead><tbody>
            ${rows.map(x => `<tr data-club-row="${esc(x.id)}" tabindex="0"><td><b>${esc(x.name || '—')}</b>${dupOf(x, list) ? ` <span class="tag grey">${L('Takror?', 'Дубль?', 'Duplicate?')}</span>` : ''}</td><td>${esc(x.phone || x.email || '—')}${x.contact ? `<br><small class="muted">${esc(REACH[x.contact] || x.contact)}</small>` : ''}</td><td>${clubTag(clubStage(x))}</td><td>${clubStage(x) === 'paid' ? payTag(x.nextPay, today) : '<span class="muted">—</span>'}</td><td class="club-note"><span>${lastNoteOf(x) || '—'}</span></td><td>${dayFmt(new Date(x.at))}</td></tr>`).join('')}
          </tbody></table></div></div>` : `<div class="card muted">${all.length ? L('Bu yerda hech kim yoʻq.', 'Здесь никого нет.', 'Nobody here.') : L('Speaking Club arizalari hali yoʻq.', 'Заявок в Speaking Club пока нет.', 'No Speaking Club applicants yet.')}</div>`}
          <p class="note">${L('Speaking Club aʼzolari saytdan foydalanmaydi: toʻlovdan keyin ularni Telegram guruhiga qoʻshing va keyingi toʻlov sanasini yozib qoʻying. «Qiziqmadi» istalgan bosqichda bosiladi.', 'Участники Speaking Club не пользуются сайтом: после оплаты добавьте их в Telegram-группу и запишите дату следующей оплаты. «Не заинтересован» можно нажать на любом этапе.', 'Speaking Club members don’t use the website: after they pay, add them to the Telegram group and note the next payment date. Not interested can be marked at any step.')}</p>`;
        bindTracks(v); cardify(v);
        v.querySelectorAll('[data-cf]').forEach(b => b.addEventListener('click', () => { clubFilter = b.dataset.cf; RENDER.leads(v); }));
        let ft; v.querySelector('#lead-find').addEventListener('input', e => { clearTimeout(ft); ft = setTimeout(() => { leadFind = e.target.value; RENDER.leads(v).then(() => { const f = v.querySelector('#lead-find'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }); }, 250); });
        v.querySelectorAll('[data-club-row]').forEach(r => { const go = () => clubDrawer(list.find(x => x.id === r.dataset.clubRow), v); r.addEventListener('click', go); r.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
        v.querySelector('[data-lead-add]').addEventListener('click', () => leadAdd(v));
      };
      const clubDrawer = (ld, v) => {
        trackNow = 'club';
        const st = clubStage(ld), idx = CLUB_FLOW.indexOf(st), notes = (ld.history || []).filter(e => e.note).slice().reverse(), nx = CLUB_FLOW[idx + 1];
        const p = openDrawer(`${dHead(esc(ld.name || '—'), `Speaking Club · ${SRC[ld.source] || esc(ld.source || '')} · ${dayFmt(new Date(ld.at))}`)}
          <ol class="mini-pipe">${CLUB_FLOW.map((k, i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}"><button type="button" data-set="${k}" title="${STG[k].tt()}"><i></i><span>${STG[k].t()}</span></button></li>`).join('')}</ol>
          ${st === 'lost' ? `<p class="tag grey" style="margin:-4px 0 12px">${STG.lost.t()}</p>` : ''}
          <div class="lead-card">
            <p><b>${esc(ld.phone || '—')}</b>${ld.email ? `<br><span class="muted">${esc(ld.email)}</span>` : ''}${ld.telegram ? `<br><span class="muted">@${esc(ld.telegram)}</span>` : ''}${ld.attempts ? ` <span class="tag warn">${ld.attempts} ${L('urinish', 'попыт.', ld.attempts === 1 ? 'attempt' : 'attempts')}</span>` : ''}</p>
            <div class="btn-row">${contactLinks(ld)}</div>
            ${detailRows(ld) ? `<dl class="lead-det">${detailRows(ld)}</dl>` : ''}
            ${ld.message ? `<div class="lead-msg"><p class="lbl">${L('Xabari', 'Сообщение', 'Their message')}</p><p>${esc(ld.message)}</p></div>` : ''}
          </div>
          <div class="lead-notes"><p class="lbl">${L('Izohlar', 'Заметки', 'Notes')} <span class="muted">(${notes.length})</span></p>${notes.length ? `<ul>${notes.map(e => `<li><p class="ln-meta">${dayFmt(new Date(e.at))} · ${timeFmt(new Date(e.at))} · ${esc(e.by || '')}</p><p>${noteTxt(e.note)}</p></li>`).join('')}</ul>` : `<p class="muted">${L('Hali izoh yoʻq.', 'Заметок пока нет.', 'No notes yet.')}</p>`}</div>
          <form id="club-lead-form">
            <label>${L('Yangi izoh', 'Новая заметка', 'Add a note')}<textarea name="note" rows="2" maxlength="1000" placeholder="${T('Masalan: dekabr uchun toʻladi, guruhga qoʻshildi', 'Например: оплатил(а) декабрь, добавлен(а) в группу', 'For example: paid for December, added to the group')}"></textarea></label>
            <div class="row2"><label>${L('Keyingi toʻlov', 'Следующая оплата', 'Next payment')}<input type="date" name="nextPay" value="${esc(ld.nextPay || '')}"></label>
            <label>${L('Qayta aloqa sanasi', 'Дата следующего контакта', 'Follow up on')}<input type="date" name="follow" value="${esc(ld.follow || '')}"></label></div>
            <p class="form-msg"></p>
            <div class="btn-row lead-btns">
              ${nx ? `<button class="btn btn-p" type="submit" data-go="${nx}">${I(STG[nx].ic)}${CLUB_NEXT[st]()}</button>` : ''}
              <button class="btn btn-s" type="submit" data-go="">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
              ${['applied', 'reached'].includes(st) ? `<button class="btn btn-s" type="submit" data-go="noanswer">${L('Javob yoʻq', 'Нет ответа', 'No answer')}</button>` : ''}
            </div>
            <div class="lead-more">${st !== 'lost' ? `<button class="link" type="submit" data-go="lost">${I('x')}${STG.lost.t()}</button>` : `<button class="link" type="submit" data-go="applied">${L('Qayta ochish', 'Открыть снова', 'Reopen')}</button>`}${isAdmin ? `<button class="link danger" type="button" data-lead-del>${L('Spam: oʻchirish', 'Спам: удалить', 'Spam: delete')}</button>` : ''}</div>
          </form>`);
        const f = p.querySelector('form');
        let go = '';
        f.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { go = b.dataset.go; }));
        p.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { go = b.dataset.set; f.requestSubmit(); }));
        f.addEventListener('submit', async e => {
          e.preventDefault(); const btns = f.querySelectorAll('button'); btns.forEach(b => b.disabled = true);
          const body = go === 'noanswer' ? { attempt: true } : go ? { stage: go } : {};
          if (f.follow.value !== (ld.follow || '')) body.follow = f.follow.value;
          if (go === 'paid' && !f.nextPay.value) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + 1); const n = new Date(); d.setDate(Math.min(n.getDate(), new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); f.nextPay.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }   // paid today: next payment in a month, unless a date was typed
          if (f.nextPay.value !== (ld.nextPay || '')) body.nextPay = f.nextPay.value;
          if (f.note.value.trim()) body.note = f.note.value.trim();
          if (!Object.keys(body).length) { closeDrawer(); return; }
          try { await moveLead(ld, body, v); closeDrawer(); toast(L('Saqlandi.', 'Сохранено.', 'Saved.')); RENDER.leads(v); }
          catch (err) { leadErr(p, err); btns.forEach(b => b.disabled = false); }
        });
        const del = p.querySelector('[data-lead-del]');
        if (del) del.addEventListener('click', async () => {
          if (!confirmTwice(del)) return;
          try { await api('lead-delete', { body: { id: ld.id } }); leadsCache = leadsCache.filter(x => x.id !== ld.id); leadCount(); closeDrawer(); RENDER.leads(v); } catch (err) { leadErr(p, err); }
        });
      };
      /* Every box (Academy, Group classes, Speaking Club, Consultations, Other) is one simple list: pick the box and the step
         from dropdowns, press the next step, write a note in place. The full card opens from the name, for history and contact buttons. */
      const BOXES = [['academy', () => 'Shifo Academy'], ['group', () => L('Guruh darslari', 'Групповые занятия', 'Group classes')], ['club', () => 'Speaking Club'], ['consult', () => L('Konsultatsiyalar', 'Консультации', 'Consultations')], ['other', () => L('Boshqa savollar', 'Другие вопросы', 'Other questions')]];
      const flowOf = k => k === 'club' ? CLUB_FLOW : k === 'consult' ? CONSULT_FLOW : k === 'other' ? OTHER_FLOW : FLOW;
      const stepOf = (x, k) => { const F = flowOf(k); return F.includes(x.stage) || x.stage === 'lost' ? x.stage : k === 'club' ? clubStage(x) : ['access', 'done'].includes(x.stage) ? F[F.length - 1] : 'reached'; };
      const optTxt = h => String(h).replace(/<span data-l="(uz|ru|en)">([^<]*)<\/span>/g, (m, l, t) => l === (localStorage.getItem('shifo-lang') || 'uz') ? t : '');
      /* moving a lead to another box: its interest and format follow, and its step is kept if the new box has it */
      const boxMove = (x, k) => {
        const acad = String(x.interest || '').startsWith('academy-') && x.interest !== 'academy-club' ? x.interest : 'academy-general';
        const fields = k === 'academy' ? { interest: acad, format: 'one' } : k === 'group' ? { interest: acad, format: 'group' } : k === 'club' ? { interest: 'academy-club', format: '' } : k === 'consult' ? { interest: 'abroad' } : { interest: 'other', format: '' };
        const F = flowOf(k), st = x.stage === 'waitlist' && k !== 'consult' ? 'reached' : x.stage;
        return { fields, stage: F.includes(st) || st === 'lost' ? st : F.includes('reached') ? 'reached' : 'applied' };
      };
      const listView = (v, list) => {
        const k0 = leadTrack, FL = flowOf(k0); trackNow = k0 === 'group' ? 'academy' : k0;
        const today = todayKey(), fq = leadFind.toLowerCase();
        if (!listFilter[k0] || (listFilter[k0] !== 'lost' && !FL.includes(listFilter[k0]))) listFilter[k0] = 'applied';
        const cur = listFilter[k0];
        const all = list.filter(x => trackOf(x) === k0 && (!fq || `${x.name} ${x.phone} ${x.email || ''} ${x.telegram || ''} ${x.message || ''}`.toLowerCase().includes(fq)));
        const cnt = f => all.filter(x => stepOf(x, k0) === f).length;
        const since = x => { const h = (x.history || []).slice().reverse().find(e => e.to === 'waitlist'); return h ? h.at : x.updated || x.at; };
        const rows = all.filter(x => stepOf(x, k0) === cur).sort(cur === 'waitlist' ? (a, b) => since(a).localeCompare(since(b)) : (a, b) => (a.follow || '9').localeCompare(b.follow || '9') || b.at.localeCompare(a.at));
        const due = all.filter(x => !['scheduled', 'lost'].includes(stepOf(x, k0)) && x.follow && x.follow <= today).length;
        const nextTxt = k => STG[k].t();
        const row = x => {
          const st = stepOf(x, k0), i = FL.indexOf(st), nx = st === 'lost' || st === 'waitlist' ? null : FL[i + 1] || null;
          const sub = [k0 === 'club' ? '' : esc((SUB[x.interest] || interestTxt(x.interest)).replace(/^Academy · /, '')), dayFmt(new Date(x.at))].filter(Boolean).join(' · ');
          const isPay = k0 === 'club' && st === 'paid';
          const when = x.trial && st === 'trial' ? `<small class="muted lr-when">${dayFmt(new Date(x.trial.start))}, ${timeFmt(new Date(x.trial.start))}${x.trial.teacher ? ' · ' + esc(tnm(x.trial.teacher)) : ''}</small>` : '';
          return `<tr data-row="${esc(x.id)}">
            <td><button type="button" class="lr-name" data-open="${esc(x.id)}">${esc(x.name || '—')}</button>${x.attempts ? ` <span class="tag warn">${x.attempts} ${L('urinish', 'попыт.', x.attempts === 1 ? 'attempt' : 'attempts')}</span>` : ''}${dupOf(x, list) ? ` <span class="tag grey">${L('Takror?', 'Дубль?', 'Duplicate?')}</span>` : ''}<br><small class="muted">${sub}</small></td>
            <td>${x.phone ? `<a href="tel:${esc(String(x.phone).replace(/[^\d+]/g, ''))}">${esc(x.phone)}</a>` : esc(x.email || '—')}${x.contact ? `<br><small class="muted">${esc(REACH[x.contact] || x.contact)}</small>` : ''}</td>
            <td><select class="lr-sel" data-box aria-label="${T('Boʻlim', 'Раздел', 'Section')}">${BOXES.map(([k, t]) => `<option value="${k}"${k === k0 ? ' selected' : ''}>${optTxt(t())}</option>`).join('')}</select></td>
            <td><select class="lr-sel" data-step aria-label="${T('Bosqich', 'Этап', 'Step')}">${FL.concat(['lost']).map(k => `<option value="${k}"${k === st ? ' selected' : ''}>${optTxt(STG[k].t())}</option>`).join('')}</select>${when}${nx ? `<button type="button" class="btn btn-p btn-sm lr-next" data-next="${nx}" title="${T('Keyingi bosqich', 'Следующий этап', 'Next step')}">${nextTxt(nx)}</button>` : ''}</td>
            <td>${st === 'lost' || (st === 'scheduled' && k0 !== 'consult') ? '<span class="muted">—</span>' : `<input type="date" class="lr-date${!isPay && x.follow && x.follow <= today ? ' due' : ''}" ${isPay ? 'data-pay' : 'data-follow'} value="${esc(isPay ? x.nextPay || '' : x.follow || '')}" aria-label="${isPay ? T('Keyingi toʻlov', 'Следующая оплата', 'Next payment') : T('Qayta aloqa', 'Связаться', 'Follow up')}">`}</td>
            <td class="lr-note"><span class="lr-ntext">${lastNoteOf(x) || ''}</span><button type="button" class="link" data-note>${I('plus')}${L('Izoh', 'Заметка', 'Note')}</button></td>
          </tr>`;
        };
        v.innerHTML = `${trackTabs(list)}${k0 === 'group' ? `<h3 class="track-title">Shifo Life Academy · ${L('Guruh darslari', 'Групповые занятия', 'Group classes')}</h3>` : ''}<div class="lead-tools">
            <input id="lead-find" type="search" placeholder="${T('Ism, telefon yoki email', 'Имя, телефон или email', 'Name, phone or email')}" value="${esc(leadFind)}" aria-label="Search">
            <button type="button" class="btn btn-p btn-sm" data-lead-add>${I('plus')}${L('Ariza qoʻshish', 'Добавить заявку', 'Add a lead')}</button>
          </div>
          <div class="club-filters" role="group" aria-label="${T('Bosqich', 'Этап', 'Step')}">${FL.concat(['lost']).map(k => `<button type="button" class="chip-btn" data-lf="${k}" aria-pressed="${cur === k}">${STG[k].t()} <b>${cnt(k)}</b></button>`).join('')}</div>
          ${due ? `<p class="club-due"><span class="tag bad">${I('clock')}${L(`Bugun ${due} ta qayta aloqa`, `Связаться сегодня: ${due}`, `${due} to follow up today`)}</span></p>` : ''}
          ${rows.length ? `<div class="card" style="padding:8px 12px"><div class="tbl-wrap"><table class="tbl lead-rows tbl-cards"><thead><tr><th>${L('Ism', 'Имя', 'Name')}</th><th>${L('Aloqa', 'Связь', 'Contact')}</th><th>${L('Boʻlim', 'Раздел', 'Section')}</th><th>${L('Bosqich', 'Этап', 'Step')}</th><th>${k0 === 'club' ? L('Sana', 'Дата', 'Date') : L('Qayta aloqa', 'Связаться', 'Follow up')}</th><th>${L('Izoh', 'Заметка', 'Note')}</th></tr></thead><tbody>
            ${rows.map(row).join('')}</tbody></table></div></div>` : `<div class="card muted">${all.length ? L('Bu bosqichda hech kim yoʻq.', 'На этом этапе никого нет.', 'Nobody at this step.') : L('Bu yerda hali ariza yoʻq.', 'Здесь пока нет заявок.', 'No applicants here yet.')}</div>`}
          <p class="note">${L('Boʻlim va bosqichni roʻyxatdan tanlang. «Qiziqmadi» istalgan bosqichda tanlanadi. Toʻliq karta ism bosilganda ochiladi.', 'Раздел и этап выбирайте из списка. «Не заинтересован» можно выбрать на любом этапе. Полная карточка открывается по имени.', 'Pick the section and the step from the dropdowns. Not interested can be picked at any step. Click a name for the full card.')}</p>`;
        bindTracks(v); cardify(v);
        v.querySelectorAll('[data-lf]').forEach(b => b.addEventListener('click', () => { listFilter[k0] = b.dataset.lf; RENDER.leads(v); }));
        let ft; v.querySelector('#lead-find').addEventListener('input', e => { clearTimeout(ft); ft = setTimeout(() => { leadFind = e.target.value; RENDER.leads(v).then(() => { const f = v.querySelector('#lead-find'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }); }, 250); });
        v.querySelector('[data-lead-add]').addEventListener('click', () => leadAdd(v));
        const ldOf = el => list.find(x => x.id === el.closest('[data-row]').dataset.row);
        const saveTo = async (ld, body, msg) => { try { await moveLead(ld, body, v); if (msg) toast(msg); RENDER.leads(v); } catch (err) { toast(errMsg(err)); RENDER.leads(v); } };
        /* a step that needs details opens its form: trial (teacher and time), enrol (package), consultation (time) */
        const goStep = (ld, k) => {
          if (k === 'trial' && isAcademy(ld) && !ld.trial) return trialForm(ld, v);
          if (k === 'scheduled' && k0 !== 'consult' && k0 !== 'club' && isAcademy(ld)) return enrolForm(ld, v);
          if (k === 'scheduled' && k0 === 'consult') return consultForm(ld, v);
          const body = { stage: k };
          if (k0 === 'club' && k === 'paid' && !ld.nextPay) { const d = new Date(), n = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(n, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); body.nextPay = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
          saveTo(ld, body, `${esc(ld.name)}: ${STG[k].tt()}`);
        };
        v.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { const ld = ldOf(b); (k0 === 'club' ? clubDrawer : leadDrawer)(ld, v); }));
        v.querySelectorAll('[data-box]').forEach(sel => sel.addEventListener('change', () => { const ld = ldOf(sel), k = sel.value; saveTo(ld, boxMove(ld, k), `${esc(ld.name)} → ${optTxt(BOXES.find(b => b[0] === k)[1]())}`); }));
        v.querySelectorAll('[data-step]').forEach(sel => sel.addEventListener('change', () => goStep(ldOf(sel), sel.value)));
        v.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', () => { b.disabled = true; goStep(ldOf(b), b.dataset.next); }));
        v.querySelectorAll('[data-follow]').forEach(inp => inp.addEventListener('change', () => saveTo(ldOf(inp), { follow: inp.value }, L('Saqlandi.', 'Сохранено.', 'Saved.'))));
        v.querySelectorAll('[data-pay]').forEach(inp => inp.addEventListener('change', () => saveTo(ldOf(inp), { nextPay: inp.value }, L('Saqlandi.', 'Сохранено.', 'Saved.'))));
        v.querySelectorAll('[data-note]').forEach(b => b.addEventListener('click', () => {
          const td = b.closest('td'), ld = ldOf(b);
          td.querySelector('[data-note]').hidden = true;
          td.insertAdjacentHTML('beforeend', `<form class="lr-noteform"><input type="text" maxlength="1000" placeholder="${T('Masalan: javob bermadi, ertaga yana', 'Например: не ответил(а), завтра ещё раз', 'For example: no answer, try again tomorrow')}" aria-label="${T('Izoh', 'Заметка', 'Note')}"><button class="btn btn-p btn-sm" type="submit">${I('check')}</button></form>`);
          const f = td.querySelector('.lr-noteform'), inp = f.querySelector('input'); inp.focus();
          f.addEventListener('submit', e => { e.preventDefault(); const t = inp.value.trim(); if (!t) { RENDER.leads(v); return; } saveTo(ld, { note: t }, L('Izoh saqlandi.', 'Заметка сохранена.', 'Note saved.')); });
          inp.addEventListener('keydown', e => { if (e.key === 'Escape') RENDER.leads(v); });
        }));
      };
      RENDER.leads = async v => {
        v.innerHTML = loading;
        let list; try { list = await getLeads(); } catch (e) { v.innerHTML = failed(e); return; }
        leadCount();
        return listView(v, list);
        trackNow = leadTrack; const FL = leadTrack === 'consult' ? CONSULT_FLOW : leadTrack === 'other' ? OTHER_FLOW : FLOW;
        if (!FL.includes(leadStage) && leadStage !== 'lost') leadStage = 'applied';
        const today = todayKey(), fq = leadFind.toLowerCase();
        const pool = list.filter(x => trackOf(x) === leadTrack && (leadTrack !== 'other' || leadGroup === 'all' || groupOf(x.interest) === leadGroup) && (!fq || `${x.name} ${x.phone} ${x.email || ''} ${x.telegram || ''} ${x.message}`.toLowerCase().includes(fq)));
        const at = k => pool.filter(x => x.stage === k);
        const since = x => { const h = (x.history || []).slice().reverse().find(e => e.to === 'waitlist'); return h ? h.at : x.updated || x.at; };
        const cards = leadStage === 'waitlist' ? at('waitlist').sort((a, b) => since(a).localeCompare(since(b))) : at(leadStage).sort((a, b) => (a.follow || '9') .localeCompare(b.follow || '9') || b.at.localeCompare(a.at));
        const win = FL[FL.length - 1], done = list.filter(x => trackOf(x) === leadTrack && (x.stage === win || x.stage === 'lost')), rate = done.length ? Math.round(done.filter(x => x.stage === win).length / done.length * 100) : null;
        const due = pool.filter(x => !['scheduled', 'lost'].includes(x.stage) && x.follow && x.follow <= today).length;
        const lastNote = x => { const h = (x.history || []).slice().reverse().find(e => e.note); return h ? noteTxt(h.note) : x.message ? esc(x.message) : ''; };
        const card = x => { const nx = nextOf(x.stage, x);
          return `<article class="lead-c" data-lead="${esc(x.id)}" tabindex="0">
            <div class="lc-top"><b>${esc(x.name || '—')}</b>${dupOf(x, list) ? `<span class="tag grey" title="${T('Shu email yoki telefon bilan boshqa ariza bor', 'Есть другая заявка с этим email или телефоном', 'Another lead has this email or phone')}">${L('Takror?', 'Дубль?', 'Duplicate?')}</span>` : ''}${x.attempts ? `<span class="tag warn">${x.attempts} ${L('urinish', 'попыт.', x.attempts === 1 ? 'attempt' : 'attempts')}</span>` : ''}</div>
            <p class="lc-sub">${esc(interestTxt(x.interest))}${x.format === 'group' ? ` · <span class="tag rose">${L('Guruh', 'Группа', 'Group')}</span>` : ''} · ${dayFmt(new Date(x.at))}</p>${x.stage === 'waitlist' ? `<p class="lc-wait">${I('clock')}<span>${L('Navbatda', 'В очереди с', 'Waiting since')} ${dayFmt(new Date(since(x)))}</span></p>` : ''}
            <p class="lc-phone">${esc(x.phone || x.email || '—')}${x.contact ? ` <span class="muted">· ${esc(REACH[x.contact] || x.contact)}</span>` : ''}</p>
            ${lastNote(x) && !(x.trial && x.stage === 'confirmed' && /^Trial booked:/.test(lastNote(x))) ? `<p class="lc-note"><span>${lastNote(x)}</span></p>` : ''}
            ${x.follow ? `<p class="lc-follow${x.follow < today ? ' late' : x.follow === today ? ' today' : ''}">${I('clock')}<span>${L('Qayta aloqa', 'Связаться', 'Follow up')}: ${dayFmt(new Date(x.follow + 'T12:00:00'))}</span></p>` : ''}
            ${x.trial && x.stage === 'confirmed' ? `<p class="lc-trial">${I('video')}<span>${L('Sinov', 'Пробный', 'Trial')}: ${dayFmt(new Date(x.trial.start))}, ${timeFmt(new Date(x.trial.start))}${x.trial.teacher ? ' · ' + esc(tnm(x.trial.teacher)) : ''}</span></p>` : ''}
            ${x.consult && x.stage === 'scheduled' ? `<p class="lc-trial">${I('calendar')}<span>${L('Konsultatsiya', 'Консультация', 'Consultation')}: ${dayFmt(inTz(x.consult.start, x.consult.tz || 'Asia/Tashkent'))}, ${timeFmt(inTz(x.consult.start, x.consult.tz || 'Asia/Tashkent'))} (${(TZNAME[x.consult.tz] || TZNAME['Asia/Tashkent'])()})</span></p>` : ''}
            <div class="lc-act">${x.stage === 'waitlist' ? `<button type="button" class="btn btn-p btn-sm" data-consult="${esc(x.id)}">${I('calendar')}${L('Konsultatsiyaga yozish', 'Записать на консультацию', 'Book consultation')}</button>` : ''}${x.stage === 'reached' && canTrial(x) ? `<button type="button" class="btn btn-p btn-sm" data-trial="${esc(x.id)}">${I('video')}${L('Sinovga yozish', 'Записать на пробный', 'Book trial')}</button>` : canEnrol(x) ? `<button type="button" class="btn btn-p btn-sm" data-enrol="${esc(x.id)}">${I('user-plus')}${L('Talaba qilish', 'Зачислить', 'Enrol')}</button>` : nx ? `<button type="button" class="btn btn-p btn-sm" data-next="${esc(x.id)}">${STG[nx].t()}</button>` : ''}${['applied', 'reached'].includes(x.stage) ? `<button type="button" class="btn btn-s btn-sm" data-noanswer="${esc(x.id)}">${L('Javob yoʻq', 'Нет ответа', 'No answer')}</button>` : ''}</div>
          </article>`; };
        v.innerHTML = `${trackTabs(list)}<div class="lead-tools">
            <input id="lead-find" type="search" placeholder="${T('Ism, telefon yoki email', 'Имя, телефон или email', 'Name, phone or email')}" value="${esc(leadFind)}" aria-label="Search">
            ${leadTrack === 'other' ? `<select id="lead-group" aria-label="Interest">${[['all', T('Barcha yoʻnalishlar', 'Все направления', 'All interests')]].concat(Object.entries(GROUPS).filter(([k]) => k !== 'academy' && k !== 'abroad')).map(([k, t]) => `<option value="${k}"${leadGroup === k ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
            <button type="button" class="btn btn-p btn-sm" data-lead-add>${I('plus')}${L('Ariza qoʻshish', 'Добавить заявку', 'Add a lead')}</button>
          </div>
          <ol class="pipe${FL.length < 6 ? ' pipe-' + FL.length : ''}">${FL.map((k, i) => `<li><button type="button" data-stage="${k}" aria-pressed="${k === leadStage}"><span class="pn">${i + 1}</span><b>${at(k).length}</b><span class="pl">${STG[k].t()}</span><small>${STG[k].hint()}</small></button></li>`).join('')}</ol>
          <div class="pipe-foot"><span>${due ? `<span class="tag bad">${I('clock')}${L(`Bugun ${due} ta qayta aloqa`, `Связаться сегодня: ${due}`, `${due} to follow up today`)}</span>` : ''}${rate != null ? `<span class="muted">${L('Konversiya', 'Конверсия', 'Conversion')}: <b>${rate}%</b></span>` : ''}</span>
            <span class="pf-links"><button type="button" class="link${leadStage === 'lost' ? ' on' : ''}" data-stage="lost">${STG.lost.t()} (${at('lost').length})</button></span></div>
          <h3 class="lead-h">${STG[leadStage].t()}${leadStage !== 'lost' && leadStage !== 'scheduled' ? ` <span class="muted">· ${STG[leadStage].hint()}</span>` : ''}</h3>${leadStage === 'waitlist' ? `<p class="muted wl-note">${L('Navbat tartibida: birinchi yozilgan — birinchi.', 'По порядку очереди: кто раньше записан — тот первый.', 'In queue order: first added, first served.')}</p>` : ''}
          ${cards.length ? `<div class="lead-grid">${cards.map(card).join('')}</div>` : `<div class="card muted">${list.length ? L('Bu bosqichda hech kim yoʻq.', 'На этом этапе никого нет.', 'Nobody at this step.') : L('Hali ariza yoʻq. Saytdagi Academy, Abroad va Bogʻlanish formalaridan kelgan arizalar shu yerda paydo boʻladi.', 'Заявок пока нет. Заявки с форм Academy, Abroad и «Контакты» на сайте появятся здесь.', 'No applications yet. Applications from the website’s Academy, Abroad and Contact forms appear here.')}</div>`}`;
        bindTracks(v);
        const lg = v.querySelector('#lead-group'); if (lg) lg.addEventListener('change', e => { leadGroup = e.target.value; RENDER.leads(v); });
        let ft; v.querySelector('#lead-find').addEventListener('input', e => { clearTimeout(ft); ft = setTimeout(() => { leadFind = e.target.value; RENDER.leads(v).then(() => { const f = v.querySelector('#lead-find'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }); }, 250); });
        v.querySelectorAll('[data-stage]').forEach(b => b.addEventListener('click', () => { leadStage = b.dataset.stage; RENDER.leads(v); }));
        v.querySelectorAll('[data-next]').forEach(b => b.addEventListener('click', async e => {
          e.stopPropagation(); const ld = list.find(x => x.id === b.dataset.next), nx = nextOf(ld.stage, ld); b.disabled = true;
          try { await moveLead(ld, { stage: nx }, v); toast(L(`${esc(ld.name)}: ${STG[nx].tt()}`, `${esc(ld.name)}: ${STG[nx].tt()}`, `${esc(ld.name)} → ${STG[nx].tt()}`)); RENDER.leads(v); } catch (err) { toast(errMsg(err)); b.disabled = false; }
        }));
        v.querySelectorAll('[data-consult]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); consultForm(list.find(x => x.id === b.dataset.consult), v); }));
        v.querySelectorAll('[data-trial]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); trialForm(list.find(x => x.id === b.dataset.trial), v); }));
        v.querySelectorAll('[data-enrol]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); enrolForm(list.find(x => x.id === b.dataset.enrol), v); }));
        v.querySelectorAll('[data-noanswer]').forEach(b => b.addEventListener('click', async e => {
          e.stopPropagation(); const ld = list.find(x => x.id === b.dataset.noanswer); b.disabled = true;
          try { const n = await moveLead(ld, { attempt: true }, v); toast(L(`${n.attempts}-urinish qayd etildi. Ertaga yana.`, `Попытка ${n.attempts} записана. Повторим завтра.`, `Attempt ${n.attempts} noted. Follow up tomorrow.`)); RENDER.leads(v); } catch (err) { toast(errMsg(err)); b.disabled = false; }
        }));
        v.querySelectorAll('.lead-c').forEach(c => { const go = () => leadDrawer(list.find(x => x.id === c.dataset.lead), v); c.addEventListener('click', go); c.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === c) go(); }); });
        v.querySelector('[data-lead-add]').addEventListener('click', () => leadAdd(v));
      };
      const leadDrawer = (ld, v) => {
        const hist = (ld.history || []).slice().reverse().map(e => `<li><div class="lh-dot"></div><div><p class="lh-meta">${dayFmt(new Date(e.at))} · ${timeFmt(new Date(e.at))} · ${esc(e.by || '')}</p>${e.to ? `<p class="lh-stage">${e.from && STG[e.from] ? `${STG[e.from].t()} ${I('arrow')} ` : ''}<b>${STG[e.to] ? STG[e.to].t() : esc(e.to)}</b></p>` : ''}${e.note ? `<p class="lh-note">${noteTxt(e.note)}</p>` : ''}</div></li>`).join('');
        trackNow = trackOf(ld); const LF = flowFor(ld), idx = LF.indexOf(ld.stage), notes = (ld.history || []).filter(e => e.note).slice().reverse();
        const p = openDrawer(`${dHead(esc(ld.name || '—'), `${esc(interestTxt(ld.interest))}${ld.format === 'group' ? ` · ${T('guruhda', 'в группе', 'in a group')}` : ld.format === 'one' ? ` · ${T('yakka', 'индивидуально', 'one-on-one')}` : ''} · ${SRC[ld.source] || esc(ld.source || '')}`)}
          <ol class="mini-pipe">${LF.map((k, i) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}"><button type="button" data-set="${k}" title="${STG[k].tt()}"><i></i><span>${STG[k].t()}</span></button></li>`).join('')}</ol>
          ${ld.stage === 'lost' ? `<p class="tag grey" style="margin:-4px 0 12px">${STG.lost.t()}</p>` : ld.stage === 'waitlist' ? `<p class="tag warn" style="margin:-4px 0 12px">${I('clock')}${STG.waitlist.t()}</p>` : ''}
          <div class="lead-card">
            <p><b>${esc(ld.phone || '—')}</b>${ld.email ? `<br><span class="muted">${esc(ld.email)}</span>` : ''}${ld.telegram ? `<br><span class="muted">@${esc(ld.telegram)}</span>` : ''}${ld.attempts ? ` <span class="tag warn">${ld.attempts} ${L('urinish', 'попыт.', ld.attempts === 1 ? 'attempt' : 'attempts')}</span>` : ''}</p>
            <div class="btn-row">${contactLinks(ld)}</div>
            ${detailRows(ld) ? `<dl class="lead-det">${detailRows(ld)}</dl>` : ''}
            ${ld.message ? `<div class="lead-msg"><p class="lbl">${L('Xabari', 'Сообщение', 'Their message')}</p><p>${esc(ld.message)}</p></div>` : ''}
          </div>
          <div class="lead-notes"><p class="lbl">${L('Izohlar', 'Заметки', 'Notes')} <span class="muted">(${notes.length})</span></p>${notes.length ? `<ul>${notes.map(e => `<li><p class="ln-meta">${dayFmt(new Date(e.at))} · ${timeFmt(new Date(e.at))} · ${esc(e.by || '')}</p><p>${noteTxt(e.note)}</p></li>`).join('')}</ul>` : `<p class="muted">${L('Hali izoh yoʻq. Har bogʻlanishdan keyin qisqa izoh qoldiring.', 'Заметок пока нет. После каждого контакта оставляйте короткую заметку.', 'No notes yet. Leave a short note after each contact.')}</p>`}</div>
          <form id="lead-form">
            <label>${L('Yangi izoh', 'Новая заметка', 'Add a note')}<textarea name="note" rows="2" maxlength="1000" placeholder="${trackOf(ld) === 'academy' ? T('Masalan: juma 18:00 ga sinov darsi', 'Например: пробный урок в пятницу 18:00', 'For example: trial lesson Friday 18:00') : T('Masalan: toʻladi, keyingi hafta qoʻngʻiroq qilishni soʻradi', 'Например: оплатил(а), просит позвонить на следующей неделе', 'For example: paid, asked for a call next week')}"></textarea></label>
            <label>${L('Qayta aloqa sanasi', 'Дата следующего контакта', 'Follow up on')}<input type="date" name="follow" value="${esc(ld.follow || '')}"></label>
            <p class="form-msg"></p>
            <div class="btn-row lead-btns">
              ${ld.stage === 'waitlist' || (ld.stage === 'scheduled' && ld.consult) ? `<button class="btn btn-p" type="button" data-consult-open>${I('calendar')}${ld.consult ? L('Konsultatsiya vaqtini oʻzgartirish', 'Перенести консультацию', 'Move the consultation') : L('Konsultatsiyaga yozish', 'Записать на консультацию', 'Book consultation')}</button>` : ''}
              ${canTrial(ld) ? `<button class="btn ${['reached', 'confirmed'].includes(ld.stage) && !ld.trial ? 'btn-p' : 'btn-s'}" type="button" data-trial-open>${I('video')}${ld.trial ? L('Sinov vaqtini oʻzgartirish', 'Изменить время пробного', 'Change trial time') : L('Sinovga yozish', 'Записать на пробный', 'Book trial')}</button>` : ''}
              ${['reached', 'confirmed'].includes(ld.stage) && canTrial(ld) ? '' : canEnrol(ld) ? `<button class="btn btn-p" type="button" data-enrol-open>${I('user-plus')}${L('Talaba qilish', 'Зачислить', 'Enrol')}</button>` : nextOf(ld.stage, ld) ? `<button class="btn btn-p" type="submit" data-go="${nextOf(ld.stage, ld)}">${STG[nextOf(ld.stage, ld)].t()} </button>` : ''}
              <button class="btn btn-s" type="submit" data-go="">${I('check')}${L('Izohni saqlash', 'Сохранить заметку', 'Save note')}</button>
              ${['applied', 'reached'].includes(ld.stage) ? `<button class="btn btn-s" type="submit" data-go="noanswer">${L('Javob yoʻq', 'Нет ответа', 'No answer')}</button>` : ''}
            </div>
            <div class="lead-more">${String(ld.interest || '').startsWith('academy') && ld.interest !== 'academy-club' ? `<button class="link" type="button" data-fmt="${ld.format === 'group' ? 'one' : 'group'}">${I('users')}${ld.format === 'group' ? L('Yakka darsga oʻtkazish', 'Перевести на индивидуальные', 'Switch to one-on-one') : L('Guruh roʻyxatiga', 'В список на группу', 'Wants a group')}</button>` : ''}${ld.stage === 'waitlist' ? `<button class="link" type="submit" data-go="reached">${L('Navbatdan chiqarish', 'Вернуть в воронку', 'Back to the funnel')}</button>` : ld.stage !== 'lost' && ld.stage !== 'scheduled' && ld.stage !== 'done' && nextOf(ld.stage, ld) !== 'waitlist' ? `<button class="link" type="submit" data-go="waitlist">${I('clock')}${L('Konsultatsiya navbatiga', 'В очередь на консультацию', 'Add to consultation waitlist')}</button>` : ''}${ld.stage === 'lost' ? `<button class="link" type="submit" data-go="applied">${L('Qayta ochish', 'Открыть снова', 'Reopen')}</button>` : `<button class="link" type="submit" data-go="lost">${I('x')}${STG.lost.t()}</button>`}${isAdmin ? `<button type="button" class="link danger" data-lead-del>${L('Spam: oʻchirish', 'Спам: удалить', 'Spam: delete')}</button>` : ''}</div>
          </form>
          <details class="lead-histw"${(ld.history || []).length <= 3 ? ' open' : ''}><summary>${L('Tarix', 'История', 'History')} (${(ld.history || []).length})</summary><ul class="lead-hist">${hist}</ul></details>`);
        const f = p.querySelector('form');
        let go = '';
        f.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { go = b.dataset.go; }));
        p.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => { go = b.dataset.set; f.requestSubmit(); }));
        f.addEventListener('submit', async e => {
          e.preventDefault(); const btns = f.querySelectorAll('button'); btns.forEach(b => b.disabled = true);
          const body = go === 'noanswer' ? { attempt: true } : go ? { stage: go } : {};
          if (go !== 'noanswer' || f.follow.value !== (ld.follow || '')) body.follow = f.follow.value;
          if (f.note.value.trim()) body.note = f.note.value.trim();
          if (!go && !body.note && body.follow === (ld.follow || '')) { closeDrawer(); return; }
          try { await moveLead(ld, body, v); closeDrawer(); toast(L('Saqlandi.', 'Сохранено.', 'Saved.')); RENDER.leads(v); }
          catch (err) { leadErr(p, err); btns.forEach(b => b.disabled = false); }
        });
        const eo = p.querySelector('[data-enrol-open]'); if (eo) eo.addEventListener('click', () => enrolForm(ld, v));
        const to = p.querySelector('[data-trial-open]'); if (to) to.addEventListener('click', () => trialForm(ld, v));
        const co = p.querySelector('[data-consult-open]'); if (co) co.addEventListener('click', () => consultForm(ld, v));
        const fb = p.querySelector('[data-fmt]');
        if (fb) fb.addEventListener('click', async () => { fb.disabled = true;
          try { await moveLead(ld, { fields: { format: fb.dataset.fmt } }, v); closeDrawer(); toast(fb.dataset.fmt === 'group' ? L('Guruh roʻyxatiga qoʻshildi.', 'Добавлен(а) в список на группу.', 'Added to the group list.') : L('Yakka darsga oʻtkazildi.', 'Переведён(а) на индивидуальные.', 'Switched to one-on-one.')); RENDER.leads(v); }
          catch (err) { leadErr(p, err); fb.disabled = false; } });
        const del = p.querySelector('[data-lead-del]');
        if (del) del.addEventListener('click', async () => {
          if (!confirmTwice(del)) return;
          try { await api('lead-delete', { body: { id: ld.id } }); leadsCache = leadsCache.filter(x => x.id !== ld.id); leadCount(); closeDrawer(); RENDER.leads(v); } catch (err) { leadErr(p, err); }
        });
      };
      /* Enrol: a paid Academy lead becomes a student in one step (student record, teacher, first month, login invite) */
      /* Book consultation: a paid, waitlisted lead gets one of Mavjuda opa's free times */
      const consultForm = async (ld, v) => {
        let C; try { C = await api('consults'); } catch (e) { toast(errMsg(e)); return; }
        const S = C.settings, tzn = TZNAME[S.tz]();
        if (!C.free.length) { openDrawer(`${dHead(L('Konsultatsiyaga yozish', 'Записать на консультацию', 'Book consultation'), esc(ld.name || ''))}<p class="callout">${I('alert')}<span>${L('Mavjuda opaning boʻsh vaqti yoʻq. Avval CRM → Konsultatsiyalar boʻlimida uning haftalik vaqtlarini kiriting.', 'У Мавжуды опы нет свободного времени. Сначала укажите её недельные часы в CRM → Консультации.', 'Mavjuda opa has no free times. First enter her weekly hours in CRM → Consultations.')}</span></p>`); return; }
        const byDay = {}; C.free.forEach(iso => { const d = inTz(iso, S.tz), k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; (byDay[k] = byDay[k] || { d, list: [] }).list.push(iso); });
        const kind0 = String(ld.interest || '').startsWith('academy') ? 'academy' : (ld.details && /diplom/i.test(JSON.stringify(ld.details))) ? 'diploma' : 'abroad';
        const via0 = ['whatsapp', 'telegram'].includes(ld.contact) ? ld.contact : ld.contact === 'phone' ? 'phone' : 'telegram';
        const p = openDrawer(`${dHead(ld.consult ? L('Konsultatsiya vaqtini oʻzgartirish', 'Перенести консультацию', 'Move the consultation') : L('Konsultatsiyaga yozish', 'Записать на консультацию', 'Book consultation'), esc(ld.name || ''))}
          <form id="consult-form">
            <p class="club-h">${L('Mavjuda opaning boʻsh vaqti', 'Свободное время Мавжуды опы', 'Mavjuda opa’s free times')} (${tzn})</p>
            <div class="cs-free">${Object.values(byDay).map(g => `<div class="cs-fday"><b>${dayFmt(g.d)}</b><div class="pills">${g.list.map(iso => `<label class="pill"><input type="radio" name="start" value="${iso}" required><span>${timeFmt(inTz(iso, S.tz))}</span></label>`).join('')}</div></div>`).join('')}</div>
            <div class="row2"><label>${L('Mavzu', 'Тема', 'Topic')}<select name="kind">${[['abroad', T('Chet elda oʻqish/ish', 'Учёба/работа за рубежом', 'Study / work abroad')], ['diploma', T('Diplom baholash', 'Оценка диплома', 'Diploma evaluation')], ['academy', 'Shifo Academy']].map(([k, t]) => `<option value="${k}"${kind0 === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
            <label>${L('Qayerda', 'Где', 'Where')}<select name="via">${[['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'], ['phone', T('Telefon qoʻngʻirogʻi', 'Звонок', 'Phone call')]].concat(S.link ? [['link', T('Video havola', 'Видеоссылка', 'Video link')]] : []).map(([k, t]) => `<option value="${k}"${via0 === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
            <label>${L('Izoh', 'Заметка', 'Note')}<input name="note" maxlength="300" placeholder="${T('Masalan: hamshiralik diplomi, AQSh', 'Например: диплом медсестры, США', 'e.g. nursing diploma, USA')}"></label>
            <label class="check enrol-inv"><input type="checkbox" name="paid" required><span>${L('Konsultatsiya uchun toʻlov olindi', 'Консультация оплачена', 'The consultation is paid')}</span></label>
            <p class="form-msg"></p>
            <button class="btn btn-p" type="submit">${I('calendar')}${L('Yozish', 'Записать', 'Book')}</button>
          </form>`);
        const f = p.querySelector('form');
        f.addEventListener('submit', async e => {
          e.preventDefault(); const btn = f.querySelector('[type=submit]'); btn.disabled = true;
          const start = (f.querySelector('input[name=start]:checked') || {}).value;
          try {
            const r = await api('consult-book', { body: { consult: { lead: ld.id, start, kind: f.kind.value, via: f.via.value, note: f.note.value.trim(), paid: f.paid.checked } } });
            leadsCache = leadsCache.map(x => x.id === ld.id ? r.lead : x); leadCount(); closeDrawer();
            toast(L(`Yozildi: ${dayFmt(inTz(start, S.tz))}, ${timeFmt(inTz(start, S.tz))} (${tzn}). Unga Telegram/WhatsApp’da yozing.`, `Записано: ${dayFmt(inTz(start, S.tz))}, ${timeFmt(inTz(start, S.tz))} (${tzn}). Сообщите человеку в Telegram/WhatsApp.`, `Booked: ${dayFmt(inTz(start, S.tz))}, ${timeFmt(inTz(start, S.tz))} (${tzn}). Let them know in Telegram/WhatsApp.`));
            RENDER.leads(v);
          } catch (err) { leadErr(p, err); btn.disabled = false; }
        });
      };
      const isAcademy = ld => String(ld.interest || '').startsWith('academy') && ld.interest !== 'academy-club';
      const canEnrol = ld => ld.stage === 'paid' && String(ld.interest || '').startsWith('academy') && !ld.enrolled;
      // Book trial: from the first call until the trial is given (Confirmed with a trial booked can move it)
      const canTrial = ld => isAcademy(ld) && (['applied', 'reached', 'confirmed', 'waitlist'].includes(ld.stage) || (ld.stage === 'trial' && !!ld.trial));
      const TRIAL_TZ = [['America/New_York', 'New York'], ['America/Chicago', 'Chicago'], ['America/Los_Angeles', 'Los Angeles'], ['Asia/Tashkent', T('Toshkent', 'Ташкент', 'Tashkent')]];
      /* a teacher's weekly available times (trials are booked only into them) */
      const availEditor = (tid, tname, A, onSaved) => {
        const DAYN = [[1, T('Dushanba', 'Понедельник', 'Monday')], [2, T('Seshanba', 'Вторник', 'Tuesday')], [3, T('Chorshanba', 'Среда', 'Wednesday')], [4, T('Payshanba', 'Четверг', 'Thursday')], [5, T('Juma', 'Пятница', 'Friday')], [6, T('Shanba', 'Суббота', 'Saturday')], [7, T('Yakshanba', 'Воскресенье', 'Sunday')]];
        const rng = r => `<span class="cs-rng"><input type="time" value="${esc(r[0])}" aria-label="From"><span>–</span><input type="time" value="${esc(r[1])}" aria-label="To"><button type="button" class="icon-btn" data-rx aria-label="Remove">${I('x')}</button></span>`;
        const p = openDrawer(`${dHead(L('Boʻsh vaqtlar', 'Свободное время', 'Available times'), esc(tname || ''))}
          <form id="avail-form">
            <p class="muted" style="margin:0 0 14px">${L('Har hafta takrorlanadi. Sinov darslari faqat shu vaqtlarga yoziladi; band darslaringiz avtomatik chiqarib tashlanadi.', 'Повторяется каждую неделю. Пробные уроки ставятся только в эти часы; ваши занятые уроки исключаются сами.', 'Repeats every week. Trial lessons are booked only into these times; lessons you already have are left out automatically.')}</p>
            <label>${L('Vaqt zonasi', 'Часовой пояс', 'Time zone')}<select name="tz">${Object.keys(TZNAME).map(k => `<option value="${k}"${A.tz === k ? ' selected' : ''}>${TZNAME[k]()}</option>`).join('')}</select></label>
            <div class="cs-days">${DAYN.map(([d, nm]) => `<div class="cs-day" data-day="${d}"><b>${nm}</b><div class="cs-rngs">${(A.week[d] || []).map(rng).join('')}</div><button type="button" class="link" data-radd>${I('plus')}${L('Vaqt qoʻshish', 'Добавить время', 'Add hours')}</button></div>`).join('')}</div>
            <label>${L('Dam olish kunlari (vergul bilan, YYYY-MM-DD)', 'Выходные дни (через запятую, ГГГГ-ММ-ДД)', 'Days off (comma-separated, YYYY-MM-DD)')}<input name="off" value="${esc((A.off || []).join(', '))}" placeholder="2026-12-31, 2027-01-01"></label>
            <p class="form-msg"></p>
            <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
          </form>`);
        const f = p.querySelector('form');
        f.addEventListener('click', e => {
          const a = e.target.closest('[data-radd]'); if (a) a.previousElementSibling.insertAdjacentHTML('beforeend', rng(['14:00', '18:00']));
          const x = e.target.closest('[data-rx]'); if (x) x.closest('.cs-rng').remove();
        });
        f.addEventListener('submit', async e => {
          e.preventDefault(); const btn = f.querySelector('[type=submit]'); btn.disabled = true;
          const week = {}; f.querySelectorAll('.cs-day').forEach(d => { week[d.dataset.day] = [...d.querySelectorAll('.cs-rng')].map(r => [...r.querySelectorAll('input')].map(i => i.value)).filter(r => r[0] && r[1] && r[0] < r[1]); });
          const off = f.off.value.split(/[,\s]+/).map(x => x.trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
          try { const r = await api('avail-save', { body: { teacher: tid, avail: { tz: f.tz.value, week, off } } }); closeDrawer(); toast(L('Saqlandi.', 'Сохранено.', 'Saved.')); if (onSaved) onSaved(r.avail); }
          catch (err) { const m = f.querySelector('.form-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; btn.disabled = false; }
        });
      };
      /* Book trial: a free time of the teacher; the student and the teacher get an email with the class link (no login) */
      const trialForm = async (ld, v) => {
        try { await getRoster(); } catch (e) { toast(errMsg(e)); return; }
        const det = ld.details || {}, lv = ['b1', 'b2', 'c1'].includes(det.level) ? det.level : '', pref = det.time && DET.time[1][det.time];
        const t0 = ld.trial && ld.trial.teacher ? ld.trial.teacher.id : '';
        const p = openDrawer(`${dHead(ld.trial ? L('Sinov vaqtini oʻzgartirish', 'Изменить время пробного', 'Change trial time') : L('Sinovga yozish', 'Записать на пробный', 'Book trial'), esc(ld.name || ''))}
          <form id="trial-form">
            <p class="muted" style="margin:0 0 14px">${L('Talaba va oʻqituvchiga vaqt va dars havolasi bilan email boradi. Talabaga login kerak emas: u emaildagi havoladan kiradi, oʻqituvchi darsni saytdan boshlaydi.', 'Студент и преподаватель получат email со временем и ссылкой на урок. Студенту не нужен вход: он заходит по ссылке из письма, преподаватель начинает урок на сайте.', 'The student and the teacher get an email with the time and the class link. The student needs no login: they join from the link in the email, and the teacher starts the class from the website.')}</p>
            <label>${L('Ism familiya', 'Имя и фамилия', 'Full name')}<input name="name" maxlength="100" required value="${esc(ld.name || '')}"></label>
            <div class="row2"><label>Email<input name="email" type="email" maxlength="120" required value="${esc(ld.email || '')}" placeholder="name@example.com"></label>
            <label>${L('Telefon', 'Телефон', 'Phone')}<input name="phone" maxlength="40" value="${esc(ld.phone || '')}"></label></div>
            <div class="row2"><label>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}<select name="teacher" required><option value="">${T('— Tanlang', '— Выберите', '— Choose')}</option>${staffList.map(t => `<option value="${esc(t.id)}"${t0 === t.id ? ' selected' : ''}>${esc(t.name || t.email)}</option>`).join('')}</select></label>
            <label>${L('Davomiyligi', 'Длительность', 'Length')}<select name="minutes">${[30, 45, 60].map(m => `<option value="${m}"${m === ((ld.trial && ld.trial.minutes) || 45) ? ' selected' : ''}>${m} ${T('daq', 'мин', 'min')}</option>`).join('')}</select></label></div>
            <div class="row2"><label>${L('Talaba qaysi shaharda', 'Город студента', 'Student’s city')}<select name="tz">${TRIAL_TZ.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
            <label>${L('Level', 'Уровень', 'Level')}<select name="level"><option value="">—</option>${['b1', 'b2', 'c1'].map(l => `<option value="${l}"${lv === l ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select></label></div>
            <div data-slots class="tr-slots"><p class="muted">${L('Avval oʻqituvchini tanlang: uning boʻsh vaqtlari chiqadi.', 'Сначала выберите преподавателя: появится его свободное время.', 'Choose a teacher first: their free times appear here.')}</p></div>
            ${pref ? `<p class="muted enrol-next">${L('Formada tanlagan vaqti', 'Удобное время из формы', 'Time they chose on the form')}: <b>${esc(pref)}</b></p>` : ''}
            <p class="muted enrol-next" data-their></p>
            <label>${L('Oʻqituvchining dars havolasi', 'Ссылка преподавателя на урок', 'Teacher’s class link')}<input name="link" type="url" inputmode="url" maxlength="500" required placeholder="https://meet.google.com/…"></label>
            <p class="muted enrol-next" data-nolink hidden>${L('Bu oʻqituvchida hali havola yoʻq: qoʻying, u keyingi darslar uchun ham saqlanadi.', 'У этого преподавателя ещё нет ссылки: добавьте её, она сохранится и для следующих уроков.', 'This teacher has no class link yet: add it here and it is kept for their other lessons too.')}</p>
            <p class="form-msg"></p>
            <button class="btn btn-p" type="submit">${I('video')}${ld.trial ? L('Vaqtni saqlash', 'Сохранить время', 'Save the new time') : L('Sinovga yozish', 'Записать на пробный', 'Book trial')}</button>
          </form>`);
        const f = p.querySelector('form'), nl = f.querySelector('[data-nolink]'), box = f.querySelector('[data-slots]'), their = f.querySelector('[data-their]');
        let SL = null;
        const theirTimes = () => { const tz = f.tz.value, cn = TRIAL_TZ.find(x => x[0] === tz)[1]; f.querySelectorAll('[data-their-t]').forEach(el => { el.textContent = tz === (SL && SL.tz) ? '' : `${new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(el.dataset.theirT))} ${cn.split(' ').map(w => w[0]).join('')}`; }); };
        const showTheir = () => { const c = f.querySelector('input[name=start]:checked'); their.innerHTML = c ? `${T('Talaba vaqti', 'Время студента', 'Their time')}: ${dayFmt(inTz(c.value, f.tz.value))}, ${timeFmt(inTz(c.value, f.tz.value))} (${TRIAL_TZ.find(x => x[0] === f.tz.value)[1]})` : ''; };
        const loadSlots = async () => {
          const tid = f.teacher.value; their.textContent = '';
          if (!tid) { box.innerHTML = `<p class="muted">${L('Avval oʻqituvchini tanlang: uning boʻsh vaqtlari chiqadi.', 'Сначала выберите преподавателя: появится его свободное время.', 'Choose a teacher first: their free times appear here.')}</p>`; return; }
          box.innerHTML = `<p class="muted">${L('Yuklanmoqda…', 'Загрузка…', 'Loading…')}</p>`;
          try { SL = await api('trial-slots', { params: { teacher: tid, minutes: f.minutes.value, except: ld.id } }); } catch (e) { box.innerHTML = errMsg(e); return; }
          if (!f.link.value || f.link.dataset.auto === '1') { f.link.value = SL.room || roomsMap[tid] || ''; f.link.dataset.auto = '1'; }
          nl.hidden = !!f.link.value;
          const tn = (staffList.find(x => x.id === tid) || {}).name || '';
          if (!SL.has || !SL.free.length) {
            box.innerHTML = `<p class="callout">${I('alert')}<span>${!SL.has ? L(`${esc(tn)} hali boʻsh vaqtlarini kiritmagan.`, `${esc(tn)} ещё не указал(а) свободное время.`, `${esc(tn)} hasn’t set available times yet.`) : L('Keyingi 3 haftada boʻsh vaqt yoʻq.', 'Нет свободного времени на 3 недели.', 'No free time in the next 3 weeks.')}</span></p><button type="button" class="btn btn-s btn-sm" data-av-edit>${I('edit')}${L('Boʻsh vaqtlarini kiritish', 'Указать свободное время', 'Set their available times')}</button>`;
          } else {
            const byDay = {}; SL.free.forEach(iso => { const d = inTz(iso, SL.tz), k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; (byDay[k] = byDay[k] || { d, list: [] }).list.push(iso); });
            box.innerHTML = `<p class="club-h">${L('Oʻqituvchining boʻsh vaqti', 'Свободное время преподавателя', 'Teacher’s free times')} (${TZNAME[SL.tz] ? TZNAME[SL.tz]() : esc(SL.tz)})</p><div class="cs-free">${Object.values(byDay).map(g => `<div class="cs-fday"><b>${dayFmt(g.d)}</b><div class="pills">${g.list.map(iso => `<label class="pill"><input type="radio" name="start" value="${iso}" required><span>${timeFmt(inTz(iso, SL.tz))}<small data-their-t="${iso}"></small></span></label>`).join('')}</div></div>`).join('')}</div>
              <button type="button" class="link" data-av-edit>${I('edit')}${L('Boʻsh vaqtlarini oʻzgartirish', 'Изменить свободное время', 'Change their available times')}</button>`;
          }
          theirTimes();
          const ed = box.querySelector('[data-av-edit]');
          if (ed) ed.addEventListener('click', async () => {
            let A; try { A = (await api('avail', { params: { teacher: tid } })).avail; } catch (e) { toast(errMsg(e)); return; }
            availEditor(tid, tn, A, () => trialForm(ld, v));
          });
        };
        f.teacher.addEventListener('change', () => { f.link.dataset.auto = '1'; loadSlots(); });
        f.minutes.addEventListener('change', loadSlots);
        f.tz.addEventListener('change', () => { theirTimes(); showTheir(); });
        box.addEventListener('change', showTheir);
        f.link.addEventListener('input', () => { f.link.dataset.auto = ''; nl.hidden = !!f.link.value.trim(); });
        if (f.teacher.value) loadSlots();
        f.addEventListener('submit', async e => {
          e.preventDefault(); const btn = f.querySelector('[type=submit]'), t = staffList.find(x => x.id === f.teacher.value);
          if (!t) return leadErr(p, { code: 'teacher' });
          const start = (f.querySelector('input[name=start]:checked') || {}).value;
          if (!start) return leadErr(p, { code: 'start' });
          const link = f.link.value.trim();
          if (!/^https:\/\/\S+$/i.test(link)) return leadErr(p, { code: 'link' });
          btn.disabled = true;
          try {
            if (link !== (roomsMap[t.id] || '')) { await api('room-save', { body: { teacher: t.id, link } }); roomsMap[t.id] = link; }
            const r = await api('trial-book', { body: { trial: { lead: ld.id, name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), level: f.level.value,
              teacher: { id: t.id, name: t.name || t.email, email: t.email || '' }, start, tz: f.tz.value, minutes: +f.minutes.value } } });
            const m = r.mail || {}, when = `${dayFmt(inTz(start, SL.tz))}, ${timeFmt(inTz(start, SL.tz))}`;
            roster = null; crmCache = {}; board = null; rendered.students = false; rendered.schedule = false;
            leadsCache = leadsCache.map(x => x.id === ld.id ? (r.lead || x) : x); leadCount();
            closeDrawer();
            toast(m.student === 'sent' && m.teacher === 'sent' ? L(`Sinov: ${when}. Talaba va oʻqituvchiga email yuborildi.`, `Пробный: ${when}. Письма отправлены студенту и преподавателю.`, `Trial booked for ${when}. Emails sent to the student and the teacher.`)
              : m.student === 'off' ? L(`Sinov: ${when}. Email sozlanmagan: havolani Telegram/WhatsApp’da yuboring.`, `Пробный: ${when}. Почта не настроена: отправьте ссылку в Telegram/WhatsApp.`, `Trial booked for ${when}. Email isn’t set up yet: send the link in Telegram/WhatsApp.`)
              : L(`Sinov: ${when}, lekin email ketmadi (${m.student === 'sent' ? 'oʻqituvchiga' : 'talabaga'}): havolani oʻzingiz yuboring.`, `Пробный: ${when}, но письмо не ушло (${m.student === 'sent' ? 'преподавателю' : 'студенту'}): отправьте ссылку сами.`, `Trial booked for ${when}, but an email didn’t go out (${m.student === 'sent' ? 'to the teacher' : 'to the student'}): send the link yourself.`));
            RENDER.leads(v);
          } catch (err) { leadErr(p, err); btn.disabled = false; if (err.code === 'slot_taken') loadSlots(); }
        });
      };
      const PKG_OF = { 'academy-general': 'general', 'academy-medical': 'medical', 'academy-intense': 'intense', 'academy-3m': 'program-3m', 'academy-club': 'club', 'academy-sat': 'sat' };
      const enrolForm = async (ld, v) => {
        let C; try { await getRoster(); C = await getCrm(new Date().toISOString().slice(0, 7)); } catch (e) { toast(errMsg(e)); return; }
        const pkgs = C.packages, pick = PKG_OF[ld.interest] || '', lv = ['b1', 'b2', 'c1'].includes((ld.details || {}).level) ? ld.details.level : '';
        const mNow = new Date(), months = [0, 1].map(i => { const d = new Date(mNow.getFullYear(), mNow.getMonth() + i, 1); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, d.toLocaleDateString(LOC[document.documentElement.lang] || 'en-GB', { month: 'long', year: 'numeric' })]; });
        const price = id => { const P = pkgs.find(x => x.id === id); return P ? P.price : ''; };
        const p = openDrawer(`${dHead(L('Talaba qilish', 'Зачислить', 'Enrol'), `${esc(ld.name || '')} · ${ld.format === 'group' ? T('guruhda', 'в группе', 'in a group') : T('yakka', 'индивидуально', 'one-on-one')}`)}
          <form id="enrol-form">
            <label>${L('Ism familiya', 'Имя и фамилия', 'Full name')}<input name="name" maxlength="100" required value="${esc(ld.name || '')}"></label>
            <div class="row2"><label>Email<input name="email" type="email" maxlength="120" required value="${esc(ld.email || '')}" placeholder="name@example.com"></label>
            <label>${L('Telefon', 'Телефон', 'Phone')}<input name="phone" maxlength="40" value="${esc(ld.phone || '')}"></label></div>
            <div class="row2"><label>${L('Daraja', 'Уровень', 'Level')}<select name="level"><option value="">—</option>${['b1', 'b2', 'c1'].map(l => `<option value="${l}"${lv === l ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select></label>
            <label>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}<select name="teacher"><option value="">—</option>${staffList.map(t => `<option value="${esc(t.id)}"${ld.trial && ld.trial.teacher && ld.trial.teacher.id === t.id ? ' selected' : ''}>${esc(t.name || t.email)}</option>`).join('')}</select></label></div>
            <p class="club-h">${L('Birinchi toʻlov', 'Первая оплата', 'First payment')}</p>
            <div class="row2"><label>${L('Paket', 'Пакет', 'Package')}<select name="pkg"><option value="">${T('— Keyinroq', '— Позже', '— Later')}</option>${pkgs.filter(x => !x.addon).map(x => `<option value="${esc(x.id)}"${pick === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
            <label>${L('Oy', 'Месяц', 'Month')}<select name="month">${months.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label></div>
            <div class="row2"><label>${L('Summa, $', 'Сумма, $', 'Amount, $')}<input name="amount" type="number" min="0" step="0.01" value="${esc(String(price(pick)))}"></label>
            <label>${L('Holat', 'Статус', 'Status')}<select name="status">${[['paid', T('Toʻlangan', 'Оплачено', 'Paid')], ['partial', T('Qisman', 'Частично', 'Partly paid')]].map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label></div>
            <label class="check enrol-inv"><input type="checkbox" name="invite" checked><span>${L('Kirish taklifini hozir yuborish:', 'Отправить приглашение для входа сейчас:', 'Send the login invite now to')} <b data-inv-to>${esc(ld.email || '')}</b></span></label>
            <p class="muted enrol-next">${ld.format === 'group' ? L('Keyin: CRM → Guruhlar boʻlimida guruhga qoʻshing.', 'Дальше: добавьте в группу в CRM → Группы.', 'Next: add them to a group in CRM → Groups.') : L('Keyin: oʻqituvchi talaba sahifasida haftalik vaqtlarni bir marta belgilaydi, darslar oʻzi davom etadi.', 'Дальше: преподаватель один раз задаёт недельное время на странице студента, занятия добавляются сами.', 'Next: the teacher sets the weekly times once on the student’s page; lessons then keep coming by themselves.')}</p>
            <p class="form-msg"></p>
            <button class="btn btn-p" type="submit">${I('user-plus')}${L('Talaba qilish', 'Зачислить', 'Enrol')}</button>
          </form>`);
        const f = p.querySelector('form');
        f.pkg.addEventListener('change', () => { f.amount.value = price(f.pkg.value); });
        f.email.addEventListener('input', () => { f.querySelector('[data-inv-to]').textContent = f.email.value.trim(); });
        f.addEventListener('submit', async e => {
          e.preventDefault(); const btn = f.querySelector('[type=submit]'); btn.disabled = true;
          const t = staffList.find(x => x.id === f.teacher.value);
          try {
            const r = await api('enrol', { body: { enrol: { lead: ld.id, name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), level: f.level.value,
              teacher: t ? { id: t.id, name: t.name || t.email } : null, pkg: f.pkg.value, month: f.month.value, amount: f.amount.value, status: f.status.value, invite: f.invite.checked } } });
            const iv = r.invite || {};
            roster = null; crmCache = {}; board = null; rendered.students = false;
            leadsCache = leadsCache.map(x => x.id === ld.id ? (r.lead || { ...x, stage: 'scheduled', student: r.person.id, enrolled: true }) : x); leadCount();
            closeDrawer();
            toast(iv.sent ? L(`Talaba qoʻshildi. Taklif ${esc(r.person.email)} ga yuborildi.`, `Студент добавлен. Приглашение отправлено на ${esc(r.person.email)}.`, `Enrolled. Login invite sent to ${esc(r.person.email)}.`)
              : iv.exists ? L('Talaba qoʻshildi. Uning kirishi bor edi: talaba kirishi qoʻshildi.', 'Студент добавлен. Вход у него уже был: доступ студента добавлен.', 'Enrolled. They already had a login: student access added.')
              : iv.why === 'off' ? L('Talaba qoʻshildi. Taklif yuborilmadi.', 'Студент добавлен. Приглашение не отправлено.', 'Enrolled. No invite sent.')
              : L('Talaba qoʻshildi, lekin taklif yuborilmadi: Netlify’da taklif qiling.', 'Студент добавлен, но приглашение не ушло: пригласите в Netlify.', 'Enrolled, but the invite could not be sent: invite them in Netlify.'));
            RENDER.leads(v);
          } catch (err) { leadErr(p, err); btn.disabled = false; }
        });
      };
      const leadAdd = v => {
        const p = openDrawer(`${dHead(L('Yangi ariza', 'Новая заявка', 'New lead'), L('Qoʻngʻiroq, Instagram, tavsiya…', 'Звонок, Instagram, рекомендация…', 'A call, Instagram, a referral…'))}
          <form id="lead-new">
            <div class="row2"><label>${L('Ism', 'Имя', 'First name')}<input name="first" maxlength="60" required></label>
            <label>${L('Familiya (ixtiyoriy)', 'Фамилия (необязательно)', 'Last name (optional)')}<input name="last" maxlength="60"></label></div>
            <div class="row2"><label>Email<input name="email" type="email" maxlength="120"></label>
            <label>${L('Telefon yoki Telegram', 'Телефон или Telegram', 'Phone or Telegram')}<input name="phone" maxlength="60" placeholder="+998 … / @username"></label></div>
            <label>${L('Qayerdan', 'Откуда', 'Source')}<select name="source">${['instagram', 'telegram', 'phone', 'referral', 'website', 'other'].map(k => `<option value="${k}">${({ website: T('Sayt', 'Сайт', 'Website'), instagram: 'Instagram', telegram: 'Telegram', phone: T('Qoʻngʻiroq', 'Звонок', 'Phone call'), referral: T('Tavsiya', 'Рекомендация', 'Referral'), other: T('Boshqa', 'Другое', 'Other') })[k]}</option>`).join('')}</select></label>
            <label>${L('Yoʻnalish', 'Направление', 'Interest')}<select name="interest">${Object.entries(GROUPS).concat(Object.entries(SUB).filter(([k]) => k.startsWith('academy-')).map(([k]) => [k, interestTxt(k)])).map(([k, t]) => `<option value="${k}"${k === ({ club: 'academy-club', academy: 'academy', group: 'academy-general', consult: 'abroad', other: 'other' }[leadTrack]) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
            <label>${L('Qanday oʻqiydi', 'Формат', 'How they want to study')}<select name="format"><option value="">—</option><option value="one">${T('Yakka (1:1)', 'Индивидуально (1:1)', 'One-on-one')}</option><option value="group"${leadTrack === 'group' ? ' selected' : ''}>${T('Guruhda', 'В группе', 'In a group')}</option></select></label>
            <label>${L('Izoh', 'Заметка', 'Note')}<textarea name="note" rows="3" maxlength="1000"></textarea></label>
            <p class="form-msg"></p><button class="btn btn-p" type="submit">${I('check')}${L('Qoʻshish', 'Добавить', 'Add')}</button>
          </form>`);
        p.querySelector('form').addEventListener('submit', async e => {
          e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true;
          try { const r = await api('lead-save', { body: { lead: { name: `${f.first.value.trim()} ${f.last.value.trim()}`.trim(), email: f.email.value.trim(), phone: f.phone.value, source: f.source.value, interest: f.interest.value, format: f.format ? f.format.value : '', note: f.note.value } } }); leadsCache = [r.lead].concat(leadsCache || []); closeDrawer(); leadStage = 'applied'; leadCount(); RENDER.leads(v); }
          catch (err) { leadErr(p, err); btn.disabled = false; }
        });
      };

      RENDER.crm = async v => {
        v.innerHTML = loading;
        let C; try { await getRoster(); C = await getCrm(crmMonth); } catch (e) { v.innerHTML = failed(e); return; }
        const PT = payTags(), pk = id => (C.packages.find(p => p.id === id) || {}).name || '';
        const people = roster.map(st => ({ st, row: C.rows[st.id] || { teacher: null, month: null, toMark: 0 } }));
        const active = people.filter(x => x.row.month && x.row.month.pkg);
        const taught = C.teachers.reduce((a, t) => a + t.lessons, 0), missed = C.teachers.reduce((a, t) => a + t.late, 0), toMark = people.reduce((a, x) => a + (x.row.toMark || 0), 0);
        const low = x => { const m = x.row.month; return m && m.pkg && ((!m.parts.teach.unl && m.parts.teach.left <= 2) || Object.values(m.parts).some(p => p.over)); };
        const left = (m, k) => m && m.parts[k].unl ? `<span>∞</span><small> ${L('cheksiz', 'без лимита', 'no limit')}</small>` : m ? `<span class="${m.parts[k].over ? 'neg' : m.parts[k].left <= (k === 'mentor' ? 0 : 2) && m.pkg ? 'lowv' : ''}">${m.parts[k].over ? '−' + num(m.parts[k].over) : num(m.parts[k].left)}</span><small> / ${num(m.parts[k].own + m.parts[k].carry)}</small>` : '<span class="muted">—</span>';
        const tabs = [['students', L('Talabalar', 'Студенты', 'Students')]].concat(isAdmin || isLimited ? [['teachers', isLimited ? L('Mening soatlarim', 'Мои часы', 'My hours') : L('Oʻqituvchilar', 'Преподаватели', 'Teachers')]] : []).concat(isMoney ? [['money', L('Toʻlovlar', 'Оплаты', 'Payments')], ['consults', L('Konsultatsiyalar', 'Консультации', 'Consultations')]] : []).concat([['packages', L('Paketlar', 'Пакеты', 'Packages')]]);
        if (!tabs.some(t => t[0] === crmTab)) crmTab = 'students';
        let body = '';
        if (crmTab === 'students') {
          const today = todayKey(), soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
          const pkOf = id => C.packages.find(p => p.id === id) || null;
          const dt = d => dayFmt(new Date(d + 'T12:00:00'));
          const perMonth = x => { const pay = x.row.pay; if (!pay || !+pay.amount) return '<span class="muted">—</span>'; const P = pkOf(pay.pkg), n = P ? P.months || 1 : 1; return `${money(+pay.amount / n)}${n > 1 ? `<br><small class="muted">${L(`${money(pay.amount)} / ${n} oy`, `${money(pay.amount)} за ${n} мес.`, `${money(pay.amount)} for ${n} months`)}</small>` : ''}`; };
          const hoursOf = m => { const P = m && m.pkg ? pkOf(m.pkg) : null; if (!P) return '<span class="muted">—</span>'; const t = P.parts.teach, sp = P.parts.speak; return `${t === -1 ? '∞' : num(t) + ' ' + UNIT('teach')}${sp ? `<br><small class="muted">+ ${sp === -1 ? '∞' : num(sp)} ${KIND.speak}</small>` : ''}`; };
          const recv = x => { const pay = x.row.pay; return !pay ? '<span class="muted">—</span>' : pay.paid ? `${dt(pay.paid)}${pay.status !== 'paid' ? `<br>${PT[pay.status]}` : ''}` : PT[pay.status]; };
          const nextP = x => { const d = x.row.pay && x.row.pay.next; return d ? `<span class="${d < today ? 'tag bad' : d <= soon ? 'tag warn' : ''}">${dt(d)}</span>` : '<span class="muted">—</span>'; };
          const rows = people.slice().sort((a, b) => ((a.row.teacher || {}).name || '~').localeCompare((b.row.teacher || {}).name || '~') || (a.st.name || '').localeCompare(b.st.name || ''));
          body = `<div class="card" style="padding:8px 12px"><div class="tbl-wrap"><table class="tbl crm tbl-cards"><thead><tr><th>${L('Talaba', 'Студент', 'Student')}</th><th>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}</th><th>${L('Paket', 'Пакет', 'Package')}</th>${isMoney ? `<th>${L('Oyiga', 'В месяц', 'Per month')}</th>` : ''}<th>${L('Oyiga soat', 'Часов в месяц', 'Hours a month')}</th><th>${L('Qoldi', 'Осталось', 'Left')}<small> ${UNIT('teach')}</small></th>${isMoney ? `<th>${L('Toʻlov olindi', 'Оплата получена', 'Payment received')}</th><th>${L('Keyingi toʻlov', 'Следующая оплата', 'Next payment')}</th>` : ''}<th></th></tr></thead><tbody>
            ${rows.map(x => { const m = x.row.month; return `<tr class="click" data-crm-open="${esc(x.st.id)}" tabindex="0"><td><b>${esc(x.st.name || x.st.email)}</b>${x.st.level ? ` <span class="tag rose">${x.st.level.toUpperCase()}</span>` : ''}${x.row.toMark ? `<br><span class="tag warn">${x.row.toMark} ${L('belgilanmagan', 'не отмечено', 'to mark')}</span>` : ''}</td>
              <td>${x.row.teacher ? esc(tnm(x.row.teacher)) : '<span class="muted">—</span>'}</td><td>${m && m.pkg ? esc(pk(m.pkg) || m.name) : `<span class="tag grey">${L('Paketsiz', 'Без пакета', 'No package')}</span>`}</td>
              ${isMoney ? `<td>${perMonth(x)}</td>` : ''}<td>${hoursOf(m)}</td><td>${left(m, 'teach')}</td>${isMoney ? `<td>${recv(x)}</td><td>${nextP(x)}</td>` : ''}<td class="go"></td></tr>`; }).join('') || `<tr><td colspan="9" class="muted">${L('Talabalar yoʻq.', 'Студентов нет.', 'No students.')}</td></tr>`}
            </tbody></table></div></div>
            <p class="note">${isMoney ? L('Paket, summa va sanalarni talaba sahifasidagi «Toʻlovlar»da kiriting: «Toʻlov olingan sana» kiritilsa, keyingi toʻlov sanasi oʻzi chiqadi. Qizil: toʻlov muddati oʻtgan. Toʻq sariq: 3 kun ichida.', 'Пакет, сумму и даты вносите в «Оплатах» на странице студента: после даты получения оплаты дата следующей подставится сама. Красный: оплата просрочена. Оранжевый: в течение 3 дней.', 'Enter the package, amount and dates under Payments on the student’s page: once the received date is in, the next payment date fills itself. Red: payment overdue. Amber: due within 3 days.') : L('Qizil: paketdan ortiq ishlatilgan. Toʻq sariq: 2 soat yoki kamroq qoldi. Bosib talaba sahifasini oching.', 'Красный: использовано сверх пакета. Оранжевый: осталось 2 ч или меньше. Нажмите, чтобы открыть студента.', 'Red: used beyond the package. Amber: 2 hours or less left. Click a row to open the student.')}</p>`;
        }
        if (crmTab === 'teachers') {
          /* every teacher with students or lessons: their students, and the hours they taught this month */
          const TT = {};
          people.forEach(x => { const t = x.row.teacher; if (!t || !t.id) return; (TT[t.id] = TT[t.id] || { id: t.id, name: t.name, kids: [], lessons: 0, hours: 0, late: 0 }).kids.push(x.st.name || x.st.email); });
          C.teachers.forEach(t => { const r = TT[t.id] = TT[t.id] || { id: t.id, name: t.name, kids: [], lessons: 0, hours: 0, late: 0 }; r.lessons = t.lessons; r.hours = t.teach + t.speak; r.late = t.late; if (!r.name) r.name = t.name; });
          const TL = Object.values(TT).sort((a, b) => b.hours - a.hours || (a.name || '').localeCompare(b.name || ''));
          const sum = k => TL.reduce((n, t) => n + (k === 'kids' ? t.kids.length : t[k]), 0);
          body = TL.length ? `<div class="card" style="padding:8px 12px"><div class="tbl-wrap"><table class="tbl tbl-cards"><thead><tr><th>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}</th><th>${L('Talabalari', 'Студенты', 'Students')}</th><th>${L('Oʻtilgan darslar', 'Проведено занятий', 'Lessons taught')}</th><th>${L('Oʻtilgan soat', 'Проведено часов', 'Hours taught')}</th><th>${L('Qoldirilgan', 'Пропущено', 'Missed')}</th></tr></thead><tbody>
            ${TL.map(t => `<tr><td><b>${esc(t.name || '—')}</b><br><small class="muted">${t.kids.length} ${L('talaba', 'студ.', t.kids.length === 1 ? 'student' : 'students')}</small></td><td class="tt-kids">${t.kids.length ? t.kids.sort().map(esc).join(', ') : '<span class="muted">—</span>'}</td><td>${t.lessons}</td><td><b>${num(t.hours)}</b></td><td>${t.late ? `<span class="tag warn">${t.late}</span>` : '0'}</td></tr>`).join('')}
            ${TL.length > 1 ? `<tr class="tbl-total"><td><b>${L('Jami', 'Итого', 'Total')}</b></td><td><b>${sum('kids')}</b></td><td><b>${sum('lessons')}</b></td><td><b>${num(sum('hours'))}</b></td><td><b>${sum('late')}</b></td></tr>` : ''}</tbody></table></div></div>
            <p class="note">${L('Soatlar tanlangan oyda faqat oʻtilgan darslardan hisoblanadi. <b>Qoldirilgan</b>: talaba kech bekor qilgan yoki ogohlantirmasdan kelmagan darslar (soatga qoʻshilmaydi). Oyni yuqoridan tanlang.', 'Часы считаются только по проведённым занятиям выбранного месяца. <b>Пропущено</b>: занятия, которые студент отменил поздно или пропустил без предупреждения (в часы не входят). Месяц выбирается сверху.', 'Hours count taught lessons only, in the month chosen above. <b>Missed</b>: lessons the student cancelled late or skipped without notice (not counted in hours).')}</p>`
            : `<div class="card muted">${L('Hali oʻqituvchiga biriktirilgan talaba yoʻq.', 'Пока нет студентов, закреплённых за преподавателями.', 'No students assigned to teachers yet.')}</div>`;
        }
        if (crmTab === 'money') {
          const T0 = C.totals || {};
          const rows = people.filter(x => x.row.pay);
          body = `<div class="grid g3"><div class="card kpi"><p class="k">${I('check')}${L('Toʻlangan', 'Оплачено', 'Paid')}</p><b>${money(T0.paid || 0)}</b></div>
            <div class="card kpi"><p class="k">${I('clock')}${L('Kutilmoqda va qisman', 'Ожидается и частично', 'Due and partly paid')}</p><b>${money((T0.due || 0) + (T0.partial || 0))}</b></div>
            <div class="card kpi"><p class="k">${I('alert')}${L('Muddati oʻtgan', 'Просрочено', 'Overdue')}</p><b>${money(T0.overdue || 0)}</b></div></div>
            <div class="card" style="margin-top:18px;padding:8px 12px"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${L('Talaba', 'Студент', 'Student')}</th><th>${L('Paket', 'Пакет', 'Package')}</th><th>${L('Summa', 'Сумма', 'Amount')}</th><th>${L('Holat', 'Статус', 'Status')}</th></tr></thead><tbody>
            ${rows.map(x => `<tr class="click" data-crm-open="${esc(x.st.id)}"><td><b>${esc(x.st.name || x.st.email)}</b></td><td>${esc(pk(x.row.pay.pkg)) || '—'}</td><td>${x.row.pay.prepaid ? `<span class="muted">${L(`${monthFmt(x.row.pay.from)} toʻlovida`, `в оплате за ${monthFmt(x.row.pay.from)}`, `in the ${monthFmt(x.row.pay.from)} payment`)}</span>` : money(x.row.pay.amount || 0)}</td><td>${PT[x.row.pay.status]}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">${L('Bu oy uchun toʻlov kiritilmagan.', 'За этот месяц оплат нет.', 'No payments recorded for this month.')}</td></tr>`}
            </tbody></table></div></div>
            ${people.filter(x => !x.row.pay).length ? `<p class="note">${L('Bu oy toʻlovi kiritilmaganlar', 'Без оплаты в этом месяце', 'No payment this month')}: ${people.filter(x => !x.row.pay).map(x => esc(x.st.name || x.st.email)).join(', ')}</p>` : ''}`;
        }
        let CS = null;
        if (crmTab === 'consults') {
          try { CS = await api('consults'); } catch (e) { CS = { err: e, settings: null, free: [], upcoming: [], past: [] }; }
          const S = CS.settings, tzn = S ? TZNAME[S.tz]() : '';
          const DAYN = [L('Dushanba', 'Понедельник', 'Monday'), L('Seshanba', 'Вторник', 'Tuesday'), L('Chorshanba', 'Среда', 'Wednesday'), L('Payshanba', 'Четверг', 'Thursday'), L('Juma', 'Пятница', 'Friday'), L('Shanba', 'Суббота', 'Saturday'), L('Yakshanba', 'Воскресенье', 'Sunday')];
          const has = S && Object.values(S.week).some(r => r.length);
          const KIND = { abroad: L('Chet elda oʻqish/ish', 'Учёба/работа за рубежом', 'Study / work abroad'), diploma: L('Diplom baholash', 'Оценка диплома', 'Diploma evaluation'), academy: 'Shifo Academy' };
          const VIA = { whatsapp: 'WhatsApp', telegram: 'Telegram', phone: L('Telefon', 'Телефон', 'Phone call'), link: L('Video havola', 'Видеоссылка', 'Video link') };
          const row = (x, done) => `<tr><td><b>${dayFmt(inTz(x.start, S.tz))}, ${timeFmt(inTz(x.start, S.tz))}</b><br><span class="muted">${x.minutes} ${T('daq', 'мин', 'min')}</span></td><td><b>${esc(x.name || '—')}</b><br><span class="muted">${esc(x.phone || x.email || '')}</span></td><td>${KIND[x.kind] || ''}</td><td>${VIA[x.via] || ''}</td>
            <td>${done ? `<span class="tag ${x.status === 'done' ? '' : 'grey'}">${x.status === 'done' ? L('Oʻtkazildi', 'Проведена', 'Done') : x.status === 'moved' ? L('Koʻchirildi', 'Перенесена', 'Moved') : L('Bekor qilindi', 'Отменена', 'Cancelled')}</span>` : `<span class="btn-row" style="margin:0;flex-wrap:nowrap"><button type="button" class="btn btn-p btn-xs" data-cs="${esc(x.id)}|done">${I('check')}${L('Oʻtkazildi', 'Проведена', 'Done')}</button><button type="button" class="btn btn-s btn-xs" data-cs="${esc(x.id)}|cancelled">${L('Bekor qilish', 'Отменить', 'Cancel')}</button></span>`}</td></tr>`;
          body = CS.err ? `<div class="card">${errMsg(CS.err)}</div>` : `
            <div class="card cs-hours"><div class="card-h"><h3>${I('calendar')}${L('Mavjuda opaning vaqtlari', 'Часы Мавжуды опы', 'Mavjuda opa’s hours')} <span class="muted">(${tzn})</span></h3><button type="button" class="btn btn-s btn-sm" data-cs-edit>${I('edit')}${L('Oʻzgartirish', 'Изменить', 'Edit hours')}</button></div>
              ${has ? `<ul class="cs-week">${DAYN.map((n, i) => S.week[i + 1].length ? `<li><span>${n}</span><b>${S.week[i + 1].map(r => r.join('–')).join(', ')}</b></li>` : '').join('')}</ul>
              <p class="muted" style="margin:10px 0 0">${L('Bitta konsultatsiya', 'Одна консультация', 'One consultation')}: ${S.minutes} ${T('daq', 'мин', 'min')} · ${L('Keyingi 3 haftada boʻsh vaqtlar', 'Свободных окон на 3 недели', 'Free times in the next 3 weeks')}: <b>${CS.free.length}</b>${S.off.length ? ` · ${L('Dam olish kunlari', 'Выходные', 'Days off')}: ${S.off.length}` : ''}</p>`
              : `<p class="muted">${L('Hali vaqt kiritilmagan. “Oʻzgartirish”ni bosib, haftalik vaqtlarni bir marta kiriting: keyin navbatdagilar shu vaqtlarga yoziladi.', 'Часы ещё не заданы. Нажмите «Изменить» и один раз укажите недельные часы: в них будут записываться люди из очереди.', 'No hours yet. Click “Edit hours” and enter the weekly hours once: people on the waitlist are then booked into them.')}</p>`}</div>
            <div class="card"><div class="card-h"><h3>${I('video')}${L('Yozilganlar', 'Записанные', 'Booked consultations')} <span class="muted">(${CS.upcoming.length})</span></h3></div>
              ${CS.upcoming.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${L('Vaqt', 'Время', 'When')} (${tzn})</th><th>${L('Kim', 'Кто', 'Who')}</th><th>${L('Mavzu', 'Тема', 'Topic')}</th><th>${L('Qayerda', 'Где', 'Where')}</th><th></th></tr></thead><tbody>${CS.upcoming.map(x => row(x, false)).join('')}</tbody></table></div>`
              : `<p class="muted">${L('Hozircha yoʻq. Navbatdagi odam toʻlagach, Voronkada uning kartasidan “Konsultatsiyaga yozish”ni bosing.', 'Пока нет. Когда человек из очереди оплатит, нажмите «Записать на консультацию» на его карточке в Воронке.', 'None yet. Once someone on the waitlist has paid, click “Book consultation” on their card in the Funnel.')}</p>`}</div>
            ${CS.past.length ? `<div class="card"><div class="card-h"><h3>${L('Oʻtganlar', 'Прошедшие', 'Earlier')}</h3></div><div class="tbl-wrap"><table class="tbl"><tbody>${CS.past.map(x => row(x, true)).join('')}</tbody></table></div></div>` : ''}`;
        }
        let GR = null;
        if (crmTab === 'groups') {
          try { GR = await api('groups'); } catch (e) { GR = { groups: [], wants: [], err: e }; }
          const pkName = id => (C.packages.find(p => p.id === id) || {}).name || '';
          const nameOf = id => { const r = roster.find(x => x.id === id); return r ? (r.name || r.email) : '?'; };
          const DN = [T('Du', 'Пн', 'Mon'), T('Se', 'Вт', 'Tue'), T('Ch', 'Ср', 'Wed'), T('Pa', 'Чт', 'Thu'), T('Ju', 'Пт', 'Fri'), T('Sh', 'Сб', 'Sat'), T('Ya', 'Вс', 'Sun')];
          const TZN = { 'Asia/Tashkent': T('Toshkent', 'Ташкент', 'Tashkent'), 'America/New_York': 'New York', 'America/Chicago': 'Chicago', 'America/Los_Angeles': 'Los Angeles' };
          const when = g => g.slots.map(x => `${DN[x.day - 1]} ${x.time}`).join(', ') + ` · ${TZN[g.tz] || g.tz}`;
          const gcard = g => `<div class="card grp-card"><div class="card-h"><h3>${I('users')}${esc(g.name)}</h3><button type="button" class="btn btn-s btn-sm" data-grp-edit="${esc(g.id)}">${I('edit')}${L('Oʻzgartirish', 'Изменить', 'Edit')}</button></div>
              <p class="grp-tags">${g.plan && pkName(g.plan) ? `<span class="tag">${esc(pkName(g.plan))}</span>` : ''}${g.level ? `<span class="tag rose">${g.level.toUpperCase()}</span>` : ''}<span class="tag grey">${g.members.length} ${L('talaba', 'студ.', 'students')}</span></p>
              <p class="row-ro"><span>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}</span><b>${g.teacher ? esc(g.teacher.name) : '—'}</b></p>
              <p class="row-ro"><span>${L('Vaqt', 'Время', 'Times')}</span><b>${esc(when(g))}</b></p>
              <p class="grp-members">${g.members.length ? g.members.map(m => `<span>${esc(nameOf(m))}</span>`).join('') : `<span class="muted">${L('Hali talaba yoʻq', 'Пока нет студентов', 'No students yet')}</span>`}</p></div>`;
          body = `${GR.err ? `<div class="card">${errMsg(GR.err)}</div>` : ''}
            <div class="grp-bar"><p class="muted">${L('Guruh darslari har bir talabaning jadvaliga qoʻshiladi va paket soatlaridan yechiladi. Oʻqituvchi soati bir marta hisoblanadi.', 'Групповые занятия попадают в расписание каждого студента и списываются с его пакета. Часы преподавателя считаются один раз.', 'Group lessons go into each student’s timetable and use their package hours. The teacher’s hours count once.')}</p>
              <button type="button" class="btn btn-p btn-sm" data-grp-new>${I('plus')}${L('Yangi guruh', 'Новая группа', 'New group')}</button></div>
            ${GR.groups.length ? `<div class="grid g2 grp-grid">${GR.groups.map(gcard).join('')}</div>` : `<div class="card muted">${L('Hali guruh yoʻq. “Yangi guruh” tugmasini bosing.', 'Групп пока нет. Нажмите «Новая группа».', 'No groups yet. Click “New group”.')}</div>`}
            <div class="card grp-wants"><div class="card-h"><h3>${I('mail')}${L('Guruhda oʻqimoqchi', 'Хотят заниматься в группе', 'Want to study in a group')} <span class="muted">(${GR.wants.length})</span></h3></div>
              ${GR.wants.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${L('Ism', 'Имя', 'Name')}</th><th>${L('Paket', 'Пакет', 'Package')}</th><th>${L('Bosqich', 'Этап', 'Stage')}</th><th>${L('Telefon', 'Телефон', 'Phone')}</th><th>${L('Sana', 'Дата', 'Applied')}</th></tr></thead><tbody>
                ${GR.wants.map(w => `<tr class="click" data-want="${esc(w.name)}" tabindex="0"><td><b>${esc(w.name || '—')}</b></td><td>${esc(interestTxt(w.interest))}</td><td>${STG[w.stage] ? STG[w.stage].t() : esc(w.stage)}</td><td>${esc(w.phone || w.email || '—')}</td><td>${dayFmt(new Date(w.at))}</td></tr>`).join('')}
              </tbody></table></div>` : `<p class="muted">${L('Hozircha hech kim. Saytdagi formada “Guruhda”ni tanlaganlar shu yerda chiqadi.', 'Пока никого. Здесь появятся те, кто выбрал «В группе» в форме на сайте.', 'Nobody yet. People who choose “In a group” on the website form appear here.')}</p>`}</div>`;
        }
        if (crmTab === 'packages') {
          const per = p => (p.months || 1) > 1 ? L(`${p.months} oy uchun`, `за ${p.months} мес.`, `for ${p.months} months`) : L('oyiga', 'в месяц', 'a month');
          body = `<form id="pkg-form"><div class="grid g2 pk-grid">${C.packages.map((p, i) => `<div class="card pkgedit"><input type="hidden" name="id${i}" value="${esc(p.id)}">
              ${isAdmin ? `<label>${L('Nomi', 'Название', 'Name')}<input name="name${i}" value="${esc(p.name)}" maxlength="80" placeholder="${T('Boʻsh: paket oʻchiriladi', 'Пусто: пакет удаляется', 'Empty: the package is removed')}"></label>` : `<h3>${esc(p.name)}</h3>`}
              ${isAdmin ? `<div class="pk-money"><label>${L('Narx, USD', 'Цена, USD', 'Price, USD')}<input type="number" step="0.01" min="0" name="price${i}" value="${p.price}"></label><label>${L('Oylar', 'Месяцев', 'Months')}<input type="number" step="1" min="1" max="12" name="months${i}" value="${p.months || 1}"></label></div>
                <p class="pk-head">${L('Har oy', 'Каждый месяц', 'Each month')}</p>`
                : isMoney ? `<p class="price-ro">${money(p.price)} <small>${per(p)}</small></p>` : (p.months || 1) > 1 ? `<p class="price-ro"><small>${per(p)}</small></p>` : ''}
              ${['teach', 'speak', 'mentor'].map(k => isAdmin ? `<div class="pk-part"><span class="pk-l"><b>${KIND[k]}</b><small>${k === 'mentor' ? L('uchrashuv', 'встреч', 'sessions') : L('soat', 'часов', 'hours')}</small></span>
                  <input type="number" step="0.25" min="0" name="${k}${i}" value="${p.parts[k] === -1 ? '' : p.parts[k]}"${p.parts[k] === -1 ? ' disabled placeholder="∞"' : ''} aria-label="${k}">
                  <label class="pk-unl"><input type="checkbox" name="${k}unl${i}" data-unl="${k}${i}"${p.parts[k] === -1 ? ' checked' : ''}><span>${L('Cheksiz', 'Без лимита', 'No limit')}</span></label></div>`
                : `<p class="row-ro"><span>${KIND[k]}</span><b>${p.parts[k] === -1 ? L('cheksiz', 'без лимита', 'no limit') : `${num(p.parts[k])} ${UNIT(k)}`}</b></p>`).join('')}
            </div>`).join('')}</div>
            ${isAdmin ? `<button type="button" class="btn btn-s" data-pkg-add style="margin-top:14px">${I('plus')}${L('Paket qoʻshish', 'Добавить пакет', 'Add a package')}</button>
              <p class="form-msg" id="pkg-msg"></p><button class="btn btn-p" type="submit" style="margin-top:14px">${I('check')}${L('Paketlarni saqlash', 'Сохранить пакеты', 'Save packages')}</button>` : ''}</form>
            <p class="note">${L('Soatlar oyma-oy beriladi. Bir necha oylik paket bir marta toʻlanadi. Ishlatilmagan soatlar keyingi oyga bir marta oʻtadi.', 'Часы даются помесячно. Пакет на несколько месяцев оплачивается один раз. Неиспользованные часы переходят на следующий месяц один раз.', 'Hours are given month by month. A package of several months is paid once. Unused hours carry over to the next month once.')}</p>`;
        }
        v.innerHTML = `<div class="toolbar crm-bar"><div class="monthpick"><button type="button" class="icon-btn" data-mshift="-1" aria-label="Previous month">${I('arrowl')}</button><b>${monthFmt(crmMonth)}</b><button type="button" class="icon-btn" data-mshift="1" aria-label="Next month">${I('arrow')}</button></div></div>
          <div class="grid g4 crm-kpi">
            <div class="card kpi"><p class="k">${I('users')}${L('Paketli talabalar', 'Студенты с пакетом', 'Students with a package')}</p><b>${active.length}</b><small>${L(`${people.length} talabadan`, `из ${people.length} студентов`, `of ${people.length} students`)}</small></div>
            <div class="card kpi"><p class="k">${I('check')}${L('Oʻtilgan darslar', 'Проведено занятий', 'Lessons taught')}</p><b>${taught}</b><small>${L(`${missed} ta qoldirilgan`, `пропущено: ${missed}`, `${missed} missed`)}</small></div>
            <div class="card kpi"><p class="k">${I('alert')}${L('Kam qolgan', 'Заканчивается', 'Running low')}</p><b>${people.filter(low).length}</b><small>${L('2 soat yoki kamroq qoldi', 'осталось 2 ч или меньше', '2 hours or less left')}</small></div>
            <div class="card kpi"><p class="k">${I('clock')}${L('Belgilanmagan', 'Не отмечено', 'To mark')}</p><b>${toMark}</b><small>${L('oʻtgan, belgilanmagan darslar', 'прошли, но не отмечены', 'past lessons not marked')}</small></div>
          </div>
          <div class="mini-tabs wrap-tabs" role="tablist" style="margin-top:18px">${tabs.map(([k, t]) => `<button type="button" role="tab" data-crm-tab="${k}" aria-selected="${k === crmTab}">${t}</button>`).join('')}</div>
          ${body}`;
        v.querySelectorAll('[data-mshift]').forEach(b => b.addEventListener('click', () => { crmMonth = shiftMonth(crmMonth, +b.dataset.mshift); RENDER.crm(v); }));
        cardify(v);
        v.querySelectorAll('[data-crm-tab]').forEach(b => b.addEventListener('click', () => { crmTab = b.dataset.crmTab; RENDER.crm(v); }));
        v.querySelectorAll('[data-crm-open]').forEach(tr => { const go = () => { openStudent = tr.dataset.crmOpen; studentPage.tab = 'payments'; rendered.students = false; location.hash = 'students'; }; tr.addEventListener('click', go); tr.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
        if (CS && !CS.err) {
          const S = CS.settings;
          v.querySelectorAll('[data-cs]').forEach(b => b.addEventListener('click', async () => {
            const [id, status] = b.dataset.cs.split('|');
            if (status === 'cancelled' && !confirmTwice(b)) return;
            b.disabled = true;
            try { await api('consult-update', { body: { id, status } }); leadsCache = null; toast(status === 'done' ? L('Belgilandi.', 'Отмечено.', 'Marked done.') : L('Bekor qilindi: vaqt boʻshadi, odam navbatga qaytdi.', 'Отменено: время свободно, человек снова в очереди.', 'Cancelled: the time is free again and they are back on the waitlist.')); RENDER.crm(v); }
            catch (err) { toast(errMsg(err)); b.disabled = false; }
          }));
          const ed = v.querySelector('[data-cs-edit]');
          if (ed) ed.addEventListener('click', () => {
            const DAYN = [[1, T('Dushanba', 'Понедельник', 'Monday')], [2, T('Seshanba', 'Вторник', 'Tuesday')], [3, T('Chorshanba', 'Среда', 'Wednesday')], [4, T('Payshanba', 'Четверг', 'Thursday')], [5, T('Juma', 'Пятница', 'Friday')], [6, T('Shanba', 'Суббота', 'Saturday')], [7, T('Yakshanba', 'Воскресенье', 'Sunday')]];
            const rng = r => `<span class="cs-rng"><input type="time" value="${esc(r[0])}" aria-label="From"><span>–</span><input type="time" value="${esc(r[1])}" aria-label="To"><button type="button" class="icon-btn" data-rx aria-label="Remove">${I('x')}</button></span>`;
            const p = openDrawer(`${dHead(L('Mavjuda opaning vaqtlari', 'Часы Мавжуды опы', 'Mavjuda opa’s hours'), L('Har hafta takrorlanadi', 'Повторяются каждую неделю', 'Repeats every week'))}
              <form id="cs-form">
                <div class="row2"><label>${L('Vaqt zonasi', 'Часовой пояс', 'Time zone')}<select name="tz">${Object.keys(TZNAME).map(k => `<option value="${k}"${S.tz === k ? ' selected' : ''}>${TZNAME[k]()}</option>`).join('')}</select></label>
                <label>${L('Bitta konsultatsiya', 'Одна консультация', 'One consultation')}<select name="minutes">${[30, 45, 60, 90].map(m => `<option value="${m}"${S.minutes === m ? ' selected' : ''}>${m} ${T('daq', 'мин', 'min')}</option>`).join('')}</select></label></div>
                <div class="cs-days">${DAYN.map(([d, n]) => `<div class="cs-day" data-day="${d}"><b>${n}</b><div class="cs-rngs">${(S.week[d] || []).map(rng).join('')}</div><button type="button" class="link" data-radd>${I('plus')}${L('Vaqt qoʻshish', 'Добавить время', 'Add hours')}</button></div>`).join('')}</div>
                <label>${L('Dam olish kunlari (vergul bilan, YYYY-MM-DD)', 'Выходные дни (через запятую, ГГГГ-ММ-ДД)', 'Days off (comma-separated, YYYY-MM-DD)')}<input name="off" value="${esc(S.off.join(', '))}" placeholder="2026-12-31, 2027-01-01"></label>
                <p class="form-msg"></p>
                <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
              </form>`);
            const f = p.querySelector('form');
            f.addEventListener('click', e => {
              const a = e.target.closest('[data-radd]'); if (a) a.previousElementSibling.insertAdjacentHTML('beforeend', rng(['14:00', '17:00']));
              const x = e.target.closest('[data-rx]'); if (x) x.closest('.cs-rng').remove();
            });
            f.addEventListener('submit', async e => {
              e.preventDefault(); const btn = f.querySelector('[type=submit]'); btn.disabled = true;
              const week = {}; f.querySelectorAll('.cs-day').forEach(d => { week[d.dataset.day] = [...d.querySelectorAll('.cs-rng')].map(r => [...r.querySelectorAll('input')].map(i => i.value)).filter(r => r[0] && r[1] && r[0] < r[1]); });
              const off = f.off.value.split(/[,\s]+/).map(x => x.trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x));
              try { const r = await api('consult-settings', { body: { settings: { tz: f.tz.value, minutes: +f.minutes.value, week, off, link: S.link } } }); closeDrawer(); toast(L(`Saqlandi. Boʻsh vaqtlar: ${r.free.length}.`, `Сохранено. Свободных окон: ${r.free.length}.`, `Saved. ${r.free.length} free times in the next 3 weeks.`)); RENDER.crm(v); }
              catch (err) { const m = f.querySelector('.form-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; btn.disabled = false; }
            });
          });
        }
        if (GR) {
          const DAYS = [[1, T('Dushanba', 'Понедельник', 'Monday')], [2, T('Seshanba', 'Вторник', 'Tuesday')], [3, T('Chorshanba', 'Среда', 'Wednesday')], [4, T('Payshanba', 'Четверг', 'Thursday')], [5, T('Juma', 'Пятница', 'Friday')], [6, T('Shanba', 'Суббота', 'Saturday')], [7, T('Yakshanba', 'Воскресенье', 'Sunday')]];
          const row = x => `<div class="club-row grp-row"><select name="day" aria-label="Day">${DAYS.map(([n, t]) => `<option value="${n}"${x.day === n ? ' selected' : ''}>${t}</option>`).join('')}</select><input name="time" type="time" value="${esc(x.time)}" required aria-label="Time"><select name="min" aria-label="Minutes">${[45, 60, 90, 120].map(m => `<option value="${m}"${x.minutes === m ? ' selected' : ''}>${m} ${T('daq', 'мин', 'min')}</option>`).join('')}</select><button type="button" class="icon-btn" data-row-x aria-label="Remove">${I('x')}</button></div>`;
          const gForm = g => {
            const G = g || { name: '', plan: '', level: '', teacher: null, tz: 'Asia/Tashkent', slots: [{ day: 2, time: '18:00', minutes: 60 }, { day: 4, time: '18:00', minutes: 60 }], members: [] };
            const p = openDrawer(`${dHead(g ? L('Guruhni oʻzgartirish', 'Изменить группу', 'Edit group') : L('Yangi guruh', 'Новая группа', 'New group'), '')}
              <form id="grp-form">
                <label>${L('Guruh nomi', 'Название группы', 'Group name')}<input name="name" maxlength="80" required value="${esc(G.name)}" placeholder="${T('Masalan: Medical English B1 — kechki', 'Например: Medical English B1 — вечер', 'e.g. Medical English B1 — evening')}"></label>
                <div class="row2"><label>${L('Paket', 'Пакет', 'Package')}<select name="plan"><option value="">—</option>${C.packages.filter(x => x.id !== 'club').map(x => `<option value="${esc(x.id)}"${G.plan === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
                <label>${L('Daraja', 'Уровень', 'Level')}<select name="level"><option value="">—</option>${['b1', 'b2', 'c1'].map(l => `<option value="${l}"${G.level === l ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select></label></div>
                <div class="row2"><label>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}<select name="teacher"><option value="">—</option>${staffList.map(t => `<option value="${esc(t.id)}"${G.teacher && G.teacher.id === t.id ? ' selected' : ''}>${esc(t.name || t.email)}</option>`).join('')}</select></label>
                <label>${L('Vaqt zonasi', 'Часовой пояс', 'Time zone')}<select name="tz">${Object.entries({ 'Asia/Tashkent': T('Toshkent', 'Ташкент', 'Tashkent'), 'America/New_York': 'New York', 'America/Chicago': 'Chicago', 'America/Los_Angeles': 'Los Angeles' }).map(([k, t]) => `<option value="${k}"${G.tz === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
                <p class="club-h">${L('Haftalik vaqtlar', 'Время каждую неделю', 'Weekly times')}</p><div class="club-rows">${G.slots.map(row).join('')}</div>
                <button type="button" class="btn btn-s btn-sm" data-row-add>${I('plus')}${L('Vaqt qoʻshish', 'Добавить время', 'Add a time')}</button>
                <p class="club-h">${L('Talabalar', 'Студенты', 'Students')} <span class="muted" data-cnt></span></p>
                <div class="club-roster">${roster.filter(r => !r.inactive).map(r => `<label class="check"><input type="checkbox" name="m" value="${esc(r.id)}"${G.members.includes(r.id) ? ' checked' : ''}><span>${esc(r.name || r.email)}</span></label>`).join('')}</div>
                <p class="muted" style="font-size:.88rem">${L('Saqlanganda keyingi 5 hafta darslari har bir talabaning jadvaliga qoʻshiladi.', 'При сохранении занятия на 5 недель вперёд появятся в расписании каждого студента.', 'Saving adds the next 5 weeks of lessons to every student’s timetable.')}</p>
                <p class="form-msg"></p>
                <div class="btn-row"><button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>${g ? `<button class="link danger" type="button" data-grp-del>${L('Guruhni oʻchirish', 'Удалить группу', 'Delete group')}</button>` : ''}</div>
              </form>`);
            const f = p.querySelector('form'), rows = f.querySelector('.club-rows'), cnt = () => { f.querySelector('[data-cnt]').textContent = `(${f.querySelectorAll('input[name=m]:checked').length})`; };
            cnt(); f.addEventListener('change', cnt);
            f.querySelector('[data-row-add]').addEventListener('click', () => rows.insertAdjacentHTML('beforeend', row({ day: 6, time: '10:00', minutes: 60 })));
            rows.addEventListener('click', e => { const x = e.target.closest('[data-row-x]'); if (x && rows.children.length > 1) x.closest('.club-row').remove(); });
            f.addEventListener('submit', async e => {
              e.preventDefault(); const btn = f.querySelector('[type=submit]'), m = f.querySelector('.form-msg'); btn.disabled = true;
              const tid = f.teacher.value, t = staffList.find(x => x.id === tid);
              const group = { id: g ? g.id : '', name: f.name.value.trim(), plan: f.plan.value, level: f.level.value, teacher: tid, teacherName: t ? (t.name || t.email) : '', tz: f.tz.value,
                slots: [...rows.querySelectorAll('.club-row')].map(r => ({ day: +r.querySelector('[name=day]').value, time: r.querySelector('[name=time]').value, minutes: +r.querySelector('[name=min]').value })),
                members: [...f.querySelectorAll('input[name=m]:checked')].map(i => i.value) };
              try { const r = await api('group-save', { body: { group } }); crmCache = {}; board = null; closeDrawer();
                toast(L(`Saqlandi. ${r.made} ta dars qoʻshildi.`, `Сохранено. Добавлено занятий: ${r.made}.`, `Saved. ${r.made} lessons added.`)); RENDER.crm(v); }
              catch (err) { m.innerHTML = errMsg(err); m.className = 'form-msg err'; btn.disabled = false; }
            });
            const del = f.querySelector('[data-grp-del]');
            if (del) del.addEventListener('click', async () => {
              if (!confirmTwice(del)) return;
              try { await api('group-delete', { body: { group: { id: g.id } } }); crmCache = {}; closeDrawer(); toast(L('Guruh oʻchirildi.', 'Группа удалена.', 'Group deleted.')); RENDER.crm(v); }
              catch (err) { const m = f.querySelector('.form-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; }
            });
          };
          const nb = v.querySelector('[data-grp-new]'); if (nb) nb.addEventListener('click', () => gForm(null));
          v.querySelectorAll('[data-grp-edit]').forEach(b => b.addEventListener('click', () => gForm(GR.groups.find(x => x.id === b.dataset.grpEdit))));
          v.querySelectorAll('[data-want]').forEach(tr => { const go = () => { leadFind = tr.dataset.want; leadStage = (GR.wants.find(w => w.name === tr.dataset.want) || {}).stage || 'applied'; rendered.leads = false; location.hash = 'leads'; }; tr.addEventListener('click', go); tr.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
        }
        const pf = v.querySelector('#pkg-form');
        if (pf) {
          pf.querySelectorAll('[data-unl]').forEach(c => c.addEventListener('change', () => { const inp = pf.querySelector(`[name="${c.dataset.unl}"]`); inp.disabled = c.checked; inp.placeholder = c.checked ? '∞' : ''; if (c.checked) inp.value = ''; else if (!inp.value) inp.value = 0; }));
          const add = pf.querySelector('[data-pkg-add]');
          if (add) add.addEventListener('click', () => { C.packages.push({ id: '', name: '', price: 0, months: 1, parts: { teach: 8, speak: 2, mentor: 1 } }); RENDER.crm(v).then(() => { const n = v.querySelectorAll('.pkgedit'); const last = n[n.length - 1]; if (last) { last.scrollIntoView({ block: 'center' }); last.querySelector('input[name^=name]').focus(); } }); });
        }
        if (pf && isAdmin) pf.addEventListener('submit', async e => {
          e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true;
          const part = (k, i) => f[k + 'unl' + i].checked ? -1 : +f[k + i].value || 0;
          const packages = C.packages.map((p, i) => ({ addon: !!p.addon, id: f['id' + i].value, name: f['name' + i].value.trim(), price: +f['price' + i].value, months: +f['months' + i].value || 1, parts: { teach: part('teach', i), speak: part('speak', i), mentor: part('mentor', i) } }));
          if (!packages.some(p => p.name)) { const m = v.querySelector('#pkg-msg'); m.innerHTML = L('Kamida bitta paket kerak.', 'Нужен хотя бы один пакет.', 'Keep at least one package.'); m.className = 'form-msg err'; btn.disabled = false; return; }
          try { await api('packages-save', { body: { packages } }); crmCache = {}; toast(L('Paketlar saqlandi.', 'Пакеты сохранены.', 'Packages saved.')); RENDER.crm(v); }
          catch (err) { const m = v.querySelector('#pkg-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; btn.disabled = false; }
        });
      };

      let openStudent = null;
      /* the Students item in the menu always leads back to the list */
      document.querySelectorAll('a[data-view="students"]').forEach(a => a.addEventListener('click', () => {
        if (!openStudent) return;
        openStudent = null;
        if (location.hash === '#students') rerender('students'); else rendered.students = false;
      }));
      /* a student or teacher added by hand: no login yet, kept in the CRM (name, phone, level) */
      const personForm = (kind, P, after) => {
        const isT = kind === 'teacher', S0 = P ? (roster || []).find(x => x.id === P.id) : null;
        const p = openDrawer(`${dHead(P ? L('Maʼlumotni oʻzgartirish', 'Изменить данные', 'Edit details') : isT ? L('Oʻqituvchi qoʻshish', 'Добавить преподавателя', 'Add a teacher') : L('Talaba qoʻshish', 'Добавить студента', 'Add a student'), isT ? '' : L('Login keyinroq beriladi', 'Логин можно дать позже', 'They can get a login later'))}
          <form id="person-form">
            <label>${L('Ism va familiya', 'Имя и фамилия', 'Name and surname')}<input name="name" maxlength="100" required value="${esc(P ? P.name : '')}"></label>
            <div class="row2"><label>${L('Telefon', 'Телефон', 'Phone')}<input name="phone" type="tel" maxlength="40" value="${esc(P ? P.phone || '' : '')}"></label>
            <label>Email (${T('ixtiyoriy', 'необязательно', 'optional')})<input name="email" type="email" maxlength="120" value="${esc(P ? P.email || '' : '')}"></label></div>
            ${isT ? '' : `<div class="row2"><label>${L('Daraja', 'Уровень', 'Level')}<select name="level"><option value="">—</option>${['b1', 'b2', 'c1'].map(l => `<option value="${l}"${P && P.level === l ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select></label>
            <label>${L('Boshlagan sana', 'Дата начала', 'Start date')}<input name="since" type="date" value="${esc(P && P.since ? String(P.since).slice(0, 10) : new Date().toISOString().slice(0, 10))}"></label></div>
            ${P ? '' : `<label>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}<select name="teacher"><option value="">${T('— Tanlanmagan', '— Не назначен', '— Not assigned')}</option>${staffList.map(t => `<option value="${esc(t.id)}">${esc(t.name || t.email)}</option>`).join('')}</select></label>`}
            <label>${L('Izoh (ixtiyoriy)', 'Заметка (необязательно)', 'Note (optional)')}<input name="note" maxlength="500" value="${esc(P ? P.note || '' : '')}"></label>`}
            <p class="form-msg"></p>
            <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
          </form>`);
        p.querySelector('form').addEventListener('submit', async e => {
          e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true;
          try {
            const r = await api('person-save', { body: { person: { id: P && P.id, kind, name: f.name.value, phone: f.phone.value, email: f.email.value, ...(isT ? {} : { level: f.level.value, since: f.since.value, note: f.note.value }) } } });
            const t = f.teacher && f.teacher.value ? staffList.find(x => x.id === f.teacher.value) : null;
            if (t) await api('assign', { body: { student: r.person.id, teacher: { id: t.id, name: t.name || t.email } } });
            roster = null; board = null; crmCache = {}; closeDrawer();
            toast(P ? L('Saqlandi.', 'Сохранено.', 'Saved.') : isT ? L('Oʻqituvchi qoʻshildi.', 'Преподаватель добавлен.', 'Teacher added.') : L('Talaba qoʻshildi.', 'Студент добавлен.', 'Student added.'));
            after && after(r.person);
          } catch (err) { btn.disabled = false; const m = p.querySelector('.form-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; }
        });
      };
      /* Create login: an account with a temporary password, active at once; the student's CRM record stays theirs (same email) */
      const loginForm = (P, after) => {
        const p = openDrawer(`${dHead(L('Login yaratish', 'Создать логин', 'Create login'), esc(P.name || ''))}
          ${P.email ? `<form id="login-make-form">
            <label>Email<input name="email" type="email" value="${esc(P.email)}" readonly></label>
            <div class="row2"><label>${L('Daraja', 'Уровень', 'Level')}<select name="level" required><option value="">${L('Tanlang', 'Выберите', 'Choose')}</option>${['b1', 'b2', 'c1'].map(l => `<option value="${l}"${P.level === l ? ' selected' : ''}>${l.toUpperCase()}</option>`).join('')}</select></label>
            <label>${L('Vaqtinchalik parol', 'Временный пароль', 'Temporary password')}<input name="password" type="text" minlength="8" maxlength="72" autocomplete="off" required></label></div>
            <p class="note">${L('Hisob darhol ishlaydi, tasdiqlash xati yuborilmaydi. Email va parolni talabaga oʻzingiz yuboring; u parolni “Parolni unutdingizmi?” orqali oʻzgartira oladi.', 'Аккаунт работает сразу, письмо подтверждения не отправляется. Отправьте email и пароль студенту сами; пароль можно сменить через «Забыли пароль?».', 'The account works at once; no confirmation email is sent. Send the student the email and password yourself; they can change it with “Forgot password?”.')}</p>
            <p class="form-msg"></p>
            <button class="btn btn-p" type="submit">${I('check')}${L('Login yaratish', 'Создать логин', 'Create login')}</button>
          </form>` : `<p class="muted">${L('Avval talabaning emailini qoʻshing (“Oʻzgartirish”).', 'Сначала добавьте email студента («Изменить»).', 'Add the student’s email first (“Edit”).')}</p>`}`);
        const f = p.querySelector('#login-make-form'); if (!f) return;
        f.addEventListener('submit', async e => {
          e.preventDefault(); const btn = f.querySelector('[type=submit]'), m = f.querySelector('.form-msg');
          if (!f.level.value) { m.innerHTML = L('Talabaning darajasini tanlang (B1, B2 yoki C1): busiz u darslarni koʻrmaydi.', 'Выберите уровень студента (B1, B2 или C1): без него он не увидит уроки.', 'Choose the student’s level (B1, B2 or C1): without it they see no lessons.'); m.className = 'form-msg err'; f.level.focus(); return; }
          if (f.password.value.length < 8) { m.innerHTML = L('Parol kamida 8 belgi.', 'Пароль — минимум 8 символов.', 'The password needs at least 8 characters.'); m.className = 'form-msg err'; return; }
          btn.disabled = true;
          try {
            const tk = await auth.token();
            const res = await fetch('/.netlify/functions/students', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: P.email, password: f.password.value, name: P.name, level: f.level.value }) });
            const b = await res.json().catch(() => ({}));
            const fixed = b.error === 'exists_fixed';   // the email already had a login (e.g. from a trial): it now has the student role and level
            if (!res.ok && !fixed) throw Object.assign(new Error(b.error || res.status), { code: b.error });
            P.level = f.level.value;                  // the server keeps it on the CRM record too
            roster = null; closeDrawer();
            toast(fixed ? L('Bu email bilan login bor edi: unga talaba darajasi berildi. Talaba eski paroli bilan kiradi yoki “Parolni unutdingizmi?”dan foydalanadi.', 'У этого email уже был логин: ему выдан уровень студента. Студент входит со старым паролем или через «Забыли пароль?».', 'This email already had a login: it now has the student level. The student signs in with their old password or uses “Forgot password?”.') : L('Login yaratildi. Email va parolni talabaga yuboring.', 'Логин создан. Отправьте email и пароль студенту.', 'Login created. Send the student the email and password.'));
            after && after();
          } catch (err) {
            btn.disabled = false;
            m.innerHTML = err.code === 'exists' ? L('Bu email bilan login allaqachon bor.', 'Логин с этим email уже есть.', 'A login with this email already exists.') : err.code === 'not_your_student' ? L('Faqat shu talabaning oʻqituvchisi yoki menejer login yarata oladi.', 'Логин может создать только преподаватель этого студента или менеджер.', 'Only this student’s teacher or a manager can create the login.') : errMsg(err); m.className = 'form-msg err';
          }
        });
      };
      const setActive = async (P, active) => {
        const r = await api('person-save', { body: { person: { ...P, kind: P.kind || 'student', active } } });
        roster = null; board = null; crmCache = {};
        toast(P.kind === 'teacher' ? (active ? L('Oʻqituvchi yana faol.', 'Преподаватель снова активен.', 'Teacher is active again.') : L('Oʻqituvchi nofaol qilindi.', 'Преподаватель стал неактивным.', 'Teacher made inactive.')) : active ? L('Talaba yana faol.', 'Студент снова активен.', 'Student is active again.') : L('Talaba nofaol qilindi.', 'Студент стал неактивным.', 'Student made inactive.'));
        return r.person;
      };

      RENDER.students = async v => {
        v.innerHTML = loading;
        let r; try { r = await getRoster(); } catch (e) { v.innerHTML = failed(e); return; }
        if (sessionStorage.getItem('shifo-room-jump')) openStudent = null;
        if (openStudent && r.some(s => s.id === openStudent)) return studentPage(v, r.find(s => s.id === openStudent));
        const addBtns = isMoney ? `<div class="btn-row"><button type="button" class="btn btn-p btn-sm" data-add-person="student">${I('plus')}${L('Talaba qoʻshish', 'Добавить студента', 'Add a student')}</button><button type="button" class="btn btn-s btn-sm" data-add-person="teacher">${I('plus')}${L('Oʻqituvchi qoʻshish', 'Добавить преподавателя', 'Add a teacher')}</button></div>` : '';
        const bindAdd = () => v.querySelectorAll('[data-add-person]').forEach(b => b.addEventListener('click', () => personForm(b.dataset.addPerson, null, () => RENDER.students(v))));
        if (!r.length) { v.innerHTML = `${addBtns ? `<div class="toolbar">${addBtns}</div>` : ''}<div class="card"><h3>${L('Hozircha talabalar yoʻq', 'Пока нет студентов', 'No students yet')}</h3><p class="muted" style="margin-top:8px">${isMoney ? L('“Talaba qoʻshish” tugmasini bosing yoki Netlify’da taklif qiling.', 'Нажмите «Добавить студента» или пригласите их в Netlify.', 'Press “Add a student”, or invite them in Netlify.') : L('Sizga hali talaba biriktirilmagan.', 'Вам ещё не назначены студенты.', 'No students are assigned to you yet.')}</p></div>`; bindAdd(); return; }
        let q = '', lv = 'all', tf = (isMoney && sessionStorage.getItem('shifo-tf')) || 'all';
        /* each student's teacher (CRM assignment); the CEO, admin and managers can list one teacher's students */
        const tOf = s => (s.teacher && s.teacher.id) || '';
        const tName = s => { const t = s.teacher; if (!t) return ''; const st = staffList.find(x => x.id === t.id); return (st && (st.name || st.email)) || t.name || ''; };
        const countOf = id => r.filter(s => tOf(s) === id).length;
        if (tf !== 'all' && tf !== 'none' && !staffList.some(t => t.id === tf)) tf = 'all';
        const rows = () => r.filter(s => (lv === 'all' || s.level === lv) && (tf === 'all' || (tf === 'none' ? !tOf(s) : tOf(s) === tf)) && ((s.name + ' ' + s.email + ' ' + (s.phone || '') + ' ' + tName(s)).toLowerCase().includes(q))).map(s => `<tr class="click" data-open="${esc(s.id)}" tabindex="0">
          <td><div class="person"><span class="avatar sm">${esc(initials(s.name || s.email))}</span><div><b>${esc(s.name || '—')}</b><span>${esc(s.email || s.phone || '')}</span></div></div></td>
          ${isMoney ? `<td>${tName(s) ? esc(tName(s)) : `<span class="tag warn">${L('Tayinlanmagan', 'Не назначен', 'No teacher')}</span>`}</td>` : ''}
          <td>${s.level ? `<span class="tag rose">${s.level.toUpperCase()}</span>` : '<span class="tag grey">—</span>'}</td>
          <td>${s.manual && !s.login ? `<span class="tag grey">${L('Loginsiz', 'Без логина', 'No login')}</span>` : s.login ? `<span class="tag">${L('Login bor', 'Есть логин', 'Has login')}</span>` : s.confirmed ? `<span class="tag">${L('Faol', 'Активен', 'Active')}</span>` : `<span class="tag warn">${L('Taklif yuborilgan', 'Приглашён', 'Invited')}</span>`}</td>
          <td class="go"></td></tr>`).join('') || `<tr><td colspan="${isMoney ? 5 : 4}" class="muted">${L('Hech kim topilmadi.', 'Никого не найдено.', 'No students match.')}</td></tr>`;
        const gone = isMoney ? inactiveList : [];
        const tCard = isMoney && staffList.length ? `<div class="card teachers-card" id="teachers-card" style="margin-top:16px"><div class="card-h"><h3>${L('Oʻqituvchilar', 'Преподаватели', 'Teachers')}</h3><span class="muted" style="font-size:.88rem">${L('Doimiy dars havolasi (Google Meet)', 'Постоянная ссылка на урок (Google Meet)', 'Permanent class link (Google Meet)')}</span></div>
          <ul class="list">${staffList.map(t => { const link = roomsMap[t.id] || '', n = countOf(t.id); return `<li><div class="what"><b>${esc(t.name || t.email)} <button type="button" class="tag t-count" data-show-teacher="${esc(t.id)}" title="${T('Talabalarini koʻrish', 'Показать студентов', 'Show their students')}">${n} ${n === 1 ? L('talaba', 'студент', 'student') : L('talaba', 'студентов', 'students')}</button></b><span style="word-break:break-all">${link ? esc(link.replace(/^https:\/\//, '')) : L('Havola qoʻyilmagan', 'Ссылка не указана', 'No class link yet')}</span></div>
            <div class="row-act">${link ? '' : `<span class="tag warn">${L('Kerak', 'Нужна', 'Needed')}</span>`}<button type="button" class="btn btn-s btn-sm" data-room-of="${esc(t.id)}">${I('video')}${link ? L('Oʻzgartirish', 'Изменить', 'Change') : L('Havola qoʻyish', 'Указать', 'Add link')}</button>${t.manual ? `<button type="button" class="icon-btn" data-edit-teacher="${esc(t.id)}" aria-label="Edit">${I('edit')}</button>` : ''}</div></li>`; }).join('')}</ul></div>` : '';
        v.innerHTML = `<div class="toolbar"><div class="chipset">${['all', 'b1', 'b2', 'c1'].map(x => `<button type="button" data-f="${x}" aria-pressed="${x === lv}">${x === 'all' ? L('Hammasi', 'Все', 'All') : x.toUpperCase()}</button>`).join('')}</div>
          ${isMoney && staffList.length ? `<label class="t-filter">${I('user')}<select aria-label="${T('Oʻqituvchi', 'Преподаватель', 'Teacher')}"><option value="all">${T('Barcha oʻqituvchilar', 'Все преподаватели', 'All teachers')} (${r.length})</option>${staffList.map(t => `<option value="${esc(t.id)}"${tf === t.id ? ' selected' : ''}>${esc(t.name || t.email)} (${countOf(t.id)})</option>`).join('')}<option value="none"${tf === 'none' ? ' selected' : ''}>${T('Tayinlanmagan', 'Не назначен', 'No teacher')} (${r.filter(s => !tOf(s)).length})</option></select></label>` : ''}
          <label class="search">${I('search')}<input type="search" aria-label="Search"></label>${addBtns}</div>
          <div class="card" style="padding:8px 12px"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${L('Talaba', 'Студент', 'Student')}</th>${isMoney ? `<th>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}</th>` : ''}<th>${L('Daraja', 'Уровень', 'Level')}</th><th>${L('Holat', 'Статус', 'Status')}</th><th></th></tr></thead><tbody id="st-body">${rows()}</tbody></table></div></div>
          ${tCard}
          ${gone.length ? `<details class="card inactive-list" style="margin-top:16px"><summary><b>${L('Nofaol', 'Неактивные', 'Inactive')}</b> <span class="muted">(${gone.length})</span></summary>
            <div class="tbl-wrap"><table class="tbl"><tbody>${gone.map(p => `<tr><td><b>${esc(p.name)}</b>${p.kind === 'teacher' ? ` <span class="tag grey">${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}</span>` : ''}<br><span class="muted">${esc(p.phone || '')}</span></td><td style="text-align:right"><button type="button" class="btn btn-s btn-sm" data-reactivate="${esc(p.id)}">${L('Yana faol qilish', 'Сделать активным', 'Make active')}</button></td></tr>`).join('')}</tbody></table></div></details>` : ''}`;
        bindAdd();
        v.querySelectorAll('[data-room-of]').forEach(b => b.addEventListener('click', () => roomForm(staffList.find(t => t.id === b.dataset.roomOf))));
        v.querySelectorAll('[data-edit-teacher]').forEach(b => b.addEventListener('click', () => personForm('teacher', { ...staffList.find(t => t.id === b.dataset.editTeacher), kind: 'teacher' }, () => RENDER.students(v))));
        if (sessionStorage.getItem('shifo-room-jump')) { sessionStorage.removeItem('shifo-room-jump'); const tc = v.querySelector('#teachers-card'); if (tc) setTimeout(() => tc.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200); }
        v.querySelectorAll('[data-reactivate]').forEach(b => b.addEventListener('click', async () => {
          b.disabled = true; try { await setActive(gone.find(p => p.id === b.dataset.reactivate), true); RENDER.students(v); } catch (e) { b.disabled = false; toast(errMsg(e)); }
        }));
        const bind = () => v.querySelectorAll('[data-open]').forEach(tr => { const go = () => { openStudent = tr.dataset.open; studentPage(v, r.find(s => s.id === openStudent)); }; tr.addEventListener('click', go); tr.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
        const inp = v.querySelector('.search input');
        inp.placeholder = { uz: 'Ism, email yoki telefon', ru: 'Имя, email или телефон', en: 'Name, email or phone' }[doc.lang] || 'Name, email or phone';
        inp.addEventListener('input', () => { q = inp.value.trim().toLowerCase(); v.querySelector('#st-body').innerHTML = rows(); bind(); });
        const tsel = v.querySelector('.t-filter select');
        const setTf = id => { tf = id; sessionStorage.setItem('shifo-tf', tf); if (tsel) tsel.value = tf; v.querySelector('#st-body').innerHTML = rows(); bind(); };
        if (tsel) tsel.addEventListener('change', () => setTf(tsel.value));
        v.querySelectorAll('[data-show-teacher]').forEach(b => b.addEventListener('click', () => { setTf(b.dataset.showTeacher); v.querySelector('.tbl').scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
        v.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { lv = b.dataset.f; v.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); v.querySelector('#st-body').innerHTML = rows(); bind(); }));
        bind();
      };

      async function studentPage(v, s) {
        v.innerHTML = loading;
        let S; try { S = await api('student', { params: { id: s.id } }); } catch (e) { v.innerHTML = failed(e); return; }
        let tab = studentPage.tab || 'lessons';
        const draw = () => {
          studentPage.tab = tab;
          const tabs = [['lessons', L('Darslar', 'Занятия', 'Lessons')], ['homework', L('Uy vazifasi', 'Домашка', 'Homework')], ['checks', L('Testlar', 'Проверки', 'Checks')], ['speaking', L('Nutq', 'Разговор', 'Speaking')]].concat([['payments', isMoney ? L('Paket va toʻlov', 'Пакет и оплата', 'Package & payments') : L('Paket', 'Пакет', 'Package')]]);
          let body = '';
          const slv = s.level || 'b1';
          if (tab === 'checks') {
            if (!S.book) { body = loading; bookLessons(slv).then(r => { S.book = r; }, e => { S.book = { error: e }; }).then(() => { if (studentPage.tab === 'checks' && v.isConnected) draw(); }); }
            else if (S.book.error) body = failed(S.book.error);
            else {
              const C = S.checks || {}, done = S.book.lessons.filter(l => C[`${slv}-${l.n}`]);
              const avg = done.length ? Math.round(done.reduce((a, l) => { const c = C[`${slv}-${l.n}`]; return a + c.best / c.total; }, 0) / done.length * 100) : null;
              const row = l => { const c = C[`${slv}-${l.n}`]; return `<tr><td><b>${l.n}</b></td><td>${esc(l.title)}<br><span class="muted" style="font-size:.85rem">${L(`${l.week}-hafta`, `Неделя ${l.week}`, `Week ${l.week}`)} · ${esc(l.type)}</span></td><td>${c ? `<span class="tag ${c.best === c.total ? '' : c.best / c.total >= .7 ? 'grey' : 'warn'}">${c.best}/${c.total}</span>` : '<span class="muted">—</span>'}</td><td>${c ? c.tries : ''}</td><td>${c ? dayFmt(new Date(c.at)) : ''}</td></tr>`; };
              body = `<div class="grid g3"><div class="card kpi"><p class="k">${I('check')}${L('Bajarilgan testlar', 'Пройдено проверок', 'Checks done')}</p><b>${done.length}</b><small>${L(`${S.book.lessons.length} ta darsdan`, `из ${S.book.lessons.length} уроков`, `of ${S.book.lessons.length} lessons`)}</small></div>
                <div class="card kpi"><p class="k">${I('star')}${L('Oʻrtacha natija', 'Средний результат', 'Average best score')}</p><b>${avg == null ? '—' : avg + '%'}</b></div>
                <div class="card kpi"><p class="k">${I('book')}${L('Daraja', 'Уровень', 'Level')}</p><b>${slv.toUpperCase()}</b></div></div>
                <div class="card" style="margin-top:18px;padding:8px 12px"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>${L('Dars', 'Урок', 'Lesson')}</th><th>${L('Eng yaxshi', 'Лучший', 'Best')}</th><th>${L('Urinish', 'Попыток', 'Tries')}</th><th>${L('Oxirgi', 'Последняя', 'Last')}</th></tr></thead><tbody>${S.book.lessons.map(row).join('')}</tbody></table></div></div>`;
            }
          }
          if (tab === 'speaking') {
            if (!S.speak) { body = loading; speakApi('list', { params: { student: s.id } }).then(r => { S.speak = r; }, e => { S.speak = { error: e }; }).then(() => { if (studentPage.tab === 'speaking' && v.isConnected) draw(); }); }
            else if (S.speak.error) body = failed(S.speak.error);
            else {
              const SC = S.speak.scenarios, scOf = id => SC.find(x => x.id === id), done = S.speak.sessions.filter(x => x.ended);
              const scored = done.filter(x => x.eval), avg = scored.length ? (scored.slice(0, 5).reduce((a, x) => a + x.eval.overall, 0) / Math.min(5, scored.length)).toFixed(1) : '—';
              body = `<div class="grid g21"><div class="card"><div class="card-h"><h3>${L('Mashgʻulotlar', 'Практики', 'Sessions')}</h3><span class="muted" style="font-size:.9rem">${done.length}</span></div>
                ${done.length ? `<ul class="list">${done.map(x => { const d = new Date(x.started), sc = scOf(x.scenario); return `<li>${dateBlock(d)}<div class="what"><b>${sc ? tr(sc.title) : esc(x.scenario)}</b><span>${dayFmt(d)} · ${x.level.toUpperCase()} · ${x.turns} ${L('javob', 'ответов', 'replies')}${x.eval ? ' · ' + CRIT.map(([k]) => x.eval.scores[k]).join('/') : ''}</span></div>${x.eval ? `<button type="button" class="btn btn-s btn-sm" data-sp="${esc(x.id)}"><b>${x.eval.overall}/10</b></button>` : `<button type="button" class="btn btn-s btn-sm" data-sp="${esc(x.id)}">${L('Matn', 'Текст', 'Transcript')}</button>`}</li>`; }).join('')}</ul>`
                  : `<p class="muted">${L('Talaba hali nutq mashqini qilmagan.', 'Студент ещё не проходил разговорную практику.', 'This student hasn’t done any speaking practice yet.')}</p>`}</div>
                <div class="card"><div class="card-h"><h3>${L('Rivojlanish', 'Прогресс', 'Progress')}</h3><span class="avg"><b>${avg}</b>/10</span></div>${scoreChart(S.speak.sessions)}</div></div>`;
            }
          }
          if (tab === 'lessons') {
            const { next, past } = splitLessons(S.schedule);
            const actions = l => `<div class="row-act">${startBtn({ ...l, student: s.id })}${unmarked(l) && !l.started ? markBtns(l) : ''}<button type="button" class="icon-btn" data-edit-lesson="${esc(l.id)}" aria-label="Edit">${I('edit')}</button><button type="button" class="icon-btn" data-del-lesson="${esc(l.id)}" aria-label="Delete">${I('x')}</button></div>`;
            const toMark = S.schedule.filter(unmarked).length;
            const TTs = S.timetable && S.timetable.slots && S.timetable.slots.length ? S.timetable : null, nm = nextMonthKey();
            const ttCard = `<div class="card tt-card" style="margin-bottom:18px"><div class="card-h"><h3>${L('Haftalik jadval', 'Расписание на неделю', 'Weekly timetable')}</h3><div class="btn-row"><button type="button" class="btn ${TTs ? 'btn-s' : 'btn-p'} btn-sm" data-tt-edit>${I('edit')}${TTs ? L('Oʻzgartirish', 'Изменить', 'Change') : L('Jadval tuzish', 'Составить расписание', 'Set a timetable')}</button></div></div>
              ${TTs ? `<div class="tt-chips">${ttChips(TTs)}</div><p class="muted" style="margin-top:10px;font-size:.88rem">${L('Vaqt', 'Время', 'Times')}: ${esc(tzName(TTs.tz))}${TTs.teacher ? ' · ' + esc(tnm(TTs.teacher)) : ''} · ${L('darslar oʻzi davom etadi', 'занятия продолжаются сами', 'lessons keep coming by themselves')}</p>` : `<p class="muted">${L('Kunlar va vaqtni bir marta tanlang: darslar 5 hafta oldinga qoʻshiladi va oʻzi davom etadi. Istalgan darsni alohida oʻzgartirish mumkin.', 'Выберите дни и время один раз: занятия добавятся на 5 недель вперёд и дальше будут добавляться сами. Любое занятие можно изменить отдельно.', 'Pick the days and times once: lessons are added 5 weeks ahead and keep coming by themselves. You can still change any single lesson.')}</p>`}</div>`;
            body = `${next[0] ? `<div style="margin-bottom:18px">${nextCard({ ...next[0], student: s.id }, true, '')}</div>` : ''}${ttCard}<div class="card"><div class="card-h"><h3>${L('Keyingi darslar', 'Ближайшие занятия', 'Upcoming lessons')}</h3><button type="button" class="btn btn-p btn-sm" data-add-lesson>${I('calendar')}${L('Dars qoʻshish', 'Добавить занятие', 'Add a lesson')}</button></div>
              ${next.length ? capList(next, l => lessonItem(l, actions(l))) : `<p class="muted">${L('Rejalashtirilgan dars yoʻq.', 'Нет запланированных занятий.', 'No lessons planned.')}</p>`}</div>
              ${past.length ? `<div class="card" style="margin-top:18px"><div class="card-h"><h3>${L('Oʻtgan darslar', 'Прошедшие занятия', 'Past lessons')}</h3>${toMark ? `<span class="tag warn">${toMark} ${L('belgilanmagan', 'не отмечено', 'to mark')}</span>` : ''}</div><ul class="list lessons-past">${past.slice(0, 30).map(l => lessonItem(l, actions(l))).join('')}</ul></div>` : ''}`;
          }
          if (tab === 'homework') {
            const card = h => { const st = hwState(h); return `<div class="hwi hw-card"><span class="ico">${I(st === 'reviewed' ? 'check' : 'edit')}</span>
              <div><b>${esc(h.title)}</b><span class="meta">${dueText(h)}</span></div>
              <div class="hw-act">${HWTAG[st]}${st !== 'todo' ? `<button type="button" class="btn ${st === 'in' ? 'btn-p' : 'btn-s'} btn-sm" data-rv-hw="${esc(h.id)}">${st === 'in' ? L('Tekshirish', 'Проверить', 'Review') : L('Izohni oʻzgartirish', 'Изменить отзыв', 'Edit feedback')}</button>` : ''}<button type="button" class="icon-btn" data-edit-hw="${esc(h.id)}" aria-label="Edit">${I('edit')}</button><button type="button" class="icon-btn" data-del-hw="${esc(h.id)}" aria-label="Delete">${I('x')}</button></div>
              ${h.text ? `<div class="task">${pre(h.text)}</div>` : ''}${answerHtml(h)}${reviewHtml(h)}</div>`; };
            body = `<div class="toolbar"><p class="muted" style="align-self:center">${L('Vazifa ixtiyoriy: kerak boʻlsa qoʻshing.', 'Задание необязательно: добавьте, если нужно.', 'Homework is optional: add it when you need it.')}</p><div class="btn-row"><button type="button" class="btn btn-p btn-sm" data-book-hw>${I('book')}${L('Kitobdan', 'Из книги', 'From the book')}</button><button type="button" class="btn btn-s btn-sm" data-add-hw>${I('edit')}${L('Oʻz vazifangiz', 'Своё задание', 'Write your own')}</button></div></div>
              <div class="hw">${S.homework.map(card).join('') || `<div class="card muted">${L('Bu talabaga hali vazifa berilmagan.', 'Этому студенту ещё не задано заданий.', 'No homework set for this student yet.')}</div>`}</div>`;
          }
          if (tab === 'payments') {
            const PT = payTags(), P = S.payments || [], B = S.balance || [];
            const months = [...new Set(B.map(m => m.month).concat(P.map(p => p.month)))].sort().reverse();
            const TT = S.teacher;
            const tBox = isMoney
              ? `<label class="assign">${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}<select data-assign-t><option value="">${T('— Tanlanmagan', '— Не назначен', '— Not assigned')}</option>${staffList.map(t => `<option value="${esc(t.id)}"${TT && TT.id === t.id ? ' selected' : ''}>${esc(t.name || t.email)}</option>`).join('')}${TT && !staffList.some(t => t.id === TT.id) ? `<option value="${esc(TT.id)}" selected>${esc(TT.name)}</option>` : ''}</select></label>`
              : `<p class="assign-ro">${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}: <b>${TT ? esc(TT.name) : '—'}</b></p>`;
            const row = m => {
              const b = B.find(x => x.month === m), ps = P.filter(x => x.month === m).sort((x, y) => (y.pkg ? 1 : 0) - (x.pkg ? 1 : 0)), p = ps[0];
              const cell = k => { const x = b && b.parts[k]; return x ? x.unl ? `${num(x.used)} / ∞` : `${num(x.used)} / ${num(x.own + x.carry)}${x.over ? ` <span class="tag bad">+${num(x.over)}</span>` : ''}` : '—'; };
              const nth = b && b.of ? ` · ${L(`${b.part}/${b.of}-oy`, `${b.part}/${b.of} мес.`, `month ${b.part}/${b.of}`)}` : '';
              const payLine = x => `<div class="payline"><span>${x.amount ? money(x.amount) + ' ' : ''}${PT[x.status]}${x.paid || x.next ? `<br><span class="muted" style="font-size:.85rem">${[x.paid ? L('Olindi', 'Получено', 'Received') + ': ' + dayFmt(new Date(x.paid + 'T12:00:00')) : '', x.next ? L('Keyingi', 'Следующая', 'Next') + ': ' + dayFmt(new Date(x.next + 'T12:00:00')) : ''].filter(Boolean).join(' · ')}</span>` : ''}${x.note ? `<br><span class="muted" style="font-size:.85rem">${esc(x.note)}</span>` : ''}</span><span class="row-act"><button type="button" class="icon-btn" data-edit-pay="${esc(x.id)}" aria-label="Edit">${I('edit')}</button><button type="button" class="icon-btn" data-del-pay="${esc(x.id)}" aria-label="Delete">${I('x')}</button></span></div>`;
              const prepaid = !ps.length && b && b.of && b.part > 1 ? `<span class="muted" style="font-size:.85rem">${L(`${monthFmt(b.from)} toʻlovida`, `в оплате за ${monthFmt(b.from)}`, `in the ${monthFmt(b.from)} payment`)}</span>` : '';
              return `<tr><td><b>${monthFmt(m)}</b><br><span class="muted" style="font-size:.85rem">${b && b.name ? esc(b.name) + nth : (p && p.pkg ? '' : L('Paketsiz', 'Без пакета', 'No package'))}</span></td><td>${cell('teach')}</td><td>${cell('speak')}</td><td>${cell('mentor')}</td>
                ${isMoney ? `<td>${ps.map(payLine).join('') || prepaid}</td>` : ''}</tr>`;
            };
            body = `<div class="card assign-card">${tBox}</div>
              <div style="margin-top:18px">${packageCard(B, L('Shu oy', 'Этот месяц', 'This month'))}</div>
              <div class="card" style="margin-top:18px"><div class="card-h"><h3>${L('Oylar', 'Месяцы', 'Months')}</h3>${isMoney ? `<button type="button" class="btn btn-p btn-sm" data-add-pay>${I('wallet')}${L('Oy qoʻshish', 'Добавить месяц', 'Add a month')}</button>` : `<span class="muted" style="font-size:.9rem">${L('ishlatildi / jami', 'использовано / всего', 'used / total')}</span>`}</div>
                ${months.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${L('Oy', 'Месяц', 'Month')}</th><th>${KIND.teach}, ${UNIT('teach')}</th><th>${KIND.speak}, ${UNIT('speak')}</th><th>${KIND.mentor}</th>${isMoney ? `<th>${L('Toʻlov', 'Оплата', 'Payment')}</th>` : ''}</tr></thead><tbody>${months.map(row).join('')}</tbody></table></div>`
                  : `<p class="muted">${isMoney ? L('Oy qoʻshing: paket va toʻlovni tanlang.', 'Добавьте месяц: выберите пакет и оплату.', 'Add a month: choose the package and the payment.') : L('Hali paket yoʻq.', 'Пакета пока нет.', 'No package yet.')}</p>`}
                ${isMoney ? `<p class="note">${L('Talaba oʻz paketini va toʻlovlarini koʻradi. Oʻqituvchilar summalarni koʻrmaydi.', 'Студент видит свой пакет и оплаты. Преподаватели суммы не видят.', 'The student sees their package and payments. Teachers don’t see amounts.')}</p>` : ''}</div>`;
          }
          v.innerHTML = `<button type="button" class="link back" data-back>${I('arrowl')}${L('Barcha talabalar', 'Все студенты', 'All students')}</button>
            <div class="card st-head"><div class="person"><span class="avatar">${esc(initials(s.name || s.email))}</span><div><b>${esc(s.name || s.email)}</b><span>${esc([s.email, s.phone].filter(Boolean).join(' · '))}</span></div></div><div class="st-head-r">${s.manual && !s.login && (isMoney || (s.teacher && s.teacher.id === ME_ID)) ? `<button type="button" class="btn btn-p btn-sm" data-make-login>${I('user')}${L('Login yaratish', 'Создать логин', 'Create login')}</button>` : ''}${s.manual && isMoney ? `<button type="button" class="btn btn-s btn-sm" data-edit-person>${I('edit')}${L('Oʻzgartirish', 'Изменить', 'Edit')}</button><button type="button" class="btn btn-s btn-sm" data-inactive>${L('Nofaol qilish', 'Сделать неактивным', 'Make inactive')}</button>` : ''}${s.level ? `<span class="tag rose">Medical English · ${s.level.toUpperCase()}</span>` : ''}${s.manual && !s.login ? '' : `<a class="btn btn-s btn-sm" href="#messages" data-msg-to="${esc(s.id)}">${I('chat')}${L('Xabar yozish', 'Написать', 'Message')}</a>`}</div></div>
            <div class="mini-tabs" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${t}</button>`).join('')}</div>
            <div id="st-tab">${body}</div>`;
          v.querySelector('[data-back]').addEventListener('click', () => { openStudent = null; RENDER.students(v); });
          const ml = v.querySelector('[data-make-login]');
          if (ml) ml.addEventListener('click', () => loginForm(s, () => { s.login = true; draw(); }));
          const ep = v.querySelector('[data-edit-person]');
          if (ep) ep.addEventListener('click', () => personForm('student', s, P => { Object.assign(s, P); draw(); }));
          const ia = v.querySelector('[data-inactive]');
          if (ia) ia.addEventListener('click', async () => {
            if (!ia.dataset.sure) { ia.dataset.sure = '1'; ia.classList.add('sure'); ia.textContent = T('Ishonchingiz komilmi?', 'Точно?', 'Are you sure?'); setTimeout(() => { if (ia.isConnected) { delete ia.dataset.sure; ia.classList.remove('sure'); ia.textContent = T('Nofaol qilish', 'Сделать неактивным', 'Make inactive'); } }, 4000); return; }
            try { await setActive(s, false); openStudent = null; RENDER.students(v); } catch (e) { toast(errMsg(e)); }
          });
          v.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
          bindTab();
          hydrateFiles(v, s.id);
        };
        const openSpeak = async id => {
          try {
            const r = await speakApi('session', { params: { student: s.id, id } }), sc = S.speak.scenarios.find(x => x.id === r.session.scenario);
            const p = openDrawer(`${dHead(sc ? tr(sc.title) : '', esc(s.name || s.email) + ' · ' + dayFmt(new Date(r.session.started)))}${resultHtml(r.session, sc)}<details class="tx" open><summary>${L('Suhbat matni', 'Текст разговора', 'Transcript')}</summary>${transcriptHtml(r.session)}</details>`);
            p.classList.add('wide');
          } catch (e) { toast(errMsg(e)); }
        };
        const saved = (k, list) => { S[k] = list; board = null; getBoard(true).then(setCounts).catch(() => {}); draw(); };
        const formMsg = (p, err) => { const m = p.querySelector('.form-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; };
        const two = n => String(n).padStart(2, '0');
        function bindTab() {
          /* lessons */
          const lessonForm = l => {
            const d = l ? new Date(l.start) : new Date(Date.now() + 864e5);
            const p = openDrawer(`${dHead(l ? L('Darsni oʻzgartirish', 'Изменить занятие', 'Edit lesson') : L('Yangi dars', 'Новое занятие', 'New lesson'), esc(s.name || s.email))}
              <form id="lesson-form">
                <div class="row2"><label>${L('Sana', 'Дата', 'Date')}<input type="date" name="date" required value="${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}"></label>
                <label>${L('Vaqt', 'Время', 'Time')}<input type="time" name="time" required value="${l ? two(d.getHours()) + ':' + two(d.getMinutes()) : '18:00'}"></label></div>
                <div class="row2"><label>${L('Turi', 'Тип', 'Type')}<select name="kind">${['teach', 'speak', 'mentor'].map(k => `<option value="${k}"${(l ? l.kind || 'teach' : 'teach') === k ? ' selected' : ''}>${KT[k]}</option>`).join('')}</select></label>
                <label>${L('Davomiyligi', 'Длительность', 'Length')}<select name="minutes">${[30, 45, 60, 90, 120].map(m => `<option value="${m}"${(l ? l.minutes : 60) === m ? ' selected' : ''}>${m} ${T('daqiqa', 'минут', 'minutes')}</option>`).join('')}</select></label></div>
                ${isLimited ? '' : `<label>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}<select name="teacher"><option value="">${T('— Talabaning oʻqituvchisi', '— Преподаватель студента', '— The student’s teacher')}</option>${staffList.map(t => `<option value="${esc(t.id)}"${l && l.teacher && l.teacher.id === t.id ? ' selected' : ''}>${esc(t.name || t.email)}</option>`).join('')}</select></label>`}
                ${l ? `<label>${L('Natija', 'Итог', 'Outcome')}<select name="status">${[['planned', T('Rejada', 'Запланировано', 'Planned')], ['taught', T('Oʻtildi', 'Проведено', 'Taught')], ['late', T('Kech bekor / kelmadi (hisoblanadi)', 'Поздняя отмена / неявка (засчитывается)', 'Late cancel / no-show (counts)')], ['cancelled', T('24+ soat oldin bekor (hisoblanmaydi)', 'Отмена за 24+ ч (не засчитывается)', 'Cancelled 24h+ before (not counted)')]].map(([k, t]) => `<option value="${k}"${(l.status || 'planned') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
                <label>${L('Mavzu', 'Тема', 'Topic')}<input name="title" maxlength="140" value="${esc(l ? l.title : '')}" placeholder="${{ uz: 'Masalan: 5-hafta, 2-dars', ru: 'Например: Неделя 5, урок 2', en: 'e.g. Week 5, lesson 2' }[doc.lang] || ''}"></label>
                <label>${L('Dars havolasi (ixtiyoriy)', 'Ссылка на урок (необязательно)', 'Lesson link (optional)')}<input name="link" type="url" inputmode="url" value="${esc(l ? l.link : '')}" placeholder="${T('Boʻsh: oʻqituvchining xonasi', 'Пусто: комната преподавателя', 'Empty: the teacher’s room')}"></label>
                <label>${L('Izoh (ixtiyoriy)', 'Заметка (необязательно)', 'Note (optional)')}<input name="note" maxlength="500" value="${esc(l ? l.note : '')}"></label>
                <p class="form-msg"></p>
                <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
              </form>`);
            p.querySelector('form').addEventListener('submit', async e => {
              e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]');
              const start = new Date(`${f.date.value}T${f.time.value}`);
              if (isNaN(start)) return formMsg(p, {});
              btn.disabled = true;
              try { const r = await api('lesson-save', { body: { student: s.id, lesson: { id: l && l.id, start: start.toISOString(), minutes: +f.minutes.value, kind: f.kind.value, ...(f.status ? { status: f.status.value } : {}), ...(f.teacher && f.teacher.value ? { teacher: (t => ({ id: t.id, name: t.name || t.email }))(staffList.find(t => t.id === f.teacher.value)) } : {}), title: f.title.value, link: f.link.value.trim(), note: f.note.value } } }); closeDrawer(); saved('schedule', r.schedule); toast(L('Dars saqlandi.', 'Занятие сохранено.', 'Lesson saved.')); }
              catch (err) { formMsg(p, err); btn.disabled = false; }
            });
          };
          const q = sel => v.querySelectorAll(sel);
          q('[data-msg-to]').forEach(b => b.addEventListener('click', () => { chatStudent = b.dataset.msgTo; rendered.messages = false; }));
          q('[data-add-lesson]').forEach(b => b.addEventListener('click', () => lessonForm(null)));
          q('[data-edit-lesson]').forEach(b => b.addEventListener('click', () => lessonForm(S.schedule.find(x => x.id === b.dataset.editLesson))));
          q('[data-mark]').forEach(b => b.addEventListener('click', async () => {
            const [id, status] = b.dataset.mark.split('|'); b.disabled = true;
            try { const r = await api('lesson-mark', { body: { student: s.id, id, status } }); S.balance = (await api('student', { params: { id: s.id } })).balance; saved('schedule', r.schedule); }
            catch (e) { b.disabled = false; toast(errMsg(e)); }
          }));
          q('[data-assign-t]').forEach(sel => sel.addEventListener('change', async () => {
            const t = staffList.find(x => x.id === sel.value);
            try { const r = await api('assign', { body: { student: s.id, teacher: t ? { id: t.id, name: t.name || t.email } : null } }); S.teacher = r.teacher; crmCache = {}; toast(t ? L('Oʻqituvchi tayinlandi.', 'Преподаватель назначен.', 'Teacher assigned.') : L('Oʻqituvchi olib tashlandi.', 'Преподаватель снят.', 'Teacher removed.')); }
            catch (e) { toast(errMsg(e)); }
          }));
          q('[data-del-lesson]').forEach(b => b.addEventListener('click', async () => {
            if (!confirmTwice(b)) return;
            try { const r = await api('lesson-delete', { body: { student: s.id, id: b.dataset.delLesson } }); saved('schedule', r.schedule); } catch (e) { toast(errMsg(e)); }
          }));
          /* weekly timetable */
          const ttApply = async (tt, month, teacherId) => {
            const g = ttMonth(tt, month), t = teacherId ? staffList.find(x => x.id === teacherId) : null;
            const r = await api('timetable-apply', { body: { student: s.id, timetable: tt, lessons: g.lessons, from: g.from, to: g.to, ...(t ? { teacher: { id: t.id, name: t.name || t.email } } : {}) } });
            S.timetable = r.timetable; crmCache = {};
            const net = r.made - (r.removed || 0);
            toast(net > 0 ? L(`${net} ta dars qoʻshildi.`, `Добавлено занятий: ${net}.`, `${net} lessons added.`)
              : net < 0 ? L(`Jadval yangilandi: ${-net} ta dars olib tashlandi.`, `Расписание обновлено: убрано занятий: ${-net}.`, `Timetable updated: ${-net} lessons removed.`)
              : r.made ? L('Darslar jadvalga moslandi.', 'Занятия обновлены по расписанию.', 'Lessons updated to the timetable.')
              : L('Yangi dars yoʻq: bu oy uchun darslar allaqachon bor.', 'Новых занятий нет: на этот месяц они уже есть.', 'No new lessons: this month’s lessons are already there.'));
            saved('schedule', r.schedule);
          };
          const ttForm = () => {
            const cur = S.timetable && S.timetable.slots && S.timetable.slots.length ? S.timetable : { slots: [{ day: 1, time: '18:00', minutes: 60, kind: 'teach' }, { day: 3, time: '18:00', minutes: 60, kind: 'teach' }], tz: 'Asia/Tashkent' };
            const row = x => `<div class="tt-row"><select name="day" aria-label="Day">${[1, 2, 3, 4, 5, 6, 7].map(d => `<option value="${d}"${+x.day === d ? ' selected' : ''}>${DFULL[d]}</option>`).join('')}</select>
              <input type="time" name="time" value="${esc(x.time)}" required aria-label="Time">
              <select name="minutes" aria-label="Length">${[30, 45, 60, 90, 120].map(m => `<option value="${m}"${+x.minutes === m ? ' selected' : ''}>${m} ${T('daq', 'мин', 'min')}</option>`).join('')}</select>
              <select name="kind" aria-label="Type">${['teach', 'speak', 'mentor'].map(k => `<option value="${k}"${x.kind === k ? ' selected' : ''}>${KT[k]}</option>`).join('')}</select>
              <button type="button" class="icon-btn" data-tt-del aria-label="Remove">${I('x')}</button></div>`;
            const p = openDrawer(`${dHead(L('Haftalik jadval', 'Расписание на неделю', 'Weekly timetable'), esc(s.name || s.email))}
              <form id="tt-form">
                <div class="tt-rows">${cur.slots.map(row).join('')}</div>
                <button type="button" class="btn btn-s btn-sm" data-tt-add style="margin:4px 0 16px">${I('calendar')}${L('Kun qoʻshish', 'Добавить день', 'Add a day')}</button>
                <div><label>${L('Vaqt zonasi', 'Часовой пояс', 'Time zone')}<select name="tz">${TZS.map(z => `<option value="${esc(z)}"${z === (cur.tz || 'Asia/Tashkent') ? ' selected' : ''}>${esc(tzName(z))}</option>`).join('')}</select></label>
                </div>
                ${isLimited ? '' : `<label>${L('Oʻqituvchi', 'Преподаватель', 'Teacher')}<select name="teacher"><option value="">${T('— Talabaning oʻqituvchisi', '— Преподаватель студента', '— The student’s teacher')}</option>${staffList.map(t => `<option value="${esc(t.id)}"${cur.teacher && cur.teacher.id === t.id ? ' selected' : ''}>${esc(t.name || t.email)}</option>`).join('')}</select></label>`}
                <p class="note" style="margin:4px 0 14px">${L('Darslar 5 hafta oldinga qoʻshiladi va oʻzi davom etadi. Belgilangan yoki qoʻlda oʻzgartirilgan darslar oʻz holicha qoladi.', 'Занятия добавляются на 5 недель вперёд и дальше продолжаются сами. Отмеченные или изменённые вручную занятия остаются как есть.', 'Lessons are added 5 weeks ahead and keep coming by themselves. Lessons already marked or changed by hand stay as they are.')}</p>
                <p class="form-msg"></p>
                <button class="btn btn-p" type="submit">${I('check')}${L('Haftalik vaqtni saqlash', 'Сохранить время', 'Save weekly times')}</button>
              </form>`);
            const rows = p.querySelector('.tt-rows');
            const bindDel = () => rows.querySelectorAll('[data-tt-del]').forEach(b => { b.onclick = () => { b.closest('.tt-row').remove(); }; });
            bindDel();
            p.querySelector('[data-tt-add]').addEventListener('click', () => { if (rows.children.length >= 14) return; const last = rows.lastElementChild; rows.insertAdjacentHTML('beforeend', row({ day: last ? Math.min(7, +last.querySelector('[name=day]').value + 2) : 1, time: last ? last.querySelector('[name=time]').value : '18:00', minutes: 60, kind: 'teach' })); bindDel(); });
            p.querySelector('form').addEventListener('submit', async e => {
              e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]');
              const slots = [...rows.querySelectorAll('.tt-row')].map(r => ({ day: +r.querySelector('[name=day]').value, time: r.querySelector('[name=time]').value, minutes: +r.querySelector('[name=minutes]').value, kind: r.querySelector('[name=kind]').value })).filter(x => /^\d\d:\d\d$/.test(x.time));
              btn.disabled = true;
              try { await ttApply({ slots, tz: f.tz.value }, curMonthLocal(), f.teacher ? f.teacher.value : ''); closeDrawer(); }
              catch (err) { formMsg(p, err); btn.disabled = false; }
            });
          };
          q('[data-tt-edit]').forEach(b => b.addEventListener('click', ttForm));
          q('[data-tt-next]').forEach(b => b.addEventListener('click', async () => {
            b.disabled = true;
            try { await ttApply(S.timetable, nextMonthKey(), S.timetable.teacher ? S.timetable.teacher.id : ''); } catch (e) { b.disabled = false; toast(errMsg(e)); }
          }));
          /* homework */
          const hwForm = h => {
            const p = openDrawer(`${dHead(h ? L('Vazifani oʻzgartirish', 'Изменить задание', 'Edit homework') : L('Yangi vazifa', 'Новое задание', 'New homework'), esc(s.name || s.email))}
              <form id="hw-form">
                <label>${L('Sarlavha', 'Название', 'Title')}<input name="title" required maxlength="140" value="${esc(h ? h.title : '')}"></label>
                <label>${L('Vazifa matni', 'Текст задания', 'Instructions')}<textarea name="text" maxlength="6000">${esc(h ? h.text : '')}</textarea></label>
                <label>${L('Muddat (ixtiyoriy)', 'Срок (необязательно)', 'Due date (optional)')}<input type="date" name="due" value="${esc(h ? h.due : '')}"></label>
                <p class="form-msg"></p>
                <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
              </form>`);
            p.querySelector('form').addEventListener('submit', async e => {
              e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]');
              if (!f.title.value.trim()) { f.title.focus(); return; }
              btn.disabled = true;
              try { const r = await api('hw-save', { body: { student: s.id, homework: { id: h && h.id, title: f.title.value, text: f.text.value, due: f.due.value } } }); closeDrawer(); saved('homework', r.homework); toast(L('Vazifa saqlandi. Talaba uni koʻradi.', 'Задание сохранено. Студент его увидит.', 'Homework saved. The student can see it now.')); }
              catch (err) { formMsg(p, err); btn.disabled = false; }
            });
          };
          q('[data-add-hw]').forEach(b => b.addEventListener('click', () => hwForm(null)));
          /* one-click homework from the book: the lesson's task, plus a reminder to take its check */
          q('[data-book-hw]').forEach(b => b.addEventListener('click', async () => {
            const slv = s.level || 'b1';
            let B; try { B = S.book && !S.book.error ? S.book : (S.book = await bookLessons(slv)); } catch (e) { toast(errMsg(e)); return; }
            const has = n => S.homework.some(h => h.book === `${slv}-${n}`);
            const item = l => `<li class="bk-l"><div><b>${L(`${l.n}-dars`, `Урок ${l.n}`, `Lesson ${l.n}`)} · ${esc(l.title)}</b><span>${esc(l.hw)}</span></div>
              <button type="button" class="btn ${has(l.n) ? 'btn-s' : 'btn-p'} btn-sm" data-assign="${l.n}"${has(l.n) ? ' disabled' : ''}>${has(l.n) ? I('check') + L('Berilgan', 'Задано', 'Set') : L('Berish', 'Задать', 'Set')}</button></li>`;
            const weeks = [...new Set(B.lessons.map(l => l.week))];
            const p = openDrawer(`${dHead(L('Kitobdan vazifa', 'Задание из книги', 'Homework from the book'), esc(s.name || s.email) + ' · ' + slv.toUpperCase())}
              <p class="muted" style="margin-bottom:14px">${L('Har bir dars uchun kitobdagi vazifa. “Berish” bosilsa, talaba uni darhol koʻradi.', 'Задание из книги для каждого урока. Нажмите «Задать», и студент сразу его увидит.', 'The book’s homework for every lesson. Press “Set” and the student sees it straight away.')}</p>
              ${weeks.map(w => `<h4 class="bk-w">${L(`${w}-hafta`, `Неделя ${w}`, `Week ${w}`)}</h4><ul class="bk-list">${B.lessons.filter(l => l.week === w).map(item).join('')}</ul>`).join('')}`);
            p.classList.add('wide');
            const next = B.lessons.find(l => !has(l.n)); const nb = next && p.querySelector(`[data-assign="${next.n}"]`); if (nb) setTimeout(() => nb.scrollIntoView({ block: 'center' }), 50);
            p.querySelectorAll('[data-assign]').forEach(btn => btn.addEventListener('click', async () => {
              const l = B.lessons.find(x => x.n === +btn.dataset.assign); btn.disabled = true;
              const lines = [l.hw];
              if (l.units.length) lines.push('Grammar: ' + l.units.map(u => `Unit ${u.n} · ${u.title}`).join('; ') + ' (Grammar Handbook).');
              lines.push(`Then take the Lesson ${l.n} check on your Course page (${l.q.length} questions).`);
              try { const r = await api('hw-save', { body: { student: s.id, homework: { title: `Lesson ${l.n} · ${l.title}`, text: lines.join('\n\n'), due: '', book: `${slv}-${l.n}` } } });
                S.homework = r.homework; btn.className = 'btn btn-s btn-sm'; btn.innerHTML = I('check') + L('Berilgan', 'Задано', 'Set'); board = null; draw(); toast(L('Vazifa berildi.', 'Задание отправлено.', 'Homework set.')); }
              catch (e) { btn.disabled = false; toast(errMsg(e)); }
            }));
          }));
          q('[data-edit-hw]').forEach(b => b.addEventListener('click', () => hwForm(S.homework.find(x => x.id === b.dataset.editHw))));
          q('[data-del-hw]').forEach(b => b.addEventListener('click', async () => {
            if (!confirmTwice(b)) return;
            try { const r = await api('hw-delete', { body: { student: s.id, id: b.dataset.delHw } }); saved('homework', r.homework); } catch (e) { toast(errMsg(e)); }
          }));
          q('[data-rv-hw]').forEach(b => b.addEventListener('click', () => reviewDrawer(s.id, S.homework.find(x => x.id === b.dataset.rvHw), list => saved('homework', list))));
          q('[data-sp]').forEach(b => b.addEventListener('click', () => openSpeak(b.dataset.sp)));
          /* payments (admin) */
          const payForm = pm => {
            const now = new Date();
            const p = openDrawer(`${dHead(pm ? L('Toʻlovni oʻzgartirish', 'Изменить оплату', 'Edit payment') : L('Yangi oy', 'Новый месяц', 'New month'), esc(s.name || s.email))}
              <form id="pay-form">
                <label>${L('Paket', 'Пакет', 'Package')}<select name="pkg"><option value="">${T('— Paketsiz (faqat toʻlov)', '— Без пакета (только оплата)', '— No package (payment only)')}</option>${(S.packages || []).map(x => `<option value="${esc(x.id)}" data-price="${x.price || ''}"${pm ? (pm.pkg === x.id ? ' selected' : '') : ''}>${esc(x.name)}${x.price ? ' · ' + money(x.price) : ''}${(x.months || 1) > 1 ? ' · ' + T(`${x.months} oy`, `${x.months} мес.`, `${x.months} months`) : ''}</option>`).join('')}</select></label>
                <p class="note pay-cover" hidden></p>
                <div class="row2"><label><span class="pay-mlabel">${L('Oy', 'Месяц', 'Month')}</span><input type="month" name="month" required value="${esc(pm ? pm.month : now.getFullYear() + '-' + two(now.getMonth() + 1))}"></label>
                <label>${L('Summa (USD)', 'Сумма (USD)', 'Amount (USD)')}<input type="number" name="amount" min="0" step="0.01" value="${pm ? pm.amount : ''}"></label></div>
                <label>${L('Holat', 'Статус', 'Status')}<select name="status">${[['paid', T('Toʻlangan', 'Оплачено', 'Paid')], ['partial', T('Qisman toʻlangan', 'Оплачено частично', 'Partly paid')], ['due', T('Kutilmoqda', 'Ожидается', 'Due')], ['overdue', T('Muddati oʻtgan', 'Просрочено', 'Overdue')]].map(([k, t]) => `<option value="${k}"${(pm ? pm.status : 'due') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
                <div class="row2"><label>${L('Toʻlov olingan sana', 'Дата получения оплаты', 'Payment received on')}<input type="date" name="paid" value="${esc(pm ? pm.paid || '' : '')}"></label>
                <label>${L('Keyingi toʻlov sanasi', 'Дата следующей оплаты', 'Next payment due')}<input type="date" name="next" value="${esc(pm ? pm.next || '' : '')}"></label></div>
                <label>${L('Izoh (ixtiyoriy)', 'Заметка (необязательно)', 'Note (optional)')}<input name="note" maxlength="300" value="${esc(pm ? pm.note : '')}"></label>
                <p class="form-msg"></p>
                <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save')}</button>
              </form>`);
            const pf = p.querySelector('form');
            /* the next payment date follows the received date: the same day, one month later (or after the package's months) */
            const dueAfter = (d, n) => { const [y, m, dd] = d.split('-').map(Number), last = new Date(y, m - 1 + n + 1, 0).getDate(); return `${new Date(y, m - 1 + n, 1).getFullYear()}-${two(new Date(y, m - 1 + n, 1).getMonth() + 1)}-${two(Math.min(dd, last))}`; };
            let autoNext = !pf.next.value;
            const fillNext = () => { if (!autoNext || !/^\d{4}-\d{2}-\d{2}$/.test(pf.paid.value)) return; const P = (S.packages || []).find(x => x.id === pf.pkg.value); pf.next.value = dueAfter(pf.paid.value, P ? (P.months || 1) : 1); };
            pf.paid.addEventListener('input', fillNext); pf.next.addEventListener('input', () => { autoNext = !pf.next.value; });
            pf.status.addEventListener('change', () => { if (pf.status.value === 'paid' && !pf.paid.value) { const d = new Date(); pf.paid.value = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; fillNext(); } });
            const cover = () => {                       // a package of several months: say which months it covers
              const P = (S.packages || []).find(x => x.id === pf.pkg.value), n = P ? (P.months || 1) : 1, note = p.querySelector('.pay-cover'), m = pf.month.value;
              p.querySelector('.pay-mlabel').innerHTML = n > 1 ? L('Birinchi oy', 'Первый месяц', 'First month') : L('Oy', 'Месяц', 'Month');
              if (n > 1 && /^\d{4}-\d{2}$/.test(m)) { const [y, mo] = m.split('-').map(Number), t = y * 12 + mo - 1 + n - 1, last = `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; note.innerHTML = L(`Bitta toʻlov ${n} oyni qoplaydi: ${monthFmt(m)} – ${monthFmt(last)}.`, `Одна оплата на ${n} мес.: ${monthFmt(m)} – ${monthFmt(last)}.`, `One payment covers ${n} months: ${monthFmt(m)} – ${monthFmt(last)}.`); note.hidden = false; }
              else note.hidden = true;
            };
            cover(); pf.month.addEventListener('input', cover);
            pf.pkg.addEventListener('change', () => { const o = pf.pkg.selectedOptions[0]; if (o && o.dataset.price && (!pf.amount.value || [...pf.pkg.options].some(x => x.dataset.price === pf.amount.value))) pf.amount.value = o.dataset.price; cover(); fillNext(); });
            pf.addEventListener('submit', async e => {
              e.preventDefault(); const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true;
              try { const r = await api('pay-save', { body: { student: s.id, payment: { id: pm && pm.id, pkg: f.pkg.value, month: f.month.value, amount: f.amount.value, status: f.status.value, note: f.note.value, paid: f.paid.value, next: f.next.value } } }); S.balance = (await api('student', { params: { id: s.id } })).balance; crmCache = {}; closeDrawer(); saved('payments', r.payments); toast(L('Toʻlov saqlandi.', 'Оплата сохранена.', 'Payment saved.')); }
              catch (err) { formMsg(p, err); btn.disabled = false; }
            });
          };
          q('[data-add-pay]').forEach(b => b.addEventListener('click', () => payForm(null)));
          q('[data-edit-pay]').forEach(b => b.addEventListener('click', () => payForm(S.payments.find(x => x.id === b.dataset.editPay))));
          q('[data-del-pay]').forEach(b => b.addEventListener('click', async () => {
            if (!confirmTwice(b)) return;
            try { const r = await api('pay-delete', { body: { student: s.id, id: b.dataset.delPay } }); saved('payments', r.payments); } catch (e) { toast(errMsg(e)); }
          }));
        }
        draw();
      }
      /* delete needs a second tap: no browser pop-ups */
      function confirmTwice(b) {
        if (b.dataset.sure) return true;
        b.dataset.sure = '1'; b.classList.add('sure'); b.innerHTML = `${I('x')}<span>${L('Oʻchirish?', 'Удалить?', 'Delete?')}</span>`;
        setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.classList.remove('sure'); b.innerHTML = I('x'); } }, 3500);
        return false;
      }

      RENDER.course = v => renderCourse(v, { level: (last && last.level) || level || 'b1', edition: (last && last.edition) || 'teacher' });
    }

    /* ---------------- CLINIC BOOKINGS (admin / clinic) ---------------- */
    if (page === 'teacher' && isClinic) {
      const clinicApi = (action, o = {}) => api(action, { ...o, path: '/api/clinic' });
      const CN = { whatsapp: 'WhatsApp', telegram: 'Telegram', zoom: 'Zoom', teams: 'Teams' };
      const COND = { t1: L('1-tip diabet', 'Диабет 1 типа', 'Type 1'), t2: L('2-tip diabet', 'Диабет 2 типа', 'Type 2'), pre: L('Prediabet', 'Преддиабет', 'Prediabetes'), preg: L('Homiladorlikda', 'При беременности', 'In pregnancy'), unsure: L('Bilmaydi', 'Не знает', 'Not sure') };
      const ST = { booked: `<span class="tag warn">${L('Yangi', 'Новая', 'New')}</span>`, confirmed: `<span class="tag">${I('check')}${L('Tasdiqlangan', 'Подтверждена', 'Confirmed')}</span>`, done: `<span class="tag grey">${L('Oʻtkazildi', 'Проведена', 'Done')}</span>`, cancelled: `<span class="tag bad">${L('Bekor qilindi', 'Отменена', 'Cancelled')}</span>` };
      const myTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } })();
      let B = null, SET = null, tab = 'upcoming';
      const contactLink = b => {
        const d = (b.contactDetail || '').trim(), num = (d.replace(/\D/g, '').length >= 7 ? d : b.phone).replace(/\D/g, '');
        if (b.contact === 'whatsapp') return `https://wa.me/${num}`;
        if (b.contact === 'telegram') return /^@?[A-Za-z][\w]{3,}$/.test(d) ? `https://t.me/${d.replace(/^@/, '')}` : `https://t.me/+${num}`;
        return d ? `mailto:${d}` : `tel:${b.phone}`;
      };
      const setCount = () => document.querySelectorAll('[data-book-count]').forEach(c => { const n = B ? B.filter(b => b.status === 'booked' && Date.parse(b.start) > Date.now()).length : 0; c.textContent = n; c.hidden = !n; });
      const loadB = async () => { const r = await clinicApi('bookings'); B = r.bookings; setCount(); return B; };
      loadB().catch(() => {});
      const tTime = (s, tz) => new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(tz ? { timeZone: tz } : {}) });
      const two = n => String(n).padStart(2, '0');
      /* Start / Finish consultation: the clinic's permanent video link opens from 15 minutes before until an hour after the end */
      const room = () => (SET && SET.room) || '';
      const isOpen = b => { const s = Date.parse(b.start), e = s + (b.minutes || 45) * 60000, n = Date.now(); return n >= s - 15 * 60000 && n <= e + 60 * 60000; };
      const consultBtns = (b, big) => {
        if (!['booked', 'confirmed'].includes(b.status)) return '';
        const sz = big ? '' : ' btn-sm', url = room();
        if (b.started) return `${url ? `<a class="btn btn-s${sz}" href="${esc(url)}" target="_blank" rel="noopener">${I('video')}${L('Konsultatsiyaga qaytish', 'Вернуться к консультации', 'Back to consultation')}</a>` : ''}<button type="button" class="btn btn-p${sz}" data-cfinish="${esc(b.id)}">${I('check')}${L('Konsultatsiyani tugatish', 'Завершить консультацию', 'Finish consultation')}</button>`;
        if (!isOpen(b)) return '';
        if (!url) return `<span class="tag warn">${L('Klinika havolasi yoʻq', 'Нет ссылки клиники', 'No clinic link yet')}</span>`;
        return `<a class="btn btn-p${sz}" href="${esc(url)}" target="_blank" rel="noopener" data-cstart="${esc(b.id)}">${I('video')}${L('Konsultatsiyani boshlash', 'Начать консультацию', 'Start consultation')}</a>`;
      };
      document.addEventListener('click', async e => {
        const st = e.target.closest('[data-cstart]'), fin = e.target.closest('[data-cfinish]');
        if (!st && !fin) return;
        e.stopPropagation();
        const id = st ? st.dataset.cstart : fin.dataset.cfinish, inDrawer = !!e.target.closest('.drawer');
        if (fin) fin.disabled = true;
        try {
          const r = st ? await clinicApi('start', { body: { id } }) : await clinicApi('update', { body: { id, status: 'done' } });
          const i = B.findIndex(x => x.id === id); if (i >= 0) B[i] = r.booking; setCount();
          if (fin) toast(L('Konsultatsiya tugadi va “Oʻtkazildi” deb belgilandi.', 'Консультация завершена и отмечена как проведённая.', 'Consultation finished and marked as done.'));
          const v = document.getElementById('view-bookings');
          if (v) { rendered.bookings = false; RENDER.bookings(v); if (inDrawer) detail(r.booking, v); }
        } catch (err) { if (fin) fin.disabled = false; toast(errMsg(err)); }
      }, true);

      function detail(b, v) {
        const d = new Date(b.start);
        const p = openDrawer(`${dHead(esc(b.name), `${dayFmt(d)} · ${tTime(b.start)}${SET && myTz !== SET.tz ? ` (${L('Toshkent', 'Ташкент', 'Tashkent')} ${tTime(b.start, SET.tz)})` : ''}`)}
          <div class="bk-d">
            <p>${ST[b.status]}</p>
            <dl class="kv">
              <dt>${L('Telefon', 'Телефон', 'Phone')}</dt><dd><a class="link" href="tel:${esc(b.phone)}">${esc(b.phone)}</a></dd>
              ${b.email ? `<dt>Email</dt><dd><a class="link" href="mailto:${esc(b.email)}">${esc(b.email)}</a></dd>` : ''}
              <dt>${L('Aloqa', 'Связь', 'Contact via')}</dt><dd><a class="btn btn-s btn-sm" href="${esc(contactLink(b))}" target="_blank" rel="noopener">${I('chat')}${CN[b.contact]}${b.contactDetail && b.contactDetail !== b.email ? ' · ' + esc(b.contactDetail) : ''}</a></dd>
              ${b.forWhom === 'family' ? `<dt>${L('Kim uchun', 'Для кого', 'For')}</dt><dd>${L('Oila aʼzosi', 'Член семьи', 'A family member')}</dd>` : ''}
              ${b.condition ? `<dt>${L('Holat', 'Ситуация', 'Situation')}</dt><dd>${COND[b.condition] || '—'}</dd>` : ''}
              <dt>${L('Til', 'Язык', 'Language')}</dt><dd>${esc((b.lang || '').toUpperCase())}</dd>
              <dt>${L('Yozildi', 'Записан', 'Booked')}</dt><dd>${dayFmt(new Date(b.created))}</dd>
            </dl>
            ${b.note ? `<p class="lbl">${L('Bemor izohi', 'Комментарий пациента', 'Patient’s note')}</p><div class="task">${pre(b.note)}</div>` : ''}
            ${consultBtns(b, true) ? `<div class="bk-act">${consultBtns(b, true)}</div>` : ''}
            ${room() && ['booked', 'confirmed'].includes(b.status) ? `<p class="muted" style="margin:10px 0 0">${L('Bemorga shu havolani yuboring:', 'Отправьте пациенту эту ссылку:', 'Send the patient this link:')} <button type="button" class="link" data-copy-room>${esc(room().replace(/^https:\/\//, ''))}</button></p>` : ''}
            <div class="bk-act">
              ${b.status === 'booked' ? `<button type="button" class="btn btn-p btn-sm" data-st="confirmed">${I('check')}${L('Tasdiqlash', 'Подтвердить', 'Confirm')}</button>` : ''}
              ${['booked', 'confirmed'].includes(b.status) ? `<button type="button" class="btn btn-s btn-sm" data-st="done">${L('Oʻtkazildi', 'Проведена', 'Mark done')}</button><button type="button" class="btn btn-s btn-sm" data-move>${I('calendar')}${L('Koʻchirish', 'Перенести', 'Move')}</button><button type="button" class="btn btn-s btn-sm danger" data-st="cancelled">${I('x')}${L('Bekor qilish', 'Отменить', 'Cancel')}</button>` : ''}
              ${b.status === 'cancelled' ? `<button type="button" class="btn btn-s btn-sm" data-st="booked">${L('Tiklash', 'Восстановить', 'Restore')}</button>` : ''}
            </div>
            <form id="move-form" hidden><div class="row2"><label>${L('Yangi sana', 'Новая дата', 'New date')}<input type="date" name="date" required value="${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}"></label><label>${L('Vaqt (sizning vaqtingiz)', 'Время (ваше)', 'Time (your time)')}<input type="time" name="time" required value="${two(d.getHours())}:${two(d.getMinutes())}"></label></div><button class="btn btn-p btn-sm" type="submit">${L('Koʻchirish', 'Перенести', 'Move')}</button></form>
            <form id="note-form"><label>${L('Ichki izoh (bemor koʻrmaydi)', 'Внутренняя заметка (пациент не видит)', 'Staff note (patient doesn’t see it)')}<textarea name="note" maxlength="2000">${esc(b.staffNote || '')}</textarea></label><button class="btn btn-s btn-sm" type="submit">${L('Saqlash', 'Сохранить', 'Save note')}</button></form>
            <p class="form-msg" id="bk-msg"></p>
          </div>`);
        const m = p.querySelector('#bk-msg'), sayE = e => { m.innerHTML = e && e.code === 'slot_gone' ? L('Bu vaqt band.', 'Это время занято.', 'That time is taken.') : errMsg(e); m.className = 'form-msg err'; };
        const upd = async body => { const r = await clinicApi('update', { body: { id: b.id, ...body } }); const i = B.findIndex(x => x.id === b.id); B[i] = r.booking; setCount(); rendered.bookings = false; RENDER.bookings(v); return r.booking; };
        p.querySelectorAll('[data-st]').forEach(x => x.addEventListener('click', async () => {
          if (x.dataset.st === 'cancelled' && !x.dataset.sure) { x.dataset.sure = 1; x.innerHTML = `${I('x')}${L('Ha, bekor qilish', 'Да, отменить', 'Yes, cancel')}`; return; }
          try { const nb = await upd({ status: x.dataset.st }); detail(nb, v); toast(L('Saqlandi.', 'Сохранено.', 'Saved.')); } catch (e) { sayE(e); }
        }));
        p.querySelectorAll('[data-copy-room]').forEach(x => x.addEventListener('click', async () => { try { await navigator.clipboard.writeText(room()); toast(L('Havola nusxalandi.', 'Ссылка скопирована.', 'Link copied.')); } catch (e) { toast(esc(room())); } }));
        const mf = p.querySelector('#move-form');
        p.querySelectorAll('[data-move]').forEach(x => x.addEventListener('click', () => { mf.hidden = false; mf.date.focus(); }));
        mf.addEventListener('submit', async e => { e.preventDefault(); const t = new Date(`${mf.date.value}T${mf.time.value}`); if (isNaN(t)) return; try { const nb = await upd({ start: t.toISOString() }); detail(nb, v); toast(L('Koʻchirildi. Bemorga xabar bering.', 'Перенесено. Сообщите пациенту.', 'Moved. Let the patient know.')); } catch (err) { sayE(err); } });
        p.querySelector('#note-form').addEventListener('submit', async e => { e.preventDefault(); try { await upd({ staffNote: e.target.note.value }); toast(L('Izoh saqlandi.', 'Заметка сохранена.', 'Note saved.')); } catch (err) { sayE(err); } });
      }

      RENDER.bookings = async v => {
        v.innerHTML = loading;
        try { await Promise.all([loadB(), clinicApi('settings').then(r => { SET = r.settings; })]); } catch (e) { v.innerHTML = failed(e); return; }
        const now = Date.now(), up = B.filter(b => Date.parse(b.start) + b.minutes * 60000 > now && !['cancelled', 'done'].includes(b.status)), past = B.filter(b => !up.includes(b)).reverse();
        const today = new Date().toDateString(), weekEnd = now + 7 * 864e5;
        const row = b => { const d = new Date(b.start); return `<li class="click" data-bk="${esc(b.id)}" tabindex="0">${dateBlock(d)}<div class="what"><b>${tTime(b.start)} · ${esc(b.name)}</b><span>${CN[b.contact]} · ${esc(b.phone)}${b.forWhom === 'family' ? ' · ' + L('oila aʼzosi', 'член семьи', 'family member') : ''}${b.condition ? ' · ' + (COND[b.condition] || '') : ''}</span></div>${consultBtns(b) ? `<div class="row-act">${consultBtns(b)}</div>` : ST[b.status]}</li>`; };
        const tabs = [['upcoming', L('Kelgusi', 'Предстоящие', 'Upcoming') + ` · ${up.length}`], ['past', L('Oʻtgan va bekor qilingan', 'Прошедшие и отменённые', 'Past and cancelled')], ['hours', L('Ish vaqti', 'Часы работы', 'Working hours')]];
        let body = '';
        const noRoom = !room() ? `<div class="card" style="margin-bottom:14px"><p class="muted" style="margin:0">${L('Klinikaning Google Meet havolasini “Ish vaqti” boʻlimida qoʻying: “Konsultatsiyani boshlash” shu havolani ochadi.', 'Добавьте ссылку Google Meet клиники в разделе «Часы работы»: «Начать консультацию» откроет её.', 'Add the clinic’s Google Meet link under “Working hours”. “Start consultation” opens it.')}</p></div>` : '';
        if (tab === 'upcoming') body = noRoom + (up.length ? `<div class="card"><ul class="list">${up.map(row).join('')}</ul></div>` : `<div class="card"><h3>${L('Hozircha yozilishlar yoʻq', 'Пока нет записей', 'No bookings yet')}</h3><p class="muted" style="margin-top:8px">${L('Bemorlar “Konsultatsiyaga yozilish” sahifasida vaqt tanlaganda shu yerda koʻrinadi.', 'Записи появятся здесь, когда пациенты выберут время на странице записи.', 'Bookings appear here when patients pick a time on the booking page.')} <a class="link" href="book.html" target="_blank">book.html</a></p></div>`);
        if (tab === 'past') body = past.length ? `<div class="card"><ul class="list">${past.slice(0, 100).map(row).join('')}</ul></div>` : `<div class="card muted">${L('Hali yoʻq.', 'Пока нет.', 'Nothing yet.')}</div>`;
        if (tab === 'hours') {
          const hhmm = cur => { const o = []; for (let m = 0; m < 1440; m += 30) o.push(`${String(m / 60 | 0).padStart(2, '0')}:${m % 60 ? '30' : '00'}`); if (!o.includes(cur)) o.push(cur); return o.sort().map(t => `<option${t === cur ? ' selected' : ''}>${t}</option>`).join(''); };
          const DN = [[1, L('Dushanba', 'Понедельник', 'Monday')], [2, L('Seshanba', 'Вторник', 'Tuesday')], [3, L('Chorshanba', 'Среда', 'Wednesday')], [4, L('Payshanba', 'Четверг', 'Thursday')], [5, L('Juma', 'Пятница', 'Friday')], [6, L('Shanba', 'Суббота', 'Saturday')], [7, L('Yakshanba', 'Воскресенье', 'Sunday')]];
          body = `<form class="card hours" id="hours-form">
            <p class="muted">${L(`Barcha vaqtlar: ${esc(tzNameIn(SET.tz, 'uz'))} vaqti.`, `Всё время: ${esc(tzNameIn(SET.tz, 'ru'))}.`, `All times are ${esc(tzNameIn(SET.tz, 'en'))} time.`)}</p>
            <div class="hours-grid">${DN.map(([n, t]) => { const r = (SET.week[n] || [])[0]; return `<div class="hrow"><label class="check"><input type="checkbox" name="on${n}" ${r ? 'checked' : ''}><span>${t}</span></label><select name="from${n}" aria-label="From">${hhmm(r ? r[0] : '10:00')}</select><span class="muted">–</span><select name="to${n}" aria-label="To">${hhmm(r ? r[1] : '17:00')}</select></div>`; }).join('')}</div>
            <div class="row2"><label>${L('Konsultatsiya davomiyligi', 'Длительность консультации', 'Consultation length')}<select name="minutes">${[30, 45, 60, 90].map(m => `<option value="${m}"${SET.minutes === m ? ' selected' : ''}>${m} min</option>`).join('')}</select></label>
            <label>${L('Oraliq tanaffus', 'Перерыв между', 'Break between')}<select name="gap">${[0, 5, 10, 15, 30].map(m => `<option value="${m}"${SET.gap === m ? ' selected' : ''}>${m} min</option>`).join('')}</select></label></div>
            <div class="row2"><label>${L('Kamida necha soat oldin yozilish', 'Запись минимум за (часов)', 'Book at least (hours ahead)')}<input type="number" name="notice" min="0" max="72" value="${SET.noticeHours}"></label>
            <label>${L('Necha kun oldinga koʻrsatish', 'Показывать дней вперёд', 'Show days ahead')}<input type="number" name="horizon" min="7" max="60" value="${SET.horizonDays}"></label></div>
            <label>${L('Konsultatsiya havolasi (Google Meet, doimiy)', 'Ссылка на консультацию (Google Meet, постоянная)', 'Consultation link (Google Meet, permanent)')}<input type="url" name="room" placeholder="https://meet.google.com/..." value="${esc(SET.room || '')}"></label>
            <div><p class="lbl">${L('Dam olish kunlari', 'Выходные дни', 'Days off')}</p><div class="offs" id="offs">${SET.off.filter(d => d >= new Date().toISOString().slice(0, 10)).map(d => `<span class="tag grey" data-off="${d}">${d} <button type="button" aria-label="Remove">${I('x')}</button></span>`).join('')}</div>
              <div class="off-add"><input type="date" id="off-new"><button type="button" class="btn btn-s btn-sm" id="off-add">${L('Qoʻshish', 'Добавить', 'Add day off')}</button></div></div>
            <p class="form-msg" id="hours-msg"></p>
            <button class="btn btn-p" type="submit">${I('check')}${L('Saqlash', 'Сохранить', 'Save hours')}</button>
          </form>`;
        }
        const nb = up.filter(b => b.status === 'booked').length, td = up.filter(b => new Date(b.start).toDateString() === today).length, wk = up.filter(b => Date.parse(b.start) < weekEnd).length;
        v.innerHTML = `<div class="grid g3"><div class="card kpi"><p class="k">${I('alert')}${L('Yangi (tasdiqlanmagan)', 'Новые (не подтверждены)', 'New, to confirm')}</p><b>${nb}</b></div><div class="card kpi"><p class="k">${I('clock')}${L('Bugun', 'Сегодня', 'Today')}</p><b>${td}</b></div><div class="card kpi"><p class="k">${I('calendar')}${L('7 kun ichida', 'За 7 дней', 'Next 7 days')}</p><b>${wk}</b></div></div>
          <div class="mini-tabs" role="tablist" style="margin-top:18px">${tabs.map(([k, t]) => `<button type="button" role="tab" data-btab="${k}" aria-selected="${k === tab}">${t}</button>`).join('')}</div>
          <div id="bk-body">${body}</div>`;
        v.querySelectorAll('[data-btab]').forEach(x => x.addEventListener('click', () => { tab = x.dataset.btab; RENDER.bookings(v); }));
        v.querySelectorAll('[data-bk]').forEach(li => { const go = () => detail(B.find(b => b.id === li.dataset.bk), v); li.addEventListener('click', go); li.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
        const hf = v.querySelector('#hours-form');
        if (hf) {
          const offs = new Set(SET.off);
          const drawOff = () => { v.querySelector('#offs').innerHTML = [...offs].filter(d => d >= new Date().toISOString().slice(0, 10)).sort().map(d => `<span class="tag grey" data-off="${d}">${d} <button type="button" aria-label="Remove">${I('x')}</button></span>`).join(''); v.querySelectorAll('[data-off] button').forEach(b => b.addEventListener('click', () => { offs.delete(b.parentElement.dataset.off); drawOff(); })); };
          drawOff();
          v.querySelector('#off-add').addEventListener('click', () => { const d = v.querySelector('#off-new').value; if (d) { offs.add(d); drawOff(); } });
          hf.addEventListener('submit', async e => {
            e.preventDefault(); const f = e.target, week = {};
            for (let n = 1; n <= 7; n++) week[n] = f['on' + n].checked ? [[f['from' + n].value, f['to' + n].value]] : [];
            const rm = f.room.value.trim();
            if (rm && !/^https:\/\/\S+$/i.test(rm)) { const m = v.querySelector('#hours-msg'); m.innerHTML = L('Havola https:// bilan boshlanishi kerak.', 'Ссылка должна начинаться с https://.', 'The link must start with https://.'); m.className = 'form-msg err'; return; }
            if (Object.values(week).some(r => r.length && r[0][0] >= r[0][1])) { const m = v.querySelector('#hours-msg'); m.innerHTML = L('Tugash vaqti boshlanishdan keyin boʻlishi kerak.', 'Время окончания должно быть позже начала.', 'The end time must be after the start time.'); m.className = 'form-msg err'; return; }
            try { const r = await clinicApi('settings', { body: { settings: { ...SET, week, minutes: +f.minutes.value, gap: +f.gap.value, noticeHours: +f.notice.value, horizonDays: +f.horizon.value, off: [...offs], room: rm } } }); SET = r.settings; toast(L('Ish vaqti saqlandi. Bron sahifasi yangilandi.', 'Часы сохранены. Страница записи обновлена.', 'Hours saved. The booking page now uses them.')); }
            catch (err) { const m = v.querySelector('#hours-msg'); m.innerHTML = errMsg(err); m.className = 'form-msg err'; }
          });
        }
      };
    }

    window.addEventListener('hashchange', route);
    route();
  })();
})();
