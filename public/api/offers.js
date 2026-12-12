/* Best AdBlueMedia offer for this visitor (server-side, keeps the API key private). */
const cache = new Map();
export default async function handler(req, res) {
  const userId = process.env.ADBLUEMEDIA_USER_ID;
  const apiKey = process.env.ADBLUEMEDIA_API_KEY;
  const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase() || '';
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ua = String(req.headers['user-agent'] || '');
  const sub2 = String((req.query && req.query.s2) || '').trim().slice(0, 64);

  const cacheKey = country + '|' + (ua.includes('Mobile') || ua.includes('Android') || ua.includes('iPhone') ? 'm' : 'd');
  const now = Date.now();
  const cached = cache.get(cacheKey);
  if (cached && now - cached.ts < 60000) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json(cached.value);
    return;
  }

  const finish = (value) => {
    cache.set(cacheKey, { ts: now, value });
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).json(value);
  };

  if (!userId || !apiKey) {
    finish({ url: null, country, offer: '', source: 'none' });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const params = new URLSearchParams({
      user_id: userId,
      api_key: apiKey,
      ip,
      user_agent: ua,
      s1: country,
      s2: sub2
    });
    const feedUrl = 'https://d3r33tlb373kwk.cloudfront.net/public/offers/feed.php?' + params.toString();
    const response = await fetch(feedUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!response.ok) throw new Error('feed ' + response.status);
    const data = await response.json();
    const offers = Array.isArray(data) ? data : (Array.isArray(data && data.offers) ? data.offers : []);
    let best = null;
    let bestScore = -1;
    for (const offer of offers) {
      if (!offer || typeof offer.url !== 'string' || !offer.url) continue;
      const payout = Number(offer.payout);
      const score = Number.isFinite(payout) ? payout : 0;
      if (score > bestScore) { best = offer; bestScore = score; }
    }
    if (!best) {
      finish({ url: null, country, offer: '', source: 'none' });
      return;
    }
    finish({ url: best.url, country, offer: best.name || best.anchor || '', source: 'offer' });
  } catch (e) {
    clearTimeout(timer);
    finish({ url: null, country, offer: '', source: 'none' });
  }
}
