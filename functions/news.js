// Shifo Life news ticker: latest official travel-health notices (CDC) and
// travel advisories (U.S. Department of State). Both are public-domain U.S.
// government feeds. Netlify caches the result, so the feeds are read at most
// about once an hour.
// Only the countries our families live in or travel to: Uzbekistan, the USA, South Korea and Russia.
// (The State Department does not rate the USA itself, so USA items come from CDC notices only.)
const FEEDS = [
  { src: 'CDC', kind: 'health', url: 'https://wwwnc.cdc.gov/travel/rss/notices.xml', take: 7, only: /uzbekistan|united states|\bU\.S\.(?!\s*State)|south korea|republic of korea|russia/i },
  { src: 'U.S. State Dept', kind: 'travel', url: 'https://travel.state.gov/_res/rss/TAsTWs.xml', take: 7, only: /^(uzbekistan|south korea|korea, south|republic of korea|russia)\b/i }
];

const decode = s => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1]) : ''; };

async function read(feed) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetch(feed.url, { signal: ctl.signal, headers: { 'User-Agent': 'ShifoLife-NewsTicker/1.0' } });
    if (!res.ok) return null;
    const xml = await res.text();
    const items = (xml.match(/<item\b[\s\S]*?<\/item>/gi) || []).map(it => {
      const title = tag(it, 'title'), link = tag(it, 'link'), date = new Date(tag(it, 'pubDate'));
      const lvl = (title.match(/Level\s*(\d)/i) || [])[1];
      return { src: feed.src, kind: feed.kind, title, link, date: isNaN(date) ? null : date.toISOString(), level: lvl ? +lvl : null };
    }).filter(i => i.title && /^https:\/\//.test(i.link));
    items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return items.filter(i => feed.only.test(i.title)).slice(0, feed.take);
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

exports.handler = async () => {
  const got = await Promise.all(FEEDS.map(read));
  const lists = got.map(l => l || []);
  // interleave health and travel so both kinds show up
  const out = [];
  for (let i = 0; i < Math.max(...lists.map(l => l.length)); i++) lists.forEach(l => l[i] && out.push(l[i]));
  const ok = got.some(l => l !== null);
  return {
    statusCode: ok ? 200 : 503,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': ok ? 'public, max-age=900' : 'no-store',
      'Netlify-CDN-Cache-Control': ok ? 'public, durable, s-maxage=3600, stale-while-revalidate=86400' : 'no-store'
    },
    body: JSON.stringify({ updated: new Date().toISOString(), items: out })
  };
};
