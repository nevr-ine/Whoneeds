const crypto = require('crypto');

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
};

const NORTH_KEYWORDS = [
  'hà nội', 'hải phòng', 'quảng ninh', 'lào cai', 'yên bái', 'mù cang chải',
  'sơn la', 'điện biên', 'lai châu', 'hà giang', 'cao bằng', 'bắc kạn',
  'tuyên quang', 'lạng sơn', 'thái nguyên', 'phú thọ', 'bắc giang', 'bắc ninh',
  'hải dương', 'hưng yên', 'thái bình', 'nam định', 'ninh bình', 'hà nam',
  'vĩnh phúc', 'hòa bình', 'tây bắc', 'đông bắc', 'miền bắc',
];

const CENTRAL_KEYWORDS = [
  'thanh hóa', 'nghệ an', 'hà tĩnh', 'quảng bình', 'quảng trị', 'huế',
  'đà nẵng', 'quảng nam', 'quảng ngãi', 'bình định', 'phú yên', 'khánh hòa',
  'ninh thuận', 'bình thuận', 'kon tum', 'gia lai', 'đắk lắk', 'đắk nông',
  'lâm đồng', 'miền trung', 'tây nguyên',
];

const SOUTH_KEYWORDS = [
  'tp.hcm', 'tp hcm', 'hồ chí minh', 'sài gòn', 'bình dương', 'đồng nai',
  'bà rịa', 'vũng tàu', 'tây ninh', 'bình phước', 'long an', 'tiền giang',
  'bến tre', 'trà vinh', 'vĩnh long', 'đồng tháp', 'an giang', 'kiên giang',
  'cần thơ', 'hậu giang', 'sóc trăng', 'bạc liêu', 'cà mau', 'miền nam', 'đbscl',
];

const ENDED_TEXT_RE = /(đã kết thúc|kết thúc gây quỹ|hết hạn|đạt mục tiêu|hoàn thành mục tiêu|ngừng tiếp nhận|0 ngày còn lại)/i;

function md5Short(str) {
  return crypto.createHash('md5').update(String(str)).digest('hex').slice(0, 10);
}

function parseIntDigits(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
  const digits = String(val || '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html = '') {
  return decodeHtmlEntities(String(html).replace(/<[^>]+>/g, ' '));
}

function inferRegion(text = '') {
  const t = String(text).toLowerCase();
  if (NORTH_KEYWORDS.some((k) => t.includes(k))) return 'Miền Bắc';
  if (CENTRAL_KEYWORDS.some((k) => t.includes(k))) return 'Miền Trung';
  if (SOUTH_KEYWORDS.some((k) => t.includes(k))) return 'Miền Nam';
  return 'Toàn quốc';
}

async function fetchText(url, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { headers: HEADERS, signal: controller.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.text();
  } finally {
    clearTimeout(timer);
  }
}

function isMomoCampaignEnded(obj, raised, goal) {
  if (obj.IsEndCampaign === true) return true;
  const pct = Number(obj.FinishPercent);
  if (Number.isFinite(pct) && pct >= 100) return true;
  if (goal > 0 && raised >= goal) return true;
  const timeLeft = obj.TimeToEndDate;
  if (typeof timeLeft === 'number' && timeLeft <= 0) return true;
  if (typeof timeLeft === 'string' && timeLeft.trim()) {
    const t = timeLeft.trim().toLowerCase();
    if (ENDED_TEXT_RE.test(t) || /^0+\s*(ngày|giờ|phút)?$/.test(t)) return true;
  }
  return false;
}

async function fetchGivenowCampaigns() {
  try {
    const html = await fetchText('https://givenow.vn/du-an/', 15000);
    const results = [];
    const blocks = html.split(/class="[^"]*progression-studios-index-shadow[^"]*"/);

    for (let i = 1; i < blocks.length; i += 1) {
      const cardHtml = blocks[i].slice(0, 6000);
      const plainText = stripTags(cardHtml);
      if (ENDED_TEXT_RE.test(plainText)) continue;

      const titleMatch = cardHtml.match(
        /<h2[^>]*class="[^"]*woocommerce-loop-product__title[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i
      );
      if (!titleMatch) continue;
      const articleUrl = decodeHtmlEntities(titleMatch[1]);
      const title = stripTags(titleMatch[2]);
      if (!title || !articleUrl) continue;

      const orgMatch = cardHtml.match(
        /class="[^"]*progression-studios-shop-author-byline[^"]*"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i
      );
      const organizer = orgMatch ? stripTags(orgMatch[1]) : 'GiveNow';

      const catMatch = cardHtml.match(
        /class="[^"]*funlin-shop-index-category[^"]*"[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i
      );
      const category = catMatch ? stripTags(catMatch[1]) : 'Cộng đồng';

      const imgMatch = cardHtml.match(
        /class="[^"]*progression-studios-store-image-index[^"]*"[\s\S]*?<img[^>]+(?:data-src|src)="([^"]+)"/i
      );
      const imageUrl = imgMatch ? decodeHtmlEntities(imgMatch[1]) : '';

      const raisedMatch = cardHtml.match(
        /class="[^"]*progression-studios-fund-raised[^"]*"[\s\S]*?<bdi[^>]*>([\s\S]*?)<\/bdi>/i
      );
      const goalMatch = cardHtml.match(
        /class="[^"]*progression-studios-funding-goal[^"]*"[\s\S]*?<bdi[^>]*>([\s\S]*?)<\/bdi>/i
      );
      const raised = raisedMatch ? parseIntDigits(stripTags(raisedMatch[1])) : 0;
      const goal = goalMatch ? parseIntDigits(stripTags(goalMatch[1])) : 0;

      if (goal <= 0 || raised >= goal) continue;

      results.push({
        id: `givenow-${md5Short(articleUrl)}`,
        title,
        organizer: organizer || 'GiveNow',
        region: inferRegion(`${title} ${organizer} ${category}`),
        category: category || 'Cộng đồng',
        raised,
        goal,
        supporters: 0,
        articleUrl,
        description: `Chiến dịch đang gây quỹ trên GiveNow (${category}) bởi ${organizer}.`,
        imageUrl,
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function fetchMomoCampaigns() {
  const results = [];
  const seenTitles = new Set();
  const urls = [
    'https://momo.vn/trai-tim-momo',
    'https://momo.vn/cong-dong',
    'https://momo.vn/heo-dat-momo',
  ];

  for (const url of urls) {
    try {
      const body = await fetchText(url, 10000);
      const m = body.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (!m) continue;
      const nd = JSON.parse(m[1]);

      const walk = (obj) => {
        if (!obj || typeof obj !== 'object') return;
        if (Array.isArray(obj)) {
          obj.forEach(walk);
          return;
        }
        if ('Title' in obj && ('TotalMoney' in obj || 'ExpectedValue' in obj)) {
          const title = String(obj.Title || '').trim();
          const raised = parseIntDigits(obj.TotalMoney);
          const goal = parseIntDigits(obj.ExpectedValue);
          if (
            title &&
            !seenTitles.has(title) &&
            (goal > 0 || raised > 0) &&
            !isMomoCampaignEnded(obj, raised, goal)
          ) {
            seenTitles.add(title);
            const short = String(obj.Short || '').trim();
            let link = String(obj.Link || '').trim();
            const rewrite = String(obj.UrlRewrite || '').trim();
            if (!link.startsWith('http')) {
              link = rewrite ? `https://momo.vn/cong-dong/${rewrite.replace(/^\/+/, '')}` : url;
            }
            const avatar = String(obj.Avatar || '').trim();
            const supporters = parseIntDigits(obj.TotalTrans || obj.TotalOrder);
            const partner = String(obj.PartnerName || obj.SponsorName || 'Trái Tim MoMo').trim();
            const category = String(obj.CategoryName || 'Cộng đồng').trim();

            results.push({
              id: `momo-${md5Short(title)}`,
              title,
              organizer: partner,
              region: inferRegion(`${title} ${short}`),
              category,
              raised,
              goal,
              supporters,
              articleUrl: link,
              description: short || title,
              imageUrl: avatar,
            });
          }
        }
        Object.values(obj).forEach(walk);
      };

      walk(nd);
    } catch {
      // continue to next MoMo endpoint
    }
  }
  return results;
}

async function fetchHopeCampaigns() {
  const baseUrl = 'https://quyhyvong.com/chuong-trinh';
  try {
    const html = await fetchText(baseUrl, 12000);
    const programs = new Map();
    const linkRe = /<a\b[^>]*href="([^"]*\/chuong-trinh\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = linkRe.exec(html)) !== null) {
      const rawHref = match[1].trim();
      if (!rawHref) continue;
      let fullUrl;
      try {
        fullUrl = new URL(rawHref, 'https://quyhyvong.com').href.split('#')[0].replace(/\/$/, '');
      } catch {
        continue;
      }
      if (fullUrl === baseUrl) continue;

      const inner = match[2];
      const txt = stripTags(inner);
      const entry = programs.get(fullUrl) || { title: '', imageUrl: '', description: '' };
      if (txt && (!entry.title || txt.length < entry.title.length)) {
        entry.title = txt;
      }
      const imgMatch = inner.match(/<img[^>]+(?:data-src|src)="([^"]+)"[^>]*>/i);
      if (imgMatch && !entry.imageUrl) {
        entry.imageUrl = decodeHtmlEntities(imgMatch[1]);
        if (!entry.title) {
          const altMatch = inner.match(/<img[^>]+alt="([^"]+)"/i);
          if (altMatch) entry.title = decodeHtmlEntities(altMatch[1]);
        }
      }
      programs.set(fullUrl, entry);
    }

    const results = [];
    for (const [fullUrl, info] of programs.entries()) {
      const title =
        info.title ||
        fullUrl
          .split('/')
          .pop()
          .replace(/-/g, ' ')
          .replace(/\b\w/g, (ch) => ch.toUpperCase());
      if (ENDED_TEXT_RE.test(title)) continue;
      const desc = `Chương trình gây quỹ thường niên của Quỹ Hy Vọng (VnExpress): ${title}.`;
      results.push({
        id: `hope-${md5Short(fullUrl)}`,
        title,
        organizer: 'Quỹ Hy Vọng (VnExpress)',
        region: inferRegion(`${title} ${desc}`),
        category: 'Chương trình gây quỹ',
        raised: 0,
        goal: 0,
        supporters: 0,
        articleUrl: fullUrl,
        description: desc,
        imageUrl: info.imageUrl,
      });
    }
    return results;
  } catch {
    return [];
  }
}

function filterActiveCampaigns(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((c) => {
    if (!c || typeof c !== 'object') return false;
    const goal = Number(c.goal || 0);
    const raised = Number(c.raised || 0);
    if (goal > 0 && raised >= goal) return false;
    if (ENDED_TEXT_RE.test(c.title || '')) return false;
    return true;
  });
}

async function fetchLiveCampaigns() {
  const [givenow, momo, hope] = await Promise.all([
    fetchGivenowCampaigns(),
    fetchMomoCampaigns(),
    fetchHopeCampaigns(),
  ]);

  const combined = [...givenow, ...momo, ...hope].sort((a, b) =>
    (b.goal > 0 ? 1 : 0) - (a.goal > 0 ? 1 : 0)
  );

  const dedupUrls = new Set();
  const dedupTitles = new Set();
  const finalList = [];

  for (const c of combined) {
    if ((c.imageUrl || '').includes('unsplash.com')) {
      c.imageUrl = '';
    }
    const urlKey = (c.articleUrl || '').trim().replace(/\/$/, '');
    const titleKey = (c.title || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!urlKey || dedupUrls.has(urlKey) || dedupTitles.has(titleKey)) continue;
    dedupUrls.add(urlKey);
    dedupTitles.add(titleKey);
    finalList.push(c);
  }

  return {
    campaigns: finalList,
    counts: {
      givenow: givenow.length,
      momo: momo.length,
      hope: hope.length,
      total: finalList.length,
    },
    fetchedAt: new Date().toISOString(),
  };
}

module.exports = {
  fetchLiveCampaigns,
  filterActiveCampaigns,
};
