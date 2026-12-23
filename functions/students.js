// Shifo Academy people, for staff only (teacher, admin, ceo, manager).
// Reads the Netlify Identity users of this site: students ("student" role) and teachers ("teacher" role).
// A plain teacher (not admin, CEO or account manager) gets only students assigned to them, or not yet assigned.
const { getStore, connectLambda } = require('@netlify/blobs');
const json = (status, body) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
  body: JSON.stringify(body)
});

exports.handler = async (event, context) => {
  const user = context.clientContext && context.clientContext.user;
  if (!user) return json(401, { error: 'not_logged_in' });
  const roles = ((user.app_metadata && user.app_metadata.roles) || []).map(r => String(r).toLowerCase().trim());
  if (!['teacher', 'admin', 'ceo', 'manager'].some(r => roles.includes(r))) return json(403, { error: 'teachers_only' });

  const identity = context.clientContext.identity;
  if (!identity || !identity.url || !identity.token) return json(500, { error: 'identity_unavailable' });

  /* Create login: the CEO, admin or a manager makes a student's account with a temporary password.
     It is active at once (no invite or confirmation email); the student's CRM record is matched by the same email. */
  if (event.httpMethod === 'POST') {
    let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
    const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || ''), name = String(b.name || '').trim().slice(0, 100);
    /* the CEO, admin or a manager: any student; a teacher: only a CRM student assigned to them (the email must be that student's) */
    if (!['admin', 'ceo', 'manager'].some(r => roles.includes(r))) {
      try {
        connectLambda(event);
        const st = getStore({ name: 'academy' });
        const [assign, ppl] = await Promise.all([st.get('crm/assign', { type: 'json' }), st.get('crm/people', { type: 'json' })]);
        const all = Object.values(ppl || {}).filter(p => p && p.active !== false), mine = String(user.email || '').toLowerCase();
        const meRec = all.find(p => p.kind === 'teacher' && String(p.email || '').trim().toLowerCase() === mine);
        const myId = meRec ? meRec.id : user.sub;
        const stu = all.find(p => p.kind !== 'teacher' && String(p.email || '').trim().toLowerCase() === email);
        if (!stu || !(assign || {})[stu.id] || assign[stu.id].id !== myId) return json(403, { error: 'not_your_student' });
      } catch (e) { return json(403, { error: 'forbidden' }); }
    }
    const level = ['b1', 'b2', 'c1'].includes(b.level) ? b.level : '';
    if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) return json(400, { error: 'email' });
    if (password.length < 8 || password.length > 72) return json(400, { error: 'short' });
    if (!level) return json(400, { error: 'level' });   // without a level the student sees no lessons
    try {
      const res = await fetch(`${identity.url}/admin/users`, { method: 'POST', headers: { Authorization: `Bearer ${identity.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, confirm: true, user_metadata: { full_name: name }, app_metadata: { roles: ['student'].concat(level ? [level] : []) } }) });
      const u = await res.json().catch(() => ({}));
      if (res.status === 422) {                       // a login with this email exists (e.g. from a trial): give it the student role and the level
        const fr = await fetch(`${identity.url}/admin/users?filter=${encodeURIComponent(email)}&per_page=50`, { headers: { Authorization: `Bearer ${identity.token}` } });
        const ex = fr.ok ? ((await fr.json()).users || []).find(x => String(x.email || '').toLowerCase() === email) : null;
        const had = ex ? ((ex.app_metadata && ex.app_metadata.roles) || []).map(r => String(r).toLowerCase()) : [];
        if (!ex || ['teacher', 'admin', 'ceo', 'manager'].some(r => had.includes(r))) return json(409, { error: 'exists' });
        const roles2 = [...new Set(had.filter(r => !['b1', 'b2', 'c1'].includes(r)).concat(['student', level]))];
        const pr = await fetch(`${identity.url}/admin/users/${ex.id}`, { method: 'PUT', headers: { Authorization: `Bearer ${identity.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ app_metadata: { ...(ex.app_metadata || {}), roles: roles2 } }) });
        if (!pr.ok) return json(502, { error: 'identity_error', status: pr.status });
        return json(409, { error: 'exists_fixed', level });   // the old password stays: the student uses it, or "Forgot password?"
      }
      if (!res.ok) return json(502, { error: 'identity_error', status: res.status });
      const want = ['student', level], got = ((u.app_metadata && u.app_metadata.roles) || []).map(r => String(r).toLowerCase());
      if (u.id && !want.every(r => got.includes(r))) {   // Identity did not keep the roles on create: set them now
        await fetch(`${identity.url}/admin/users/${u.id}`, { method: 'PUT', headers: { Authorization: `Bearer ${identity.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ app_metadata: { ...(u.app_metadata || {}), roles: [...new Set(got.concat(want))] } }) }).catch(() => {});
      }
      try {                                           // keep the level on the student's CRM record too
        connectLambda(event);
        /* default (eventual) consistency: strong reads are not available to this kind of function */
        const st = getStore({ name: 'academy' }), ppl = (await st.get('crm/people', { type: 'json' })) || {};
        const rec = Object.values(ppl).find(p => p && p.kind !== 'teacher' && p.active !== false && String(p.email || '').trim().toLowerCase() === email);
        if (rec && rec.level !== level) { rec.level = level; await st.setJSON('crm/people', ppl); }
      } catch (e) {}
      return json(200, { user: { id: u.id, email: u.email }, level });
    } catch (e) { return json(500, { error: 'failed' }); }
  }

  /* Fix or remove a login: the CEO and admin only. PUT corrects a login's email or name; DELETE removes a student's login
     (never a teacher's or an admin's). The student's CRM record, lessons and payments stay. */
  if (event.httpMethod === 'GET' && event.queryStringParameters && event.queryStringParameters.find) {
    if (!['admin', 'ceo'].some(r => roles.includes(r))) return json(403, { error: 'admin_only' });
    const e = String(event.queryStringParameters.find).trim().toLowerCase();
    const fr = await fetch(`${identity.url}/admin/users?filter=${encodeURIComponent(e)}&per_page=50`, { headers: { Authorization: `Bearer ${identity.token}` } });
    if (!fr.ok) return json(502, { error: 'identity_error', status: fr.status });
    const found = ((await fr.json()).users || []).filter(x => String(x.email || '').toLowerCase().includes(e))
      .map(x => ({ id: x.id, email: x.email, name: (x.user_metadata || {}).full_name || '', roles: (x.app_metadata || {}).roles || [], confirmed: !!x.confirmed_at, created: x.created_at, lastLogin: x.last_sign_in_at || null }));
    return json(200, { users: found });
  }
  if (event.httpMethod === 'PUT' || event.httpMethod === 'DELETE') {
    if (!['admin', 'ceo'].some(r => roles.includes(r))) return json(403, { error: 'admin_only' });
    let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) {}
    const id = String(b.id || '');
    if (!/^[0-9a-f-]{20,40}$/i.test(id)) return json(400, { error: 'id' });
    const url = `${identity.url}/admin/users/${id}`, H = { Authorization: `Bearer ${identity.token}`, 'Content-Type': 'application/json' };
    try {
      const cur = await fetch(url, { headers: H });
      if (!cur.ok) return json(404, { error: 'not_found' });
      const u = await cur.json(), ur = ((u.app_metadata && u.app_metadata.roles) || []).map(r => String(r).toLowerCase());
      if (event.httpMethod === 'DELETE') {
        if (!ur.includes('student') || ['teacher', 'admin', 'ceo', 'manager'].some(r => ur.includes(r))) return json(403, { error: 'students_only' });
        const del = await fetch(url, { method: 'DELETE', headers: H });
        return del.ok ? json(200, { ok: true }) : json(502, { error: 'identity_error', status: del.status });
      }
      const patch = {};
      if (typeof b.email === 'string') { const e = b.email.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(e)) return json(400, { error: 'email' }); patch.email = e; patch.confirm = true; }
      if (typeof b.name === 'string' && b.name.trim()) patch.user_metadata = { ...(u.user_metadata || {}), full_name: b.name.trim().slice(0, 100) };
      if (['b1', 'b2', 'c1'].includes(b.level)) {      // a student login's level (never on a staff login)
        if (['teacher', 'admin', 'ceo', 'manager'].some(r => ur.includes(r))) return json(403, { error: 'students_only' });
        patch.app_metadata = { ...(u.app_metadata || {}), roles: [...new Set(ur.filter(r => !['b1', 'b2', 'c1'].includes(r)).concat(['student', b.level]))] };
      }
      if (!Object.keys(patch).length) return json(400, { error: 'nothing' });
      const res = await fetch(url, { method: 'PUT', headers: H, body: JSON.stringify(patch) });
      const out = await res.json().catch(() => ({}));
      if (res.status === 422) return json(409, { error: 'exists' });
      return res.ok ? json(200, { user: { id: out.id, email: out.email, name: (out.user_metadata || {}).full_name || '' } }) : json(502, { error: 'identity_error', status: res.status });
    } catch (e) { return json(500, { error: 'failed' }); }
  }

  try {
    const res = await fetch(`${identity.url}/admin/users?per_page=500`, { headers: { Authorization: `Bearer ${identity.token}` } });
    if (!res.ok) return json(502, { error: 'identity_error', status: res.status });
    const data = await res.json();
    const people = (data.users || []);
    const staff = people
      .map(u => ({ id: u.id, name: (u.user_metadata && u.user_metadata.full_name) || '', email: u.email,
        roles: ((u.app_metadata && u.app_metadata.roles) || []).map(x => String(x).toLowerCase().trim()) }))
      .filter(u => u.roles.includes('teacher'))
      .map(u => ({ id: u.id, name: u.name, email: u.email }))
      .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
    const students = people
      .map(u => {
        const r = ((u.app_metadata && u.app_metadata.roles) || []).map(x => String(x).toLowerCase().trim());
        return {
          id: u.id,
          name: (u.user_metadata && u.user_metadata.full_name) || '',
          email: u.email,
          level: ['b1', 'b2', 'c1'].find(l => r.includes(l)) || '',
          student: r.includes('student'),
          confirmed: !!u.confirmed_at,
          lastLogin: u.last_sign_in_at || null,
          since: u.created_at
        };
      })
      .filter(u => u.student)
      .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
    const limited = !['admin', 'ceo', 'manager'].some(r => roles.includes(r));
    if (limited) {
      try {
        connectLambda(event);
        /* default (eventual) consistency: strong reads are not available to this kind of function */
        const st = getStore({ name: 'academy' });
        const [assign, ppl] = await Promise.all([st.get('crm/assign', { type: 'json' }), st.get('crm/people', { type: 'json' })]);
        /* a CRM teacher who got a login with the same email keeps the CRM id */
        const mail = String(user.email || '').toLowerCase();
        const rec = Object.values(ppl || {}).find(p => p && p.kind === 'teacher' && p.active !== false && String(p.email || '').trim().toLowerCase() === mail);
        const myId = rec ? rec.id : user.sub;
        return json(200, { students: students.filter(s => !(assign || {})[s.id] || assign[s.id].id === myId), staff });
      } catch (e) { console.error('assign', e); }
    }
    /* students and teachers added by hand in the CRM come from /api/academy?action=people */
    return json(200, { students, staff });
  } catch (e) {
    return json(500, { error: 'failed' });
  }
};
