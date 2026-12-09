// Shifo Abroad travel status: the U.S. State Department advisory level and any
// CDC travel-health notice for the countries our families travel to.
// Both are public-domain U.S. government feeds. Netlify caches the result,
// so the feeds are read at most about once an hour.
const STATE = 'https://travel.state.gov/_res/rss/TAsTWs.xml';
const CDC = 'https://wwwnc.cdc.gov/travel/rss/notices.xml';
const COUNTRIES = [
  { key: 'uzbekistan', match: /^uzbekistan\b/i, health: /uzbekistan/i },
  { key: 'korea', match: /^(south korea|korea, south|republic of korea)\b/i, health: /south korea|republic of korea/i },
  { key: 'russia', match: /^russia\b/i, health: /russia/i }
];

const decode = s => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1]) : ''; };

async function items(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'ShifoLife-TravelStatus/1.0' } });
    if (!res.ok) return null;
    const xml = await res.text();
    return (xml.match(/<item\b[\s\S]*?<\/item>/gi) || []).map(it => {
      const title = tag(it, 'title'), link = tag(it, 'link'), date = new Date(tag(it, 'pubDate'));
      const lvl = (title.match(/Level\s*(\d)/i) || [])[1];
      return { title, link, date: isNaN(date) ? null : date.toISOString(), level: lvl ? +lvl : null };
    }).filter(i => i.title && /^https:\/\//.test(i.link));
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

exports.handler = async () => {
  const [state, cdc] = await Promise.all([items(STATE), items(CDC)]);
  const out = {};
  for (const c of COUNTRIES) {
    const adv = (state || []).filter(i => c.match.test(i.title) && i.level).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || null;
    const health = cdc ? cdc.filter(i => c.health.test(i.title)).map(i => ({ title: i.title, level: i.level, link: i.link, date: i.date })) : null;
    out[c.key] = { advisory: adv, health };
  }
  const ok = !!state;
  return {
    statusCode: ok ? 200 : 503,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': ok ? 'public, max-age=900' : 'no-store',
      'Netlify-CDN-Cache-Control': ok ? 'public, durable, s-maxage=3600, stale-while-revalidate=86400' : 'no-store'
    },
    body: JSON.stringify({ updated: new Date().toISOString(), countries: out, healthChecked: !!cdc })
  };
};
