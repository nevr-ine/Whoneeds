const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { getStore, setStore, hasDb } = require('./storage');
const { fetchLiveCampaigns, filterActiveCampaigns } = require('./campaignsFetcher');

const ROOT_DIR = path.resolve(__dirname, '..');
require('dotenv').config({ path: path.join(ROOT_DIR, '.env'), quiet: true });

const app = express();
const PORT = process.env.PORT || 3001;
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || '';
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET ||
  (ADMIN_PASSCODE
    ? crypto.createHash('sha256').update(`${ADMIN_PASSCODE}:whoneed-session-v1`).digest('hex')
    : '');
const ADMIN_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function safeEqual(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function createAdminToken() {
  const exp = Date.now() + ADMIN_TOKEN_TTL_MS;
  const sig = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(String(exp)).digest('hex');
  return `${exp}.${sig}`;
}

function verifyAdminToken(token) {
  if (!ADMIN_SESSION_SECRET || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Date.now() || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(expStr).digest('hex');
  return safeEqual(sig, expectedSig);
}

function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 1000) {
      for (const [k, v] of hits.entries()) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    const forwarded = req.headers['x-forwarded-for'];
    const key = (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') || req.ip || 'unknown';
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' });
    }
    return next();
  };
}

const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const uploadLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15 });
const supportLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });
const extractLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });
const campaignRefreshLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 6 });
let lastCampaignRefreshAt = 0;

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, 'data');
const DIST_DIR = path.join(ROOT_DIR, 'frontend', 'dist');

const CASES_FILE = path.join(DATA_DIR, 'cases.json');
const CAMPAIGNS_FILE = path.join(DATA_DIR, 'campaigns.json');
const STATS_FILE = path.join(DATA_DIR, 'stats.json');
const MODERATION_FILE = path.join(DATA_DIR, 'moderation.json');
const NO_PUBLIC_CONTACT = 'Chưa có thông tin liên hệ công khai';

const OFFICIAL_PRESS_DOMAINS = [
  'dantri.com.vn',
  'laodong.vn',
  'vietnamnet.vn',
  'vnexpress.net',
  'tuoitre.vn',
  'thanhnien.vn',
  'sggp.org.vn',
  'nhandaovtv.vn',
  'suckhoedoisong.vn',
];

const SOCIAL_DOMAINS = [
  'facebook.com',
  'fb.com',
  'tiktok.com',
  'zalo.me',
  'instagram.com',
  'threads.net',
  'youtube.com',
  'youtu.be',
];

app.use(
  cors(
    process.env.CORS_ORIGIN
      ? { origin: process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) }
      : undefined
  )
);
app.use(express.json({ limit: '15mb' }));

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function sanitizeImages(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 3).map((item) => {
    if (typeof item === 'string') return { name: item, dataUrl: '' };
    return {
      name: String(item?.name || 'image.jpg'),
      dataUrl: typeof item?.dataUrl === 'string' ? item.dataUrl.slice(0, 600000) : '',
    };
  });
}

function normalizeVietnamese(text = '') {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function hasValidCoords(item) {
  return (
    typeof item?.lat === 'number' &&
    Number.isFinite(item.lat) &&
    typeof item?.lng === 'number' &&
    Number.isFinite(item.lng)
  );
}

function inferLocationPrecision(item) {
  if (!hasValidCoords(item)) return 'unverified';
  if (item.locationPrecision === 'verified') return 'verified';
  if (item.locationPrecision === 'unverified') return 'unverified';
  return 'estimated';
}

function toPublicCase(caseItem) {
  const { accountName = '', accountNumber = '', bankName = '' } = caseItem.bankInfo || {};
  const communityCaseWithoutArticle = !caseItem.articleUrl && (
    caseItem.section === 'XÁC THỰC CỘNG ĐỒNG' || bankName === 'Cộng đồng đề xuất'
  );
  // Older community cases stored the submitter's phone in the account number field.
  const hasLegacyContact = /^\s*Liên hệ\s*:/i.test(accountNumber);
  const validCoords = hasValidCoords(caseItem);

  return {
    id: caseItem.id,
    fullName: caseItem.fullName,
    title: caseItem.title,
    birthYear: caseItem.birthYear,
    address: caseItem.address,
    region: caseItem.region,
    category: caseItem.category,
    story: caseItem.story,
    lat: validCoords ? caseItem.lat : null,
    lng: validCoords ? caseItem.lng : null,
    locationPrecision: inferLocationPrecision(caseItem),
    source: caseItem.source,
    section: caseItem.section,
    articleUrl: caseItem.articleUrl,
    imageUrl: caseItem.imageUrl,
    supportStatus: caseItem.supportStatus,
    publishedAt: caseItem.publishedAt,
    supportedBy: caseItem.supportedBy,
    supportedAt: caseItem.supportedAt,
    distanceKm: caseItem.distanceKm,
    bankInfo: {
      accountName,
      accountNumber: communityCaseWithoutArticle || hasLegacyContact ? NO_PUBLIC_CONTACT : accountNumber,
      bankName,
    },
  };
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isOfficialPressUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (SOCIAL_DOMAINS.some((d) => host === d || host.endsWith('.' + d))) {
      return { valid: false, reason: 'Không chấp nhận đường dẫn từ mạng xã hội.' };
    }
    const matched = OFFICIAL_PRESS_DOMAINS.find((d) => host === d || host.endsWith('.' + d));
    if (!matched) {
      return {
        valid: false,
        reason:
          'Chỉ chấp nhận đường dẫn từ các trang báo chính thống (Dân trí, Lao Động, VietNamNet, VnExpress, Tuổi Trẻ, Thanh Niên).',
      };
    }
    return { valid: true, domain: matched };
  } catch {
    return { valid: false, reason: 'Đường dẫn bài báo không hợp lệ.' };
  }
}

function geocodeVietnameseAddress(address = '') {
  const normalized = normalizeVietnamese(address);
  const table = [
    ['cau giay', 21.0362, 105.7906, 'Miền Bắc'],
    ['tay ho', 21.0695, 105.818, 'Miền Bắc'],
    ['long bien', 21.045, 105.887, 'Miền Bắc'],
    ['thanh xuan', 20.995, 105.812, 'Miền Bắc'],
    ['ha dong', 20.9718, 105.7788, 'Miền Bắc'],
    ['dong anh', 21.137, 105.847, 'Miền Bắc'],
    ['ha noi', 21.0285, 105.8542, 'Miền Bắc'],
    ['hai phong', 20.8449, 106.6881, 'Miền Bắc'],
    ['quang ninh', 20.9599, 107.0425, 'Miền Bắc'],
    ['thanh hoa', 19.8067, 105.7852, 'Miền Trung'],
    ['nghe an', 18.6796, 105.6813, 'Miền Trung'],
    ['hue', 16.4637, 107.5909, 'Miền Trung'],
    ['da nang', 16.0544, 108.2022, 'Miền Trung'],
    ['nha trang', 12.2388, 109.1967, 'Miền Trung'],
    ['phu yen', 13.0882, 109.0929, 'Miền Trung'],
    ['ho chi minh', 10.7769, 106.7009, 'Miền Nam'],
    ['tp. hcm', 10.7769, 106.7009, 'Miền Nam'],
    ['tp hcm', 10.7769, 106.7009, 'Miền Nam'],
    ['can tho', 10.0452, 105.7469, 'Miền Nam'],
    ['binh duong', 11.1667, 106.6667, 'Miền Nam'],
    ['vung tau', 10.4114, 107.1362, 'Miền Nam'],
  ];
  for (const [key, lat, lng, region] of table) {
    if (normalized.includes(key)) {
      const jitter = (Math.random() - 0.5) * 0.015;
      return {
        lat: Number((lat + jitter).toFixed(6)),
        lng: Number((lng + jitter).toFixed(6)),
        region,
        locationPrecision: 'estimated',
      };
    }
  }
  return {
    lat: null,
    lng: null,
    region: 'Chưa xác định',
    locationPrecision: 'unverified',
  };
}

function sourceNameFromUrl(url) {
  const lower = (url || '').toLowerCase();
  if (lower.includes('dantri.com.vn')) return 'Dân trí';
  if (lower.includes('laodong.vn')) return 'Lao Động';
  if (lower.includes('vietnamnet.vn')) return 'VietNamNet';
  if (lower.includes('vnexpress.net')) return 'VnExpress';
  if (lower.includes('tuoitre.vn')) return 'Tuổi Trẻ';
  if (lower.includes('thanhnien.vn')) return 'Thanh Niên';
  if (lower.includes('sggp.org.vn')) return 'Sài Gòn Giải Phóng';
  if (lower.includes('nhandaovtv.vn')) return 'Nhân Đạo VTV1';
  if (lower.includes('suckhoedoisong.vn')) return 'Sức khỏe & Đời sống';
  return 'Báo chí chính thống';
}

function requireAdmin(req, res, next) {
  if (!ADMIN_PASSCODE) {
    return res.status(503).json({ error: 'Chưa cấu hình ADMIN_PASSCODE trên máy chủ.' });
  }
  const token = req.headers['x-admin-token'];
  if (!verifyAdminToken(token)) {
    return res.status(401).json({ error: 'Yêu cầu xác thực kiểm duyệt viên (Admin).' });
  }
  next();
}

// 0. Admin Login & IP Geolocation fallback
app.post('/api/admin/login', loginLimiter, (req, res) => {
  if (!ADMIN_PASSCODE) {
    return res.status(503).json({ error: 'Chưa cấu hình ADMIN_PASSCODE trên máy chủ.' });
  }
  const { passcode } = req.body || {};
  if (passcode && safeEqual(String(passcode), ADMIN_PASSCODE)) {
    return res.json({ token: createAdminToken() });
  }
  return res.status(401).json({ error: 'Mã xác thực kiểm duyệt viên không chính xác.' });
});

app.get('/api/geolocate-ip', (req, res) => {
  return res.json({
    lat: 21.0285,
    lng: 105.8542,
    city: 'Hà Nội',
    country: 'Vietnam',
    method: 'default',
  });
});

function formatVietnameseStep(step) {
  const m = step.maneuver || {};
  const type = m.type || '';
  const mod = m.modifier || '';
  const road = step.name ? ` vào ${step.name}` : '';
  const distM = Math.round(step.distance || 0);
  const distLabel = distM >= 1000 ? `${(distM / 1000).toFixed(1)} km` : `${distM} m`;

  let dir = 'Đi thẳng';
  if (type === 'depart') dir = 'Xuất phát';
  else if (type === 'arrive') dir = 'Đến nơi';
  else if (type === 'roundabout' || type === 'rotary') dir = `Vào vòng xuyến (lối ra ${m.exit || 1})`;
  else if (mod.includes('left')) dir = mod.includes('slight') ? 'Rẽ nhẹ trái' : 'Rẽ trái';
  else if (mod.includes('right')) dir = mod.includes('slight') ? 'Rẽ nhẹ phải' : 'Rẽ phải';
  else if (mod === 'uturn') dir = 'Quay đầu';
  else if (type === 'merge') dir = 'Nhập làn';

  return {
    instruction: `${dir}${road}`,
    distanceLabel: distLabel,
    distanceM: distM,
  };
}

// 0b. OSRM Open-Source Real Road Routing
app.get('/api/route', async (req, res) => {
  const { fromLat, fromLng, toLat, toLng, profile = 'driving' } = req.query;
  if (!fromLat || !fromLng || !toLat || !toLng) {
    return res.status(400).json({ error: 'Thiếu tọa độ xuất phát hoặc điểm đến.' });
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const url = `https://router.project-osrm.org/route/v1/${encodeURIComponent(
      String(profile)
    )}/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=true`;
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'WhoNeedApp/1.0' },
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return res.status(502).json({ error: 'Không thể lấy lộ trình từ OSRM.' });
    }
    const data = await resp.json();
    const route = data?.routes?.[0];
    if (!route) {
      return res.status(404).json({ error: 'Không tìm thấy đường đi phù hợp.' });
    }
    const steps = (route.legs?.[0]?.steps || []).map(formatVietnameseStep);
    return res.json({
      distanceKm: Number((route.distance / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      geometry: route.geometry,
      steps,
    });
  } catch (err) {
    return res.status(502).json({ error: 'Lỗi kết nối máy chủ chỉ đường OSRM.' });
  }
});

// 0c. Address Geocode Search (Photon OpenStreetMap Vietnam)
app.get('/api/geocode-search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const url =
      'https://photon.komoot.io/api/?' +
      new URLSearchParams({ q, limit: '6' }).toString();
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'WhoNeedApp/1.0' },
    });
    clearTimeout(timer);
    if (!resp.ok) return res.json([]);
    const data = await resp.json();
    const results = [];
    for (const f of data?.features || []) {
      const [lng, lat] = f?.geometry?.coordinates || [];
      const p = f?.properties || {};
      const inVn =
        p.countrycode === 'VN' ||
        (typeof lat === 'number' && typeof lng === 'number' && lat >= 8.0 && lat <= 23.5 && lng >= 102.0 && lng <= 110.0);
      if (!inVn) continue;
      const parts = [p.name, p.district || p.city || p.county, p.state].filter(Boolean);
      const label = [...new Set(parts)].join(', ') || `${lat}, ${lng}`;
      results.push({ label, lat: Number(lat), lng: Number(lng) });
    }
    return res.json(results);
  } catch {
    return res.json([]);
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, storage: hasDb() ? 'postgres' : 'local-json' });
});

// 1. Get all approved cases
app.get('/api/cases', async (req, res) => {
  try {
    const cases = await getStore('cases', CASES_FILE, []);
    res.json(cases.map(toPublicCase));
  } catch (err) {
    res.status(500).json({ error: 'Không thể tải danh sách hoàn cảnh.', details: err.message });
  }
});

// 2. Auto-fill case data from official press URL
app.post('/api/extract-url', extractLimiter, (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'Vui lòng nhập đường dẫn bài báo.' });

  const check = isOfficialPressUrl(url);
  if (!check.valid) return res.status(400).json({ error: check.reason });

  execFile(
    'python',
    [path.join(ROOT_DIR, 'crawler', 'crawl_cases.py'), '--single-url', url.trim()],
    { cwd: ROOT_DIR, timeout: 12000 },
    (err, stdout) => {
      if (err) {
        return res.status(500).json({ error: 'Không thể trích xuất bài báo lúc này.' });
      }
      try {
        const parsed = JSON.parse(stdout.trim());
        if (parsed.error) return res.status(400).json({ error: parsed.error });
        return res.json(parsed);
      } catch {
        return res.status(500).json({ error: 'Dữ liệu trích xuất không hợp lệ.' });
      }
    }
  );
});

// 3. Submit a "Đã được hỗ trợ" report (enters human moderation queue)
app.post('/api/cases/:id/support-report', supportLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const { helperName, helperPhone, proofImages = [], proofFiles = [], note = '' } = req.body || {};

    if (!helperName || !helperPhone) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ họ tên và số điện thoại.' });
    }

    const cases = await getStore('cases', CASES_FILE, []);
    const target = cases.find((c) => c.id === id);
    if (!target) {
      return res.status(404).json({ error: 'Không tìm thấy hoàn cảnh này.' });
    }

    const normalizedProofs = sanitizeImages(proofImages.length ? proofImages : proofFiles);

    const moderation = await getStore('moderation', MODERATION_FILE, { uploads: [], supportReports: [] });
    const report = {
      id: `mod-sup-${Date.now()}`,
      caseId: id,
      caseName: target.fullName,
      caseAddress: target.address,
      helperName: helperName.trim(),
      helperPhone: helperPhone.trim(),
      proofFiles: normalizedProofs.map((p) => p.name),
      proofImages: normalizedProofs,
      note: note.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    moderation.supportReports.unshift(report);
    await setStore('moderation', MODERATION_FILE, moderation);

    res.status(201).json({
      message: 'Đã gửi xác nhận hỗ trợ! Thông tin đang chờ kiểm duyệt viên xác thực.',
      report,
    });
  } catch (err) {
    res.status(500).json({ error: 'Không thể lưu xác nhận hỗ trợ.', details: err.message });
  }
});

// 4. Submit new case upload (enters human moderation queue)
app.post('/api/uploads', uploadLimiter, async (req, res) => {
  try {
    const {
      fullName,
      birthYear,
      address,
      story,
      articleUrl,
      images = [],
      submitterName,
      submitterPhone,
      submitterEmail,
      category = 'Hoàn cảnh đặc biệt',
      imageUrl = '',
    } = req.body || {};

    if (!fullName || !address || !story || !submitterName || !submitterPhone) {
      return res.status(400).json({ error: 'Vui lòng điền đầy đủ các trường thông tin bắt buộc.' });
    }

    if (articleUrl && articleUrl.trim()) {
      const check = isOfficialPressUrl(articleUrl);
      if (!check.valid) {
        return res.status(400).json({ error: check.reason });
      }
    }

    const normalizedImages = sanitizeImages(images);
    const moderation = await getStore('moderation', MODERATION_FILE, { uploads: [], supportReports: [] });
    const geo = geocodeVietnameseAddress(address);

    const item = {
      id: `mod-up-${Date.now()}`,
      fullName: fullName.trim(),
      birthYear: (birthYear || 'Chưa cập nhật').trim(),
      address: address.trim(),
      region: geo.region,
      category,
      story: story.trim(),
      articleUrl: (articleUrl || '').trim(),
      imageUrl: (imageUrl || '').trim(),
      images: normalizedImages,
      submitterName: submitterName.trim(),
      submitterPhone: submitterPhone.trim(),
      submitterEmail: (submitterEmail || '').trim(),
      lat: geo.lat,
      lng: geo.lng,
      locationPrecision: geo.locationPrecision,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    moderation.uploads.unshift(item);
    await setStore('moderation', MODERATION_FILE, moderation);

    res.status(201).json({
      message: 'Đã tiếp nhận thông tin! Hồ sơ sẽ được kiểm duyệt viên xác thực trước khi hiển thị lên bản đồ.',
      item,
    });
  } catch (err) {
    res.status(500).json({ error: 'Không thể gửi thông tin.', details: err.message });
  }
});

// 5. Moderation queue (protected actions)
app.get('/api/moderation', requireAdmin, async (req, res) => {
  try {
    const moderation = await getStore('moderation', MODERATION_FILE, { uploads: [], supportReports: [] });
    res.json(moderation);
  } catch (err) {
    res.status(500).json({ error: 'Không thể tải hàng đợi kiểm duyệt.', details: err.message });
  }
});

app.post('/api/moderation/:type/:id/approve', requireAdmin, async (req, res) => {
  try {
    const { type, id } = req.params;
    const moderation = await getStore('moderation', MODERATION_FILE, { uploads: [], supportReports: [] });
    const cases = await getStore('cases', CASES_FILE, []);
    const stats = await getStore('stats', STATS_FILE, { weeklyContributors: [] });

    if (type === 'upload') {
      const item = moderation.uploads.find((u) => u.id === id);
      if (!item) return res.status(404).json({ error: 'Không tìm thấy hồ sơ.' });
      item.status = 'approved';

      const geo = hasValidCoords(item)
        ? {
            lat: item.lat,
            lng: item.lng,
            region: item.region || 'Chưa xác định',
            locationPrecision: item.locationPrecision || 'estimated',
          }
        : geocodeVietnameseAddress(item.address);

      const firstImgData = item.images?.[0]?.dataUrl;
      const newCase = {
        id: `case-${Date.now()}`,
        fullName: item.fullName,
        title: `${item.fullName} - ${item.story.slice(0, 75)}${item.story.length > 75 ? '...' : ''}`,
        birthYear: item.birthYear || 'Chưa cập nhật',
        address: item.address,
        region: geo.region,
        category: item.category || 'Hoàn cảnh đặc biệt',
        story: item.story,
        lat: geo.lat,
        lng: geo.lng,
        locationPrecision: geo.locationPrecision,
        source: item.articleUrl ? sourceNameFromUrl(item.articleUrl) : 'Cộng đồng đề xuất',
        section: 'XÁC THỰC CỘNG ĐỒNG',
        articleUrl: item.articleUrl || '',
        imageUrl:
          item.imageUrl ||
          firstImgData ||
          'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=700&q=80',
        supportStatus: 'needed',
        publishedAt: new Date().toISOString().slice(0, 10),
        bankInfo: item.articleUrl
          ? {
            accountName: `${item.fullName} (Liên hệ theo bài báo)`,
            accountNumber: 'Xem chi tiết trong bài báo gốc',
            bankName: sourceNameFromUrl(item.articleUrl),
          }
          : {
            accountName: item.fullName,
            accountNumber: NO_PUBLIC_CONTACT,
            bankName: 'Cộng đồng đề xuất',
          },
      };
      cases.unshift(newCase);
      await setStore('cases', CASES_FILE, cases);
      await setStore('moderation', MODERATION_FILE, moderation);
      return res.json({ message: 'Đã duyệt và đưa hoàn cảnh lên bản đồ.', caseItem: newCase });
    }

    if (type === 'support') {
      const report = moderation.supportReports.find((r) => r.id === id);
      if (!report) return res.status(404).json({ error: 'Không tìm thấy báo cáo.' });
      report.status = 'approved';

      const target = cases.find((c) => c.id === report.caseId);
      if (target) {
        target.supportStatus = 'supported';
        target.supportedBy = report.helperName;
        target.supportedAt = new Date().toISOString().slice(0, 10);
      }

      if (typeof stats.todayHouseholdsHelped === 'number') stats.todayHouseholdsHelped += 1;
      if (typeof stats.todayPeopleHelped === 'number') stats.todayPeopleHelped += 2;
      if (typeof stats.weeklyTotalHelped === 'number') stats.weeklyTotalHelped += 1;
      if (Array.isArray(stats.weeklyContributors)) {
        stats.weeklyContributors.unshift({
          name: report.helperName,
          count: 1,
          unit: 'hoàn cảnh',
          color: '#059669',
        });
        stats.weeklyContributors = stats.weeklyContributors.slice(0, 8);
      }

      await setStore('cases', CASES_FILE, cases);
      await setStore('stats', STATS_FILE, stats);
      await setStore('moderation', MODERATION_FILE, moderation);
      return res.json({ message: 'Đã xác nhận hoàn cảnh được hỗ trợ và cập nhật bản đồ.' });
    }

    res.status(400).json({ error: 'Loại kiểm duyệt không hợp lệ.' });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi khi duyệt hồ sơ.', details: err.message });
  }
});

app.post('/api/moderation/:type/:id/reject', requireAdmin, async (req, res) => {
  try {
    const { type, id } = req.params;
    const moderation = await getStore('moderation', MODERATION_FILE, { uploads: [], supportReports: [] });
    const list = type === 'upload' ? moderation.uploads : moderation.supportReports;
    const item = list?.find((x) => x.id === id);
    if (!item) return res.status(404).json({ error: 'Không tìm thấy mục cần từ chối.' });
    item.status = 'rejected';
    await setStore('moderation', MODERATION_FILE, moderation);
    res.json({ message: 'Đã từ chối hồ sơ.' });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi khi từ chối hồ sơ.', details: err.message });
  }
});

// 6. Campaigns & Live Stats
app.get('/api/campaigns', async (req, res) => {
  try {
    const raw = await getStore('campaigns', CAMPAIGNS_FILE, []);
    res.json(filterActiveCampaigns(raw));
  } catch (err) {
    res.status(500).json({ error: 'Không thể tải danh sách chiến dịch.', details: err.message });
  }
});

app.post('/api/campaigns/refresh', campaignRefreshLimiter, async (req, res) => {
  try {
    const now = Date.now();
    if (now - lastCampaignRefreshAt < 60 * 1000) {
      const existing = filterActiveCampaigns(await getStore('campaigns', CAMPAIGNS_FILE, []));
      return res.json({
        message: `Dữ liệu chiến dịch vừa được cập nhật (${existing.length} chiến dịch đang gây quỹ).`,
        campaigns: existing,
        cached: true,
      });
    }

    const { campaigns, counts, fetchedAt } = await fetchLiveCampaigns();
    if (campaigns.length === 0) {
      return res.status(502).json({ error: 'Không thể lấy dữ liệu mới từ các nguồn chiến dịch lúc này.' });
    }

    lastCampaignRefreshAt = now;
    await setStore('campaigns', CAMPAIGNS_FILE, campaigns);
    return res.json({
      message: `Đã cập nhật ${campaigns.length} chiến dịch đang gây quỹ (GiveNow=${counts.givenow}, MoMo=${counts.momo}, Quỹ Hy Vọng=${counts.hope}).`,
      campaigns,
      counts,
      updatedAt: fetchedAt,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Không thể cập nhật chiến dịch lúc này.', details: err.message });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const stats = await getStore('stats', STATS_FILE, {});
    const cases = await getStore('cases', CASES_FILE, []);
    const bySource = {};
    const byRegion = {};
    for (const c of cases) {
      bySource[c.source] = (bySource[c.source] || 0) + 1;
      byRegion[c.region] = (byRegion[c.region] || 0) + 1;
    }
    res.json({
      ...stats,
      totalCases: cases.length,
      supportedCases: cases.filter((c) => c.supportStatus === 'supported').length,
      neededCases: cases.filter((c) => c.supportStatus !== 'supported').length,
      bySource,
      byRegion,
    });
  } catch (err) {
    res.status(500).json({ error: 'Không thể tải thống kê.', details: err.message });
  }
});

// 7. Trigger Python crawler
app.post('/api/crawl', requireAdmin, (req, res) => {
  execFile('python', [path.join(ROOT_DIR, 'crawler', 'crawl_cases.py')], { cwd: ROOT_DIR }, async (err, stdout, stderr) => {
    if (err) {
      return res.status(500).json({ error: 'Lỗi khi chạy crawler', details: stderr || err.message });
    }
    try {
      const cases = readJson(CASES_FILE, []);
      await setStore('cases', CASES_FILE, cases);
      res.json({ message: stdout.trim(), totalCases: cases.length });
    } catch (e) {
      res.status(500).json({ error: 'Lỗi khi đồng bộ dữ liệu crawler.', details: e.message });
    }
  });
});

// 8. Nearest-case Chatbot
app.post('/api/chat', async (req, res) => {
  try {
    const { message = '', userLat = 21.0285, userLng = 105.8542 } = req.body || {};
    const q = normalizeVietnamese(message);
    const cases = await getStore('cases', CASES_FILE, []);

    const withDistance = (list) =>
      list.map((c) => ({
        ...c,
        distanceKm: hasValidCoords(c)
          ? Number(haversineKm(Number(userLat), Number(userLng), c.lat, c.lng).toFixed(2))
          : null,
      }));

    let filtered = withDistance(cases);

    if (q.includes('chua') || q.includes('can giup') || q.includes('can ho tro')) {
      filtered = filtered.filter((c) => c.supportStatus !== 'supported');
    }
    if (q.includes('da ho tro') || q.includes('da duoc giup')) {
      filtered = filtered.filter((c) => c.supportStatus === 'supported');
    }
    if (q.includes('ung thu') || q.includes('benh')) {
      filtered = filtered.filter(
        (c) => c.category === 'Bệnh hiểm nghèo' || normalizeVietnamese(c.story).includes('benh')
      );
    } else if (q.includes('tre') || q.includes('mo coi') || q.includes('be')) {
      filtered = filtered.filter((c) => c.category === 'Trẻ em mồ côi');
    } else if (q.includes('tai nan') || q.includes('dien giat')) {
      filtered = filtered.filter((c) => c.category === 'Tai nạn');
    } else if (q.includes('gia') || q.includes('neo don') || q.includes('cu')) {
      filtered = filtered.filter((c) => c.category === 'Người già neo đơn');
    }

    if (q.includes('ha noi')) {
      filtered = filtered.filter((c) => normalizeVietnamese(c.address).includes('ha noi'));
    } else if (q.includes('hcm') || q.includes('ho chi minh') || q.includes('sai gon')) {
      filtered = filtered.filter((c) => normalizeVietnamese(c.address).includes('ho chi minh'));
    } else if (q.includes('mien trung') || q.includes('phu yen') || q.includes('nghe an') || q.includes('da nang')) {
      filtered = filtered.filter((c) => c.region === 'Miền Trung');
    } else if (q.includes('mien nam') || q.includes('can tho') || q.includes('binh duong')) {
      filtered = filtered.filter((c) => c.region === 'Miền Nam');
    }

    if (filtered.length === 0) {
      filtered = withDistance(cases);
    }

    filtered.sort((a, b) => (a.distanceKm ?? Number.POSITIVE_INFINITY) - (b.distanceKm ?? Number.POSITIVE_INFINITY));
    const top = filtered.slice(0, 3);

    const summaryLines = top
      .map((c, i) => `${i + 1}. ${c.fullName} (${c.distanceKm !== null ? `${c.distanceKm} km` : 'Chưa có tọa độ'}) — ${c.address} [${c.source}]`)
      .join('\n');

    const reply =
      top.length > 0
        ? `Dựa trên vị trí hiện tại của bạn, đây là ${top.length} hoàn cảnh phù hợp và gần nhất:\n${summaryLines}\n\nBấm vào thẻ bên dưới để mở hồ sơ trên bản đồ.`
        : 'Hiện chưa tìm thấy hoàn cảnh phù hợp với tiêu chí bạn hỏi.';

    res.json({ reply, cases: top.map(toPublicCase) });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi trợ lý tìm kiếm.', details: err.message });
  }
});

// Serve built React frontend
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API route not found' });
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`WHoneed server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
