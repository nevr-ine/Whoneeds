import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Crosshair, ExternalLink, MapPin, Navigation, RotateCcw, ShieldCheck, X } from 'lucide-react';
import {
  ActivePage,
  CampaignItem,
  CaseItem,
  FilterState,
  LoadStatus,
  ModerationData,
  RouteData,
  StatsData,
} from './types';
import { normalizeVietnamese } from './utils/vietnamese';
import { canNavigateToCase, hasValidCoords } from './utils/locationPrecision';
import { Navbar } from './components/Navbar';
import { MapView } from './components/MapView';
import { DiscoverySidebar } from './components/DiscoverySidebar';
import { CaseModal } from './components/CaseModal';
import { UploadPage } from './components/UploadPage';
import { CampaignsPage } from './components/CampaignsPage';
import { StatsPage } from './components/StatsPage';
import { AboutPage } from './components/AboutPage';
import { ModerationModal } from './components/ModerationModal';
import { ChatbotWidget } from './components/ChatbotWidget';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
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

async function reverseGeocodeLabel(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=14&accept-language=vi`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data?.address || {};
    const part1 = addr.suburb || addr.quarter || addr.town || addr.city_district || addr.county;
    const part2 = addr.city || addr.state || addr.province;
    if (part1 && part2) return `${part1}, ${part2}`;
    return part2 || part1 || null;
  } catch {
    return null;
  }
}

const LOCATION_PREF_KEY = 'whoneeds_location_preference';
const MANUAL_LOCATION_KEY = 'whoneeds_manual_location';
const LEGACY_CONSENT_KEY = 'whoneeds_location_consent';

interface SavedManualLocation {
  lat: number;
  lng: number;
  label: string;
}

function readSavedManualLocation(): SavedManualLocation | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(MANUAL_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      typeof parsed?.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed?.lng === 'number' &&
      Number.isFinite(parsed.lng)
    ) {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        label: typeof parsed.label === 'string' && parsed.label.trim() ? parsed.label.trim() : 'Vị trí đã chọn',
      };
    }
  } catch {
    // ignore invalid JSON
  }
  return null;
}

export function App() {
  const [activePage, setActivePage] = useState<ActivePage>('map');
  const [darkMode, setDarkMode] = useState(false);
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [casesStatus, setCasesStatus] = useState<LoadStatus>('loading');
  const [casesError, setCasesError] = useState<string | null>(null);

  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [campaignsStatus, setCampaignsStatus] = useState<LoadStatus>('loading');
  const [campaignsError, setCampaignsError] = useState<string | null>(null);

  const [stats, setStats] = useState<StatsData | null>(null);
  const [statsStatus, setStatsStatus] = useState<LoadStatus>('loading');
  const [statsError, setStatsError] = useState<string | null>(null);

  const [moderation, setModeration] = useState<ModerationData>({
    uploads: [],
    supportReports: [],
  });
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const initialManual = useMemo(() => readSavedManualLocation(), []);
  const [userLocation, setUserLocation] = useState<[number, number]>(() =>
    initialManual ? [initialManual.lat, initialManual.lng] : [21.0285, 105.8542]
  );
  const [locationLabel, setLocationLabel] = useState<string>(() =>
    initialManual ? initialManual.label : 'Hà Nội'
  );
  const [locationMethod, setLocationMethod] = useState<'gps' | 'ip' | 'manual' | 'default'>(() =>
    initialManual ? 'manual' : 'default'
  );

  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);
  const [selectedCase, setSelectedCase] = useState<CaseItem | null>(null);

  const [routeTarget, setRouteTarget] = useState<CaseItem | null>(null);
  const [routeOrigin, setRouteOrigin] = useState<[number, number] | null>(null);
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [stepsExpanded, setStepsExpanded] = useState(false);

  const routeTargetRef = useRef<CaseItem | null>(null);
  routeTargetRef.current = routeTarget;
  const routeRequestIdRef = useRef(0);
  const routeAbortRef = useRef<AbortController | null>(null);
  const consentDialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasConsentOpenRef = useRef(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 900 : false
  );
  const [refreshingCampaigns, setRefreshingCampaigns] = useState(false);
  const [moderationOpen, setModerationOpen] = useState(false);
  const [crawling, setCrawling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [locationConsentOpen, setLocationConsentOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !readSavedManualLocation() && localStorage.getItem(LOCATION_PREF_KEY) !== 'gps';
  });

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    category: 'all',
    region: 'all',
    timeframe: 'nearest',
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4200);
  }, []);

  const loadModeration = useCallback(async (token: string) => {
    try {
      const modRes = await fetch('/api/moderation', {
        headers: { 'x-admin-token': token },
      });
      if (modRes.status === 401) {
        setAdminToken(null);
        return;
      }
      if (modRes.ok) {
        setModeration(await modRes.json());
      }
    } catch {
      // silent retry
    }
  }, []);

  const loadCases = useCallback(async () => {
    setCasesStatus('loading');
    setCasesError(null);
    try {
      const res = await fetch('/api/cases');
      if (!res.ok) {
        let msg = `Không thể tải danh sách hoàn cảnh (HTTP ${res.status}).`;
        try {
          const errBody = await res.json();
          if (errBody?.error) msg = errBody.error;
        } catch {
          // ignore parse error
        }
        throw new Error(msg);
      }
      const data = await res.json();
      setCases(Array.isArray(data) ? data : []);
      setCasesStatus('ready');
    } catch (err) {
      setCasesError(err instanceof Error ? err.message : 'Không thể tải danh sách hoàn cảnh.');
      setCasesStatus('error');
    }
  }, []);

  const loadCampaigns = useCallback(async () => {
    setCampaignsStatus('loading');
    setCampaignsError(null);
    try {
      const res = await fetch('/api/campaigns');
      if (!res.ok) {
        let msg = `Không thể tải danh sách chiến dịch (HTTP ${res.status}).`;
        try {
          const errBody = await res.json();
          if (errBody?.error) msg = errBody.error;
        } catch {
          // ignore parse error
        }
        throw new Error(msg);
      }
      const data = await res.json();
      setCampaigns(Array.isArray(data) ? data : []);
      setCampaignsStatus('ready');
    } catch (err) {
      setCampaignsError(err instanceof Error ? err.message : 'Không thể tải danh sách chiến dịch.');
      setCampaignsStatus('error');
    }
  }, []);

  const loadStats = useCallback(async () => {
    setStatsStatus('loading');
    setStatsError(null);
    try {
      const res = await fetch('/api/stats');
      if (!res.ok) {
        let msg = `Không thể tải thống kê (HTTP ${res.status}).`;
        try {
          const errBody = await res.json();
          if (errBody?.error) msg = errBody.error;
        } catch {
          // ignore parse error
        }
        throw new Error(msg);
      }
      const data = await res.json();
      setStats(data);
      setStatsStatus('ready');
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Không thể tải thống kê.');
      setStatsStatus('error');
    }
  }, []);

  const loadAllData = useCallback(async () => {
    const tasks: Promise<unknown>[] = [loadCases(), loadCampaigns(), loadStats()];
    if (adminToken) {
      tasks.push(loadModeration(adminToken));
    }
    await Promise.allSettled(tasks);
  }, [adminToken, loadCampaigns, loadCases, loadModeration, loadStats]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const startDirectionsFrom = useCallback(
    async (target: CaseItem, origin: [number, number]) => {
      if (!canNavigateToCase(target)) {
        showToast('Hoàn cảnh này chưa có tọa độ xác minh để chỉ đường chính xác.');
        return;
      }

      const reqId = ++routeRequestIdRef.current;
      routeAbortRef.current?.abort();
      const controller = new AbortController();
      routeAbortRef.current = controller;

      setSelectedCase(null);
      setRouteTarget(target);
      setRouteOrigin(origin);
      setRouteData(null);
      setRouteError(null);
      setRoutingLoading(true);
      setStepsExpanded(false);

      try {
        const res = await fetch(
          `/api/route?fromLat=${origin[0]}&fromLng=${origin[1]}&toLat=${target.lat}&toLng=${target.lng}`,
          { signal: controller.signal }
        );
        const data = await res.json().catch(() => ({}));
        if (routeRequestIdRef.current !== reqId) return;

        if (res.ok && data.geometry) {
          setRouteData(data);
          setRouteError(null);
        } else {
          setRouteData(null);
          setRouteError(data.error || 'Không thể tính lộ trình OSRM.');
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError' || routeRequestIdRef.current !== reqId) {
          return;
        }
        setRouteData(null);
        setRouteError('Lỗi kết nối tới dịch vụ chỉ đường OSRM.');
      } finally {
        if (routeRequestIdRef.current === reqId) {
          setRoutingLoading(false);
        }
      }
    },
    [showToast]
  );

  const recalculateRouteForNewOrigin = useCallback(
    (nextOrigin: [number, number]) => {
      const currentTarget = routeTargetRef.current;
      if (!currentTarget) return;
      void startDirectionsFrom(currentTarget, nextOrigin);
    },
    [startDirectionsFrom]
  );

  const fallbackToIpLocation = useCallback(
    async (announce = false) => {
      try {
        const res = await fetch('/api/geolocate-ip');
        if (res.ok) {
          const data = await res.json();
          const coords: [number, number] = [data.lat, data.lng];
          setUserLocation(coords);
          setLocationLabel(data.city || 'Việt Nam');
          setLocationMethod(data.method === 'ip' ? 'ip' : 'default');
          setFlyToTarget({ lat: coords[0], lng: coords[1], zoom: 12 });
          recalculateRouteForNewOrigin(coords);
          if (announce) {
            showToast(`Đã định vị khu vực thực tế của bạn qua IP: ${data.city}.`);
          }
        }
      } catch {
        // keep default
      }
    },
    [recalculateRouteForNewOrigin, showToast]
  );

  const requestRealGeolocation = useCallback(
    (announce = true) => {
      if (!navigator.geolocation) {
        fallbackToIpLocation(announce);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          localStorage.setItem(LOCATION_PREF_KEY, 'gps');
          localStorage.removeItem(MANUAL_LOCATION_KEY);
          localStorage.removeItem(LEGACY_CONSENT_KEY);
          const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          setUserLocation(coords);
          setLocationMethod('gps');
          setFlyToTarget({ lat: coords[0], lng: coords[1], zoom: 13 });
          recalculateRouteForNewOrigin(coords);
          const label = await reverseGeocodeLabel(coords[0], coords[1]);
          setLocationLabel(label || `${coords[0].toFixed(3)}, ${coords[1].toFixed(3)}`);
          if (announce) showToast('Đã cập nhật vị trí GPS thực tế của bạn.');
        },
        (err) => {
          if (announce && err.code === 1) {
            showToast(
              'Trình duyệt/Windows đang chặn quyền Vị trí. Hãy cho phép Location trên thanh địa chỉ hoặc bấm ô vị trí góc phải trên để gõ địa chỉ của bạn.'
            );
            return;
          }
          fallbackToIpLocation(false);
          if (announce) {
            showToast(
              'Máy tính chưa bật GPS, đang dùng vị trí gần đúng theo IP — bạn có thể gõ địa chỉ chính xác ở ô vị trí phía trên.'
            );
          }
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    },
    [fallbackToIpLocation, recalculateRouteForNewOrigin, showToast]
  );

  useEffect(() => {
    if (!readSavedManualLocation() && localStorage.getItem(LOCATION_PREF_KEY) === 'gps') {
      requestRealGeolocation(false);
    }
  }, [requestRealGeolocation]);

  const handleAcceptLocation = useCallback(() => {
    setLocationConsentOpen(false);
    requestRealGeolocation(true);
  }, [requestRealGeolocation]);

  const handleDeclineLocation = useCallback(() => {
    localStorage.removeItem(LOCATION_PREF_KEY);
    localStorage.removeItem(MANUAL_LOCATION_KEY);
    localStorage.removeItem(LEGACY_CONSENT_KEY);
    setLocationConsentOpen(false);
  }, []);

  useEffect(() => {
    if (locationConsentOpen) {
      wasConsentOpenRef.current = true;
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      const dialog = consentDialogRef.current;
      if (!dialog) return;

      const focusTimer = window.setTimeout(() => {
        const focusables = dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          focusables[0].focus();
        } else {
          dialog.focus();
        }
      }, 0);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          handleDeclineLocation();
          return;
        }
        if (e.key !== 'Tab') return;
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!dialog.contains(active)) {
          e.preventDefault();
          first.focus();
          return;
        }
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => {
        window.clearTimeout(focusTimer);
        document.removeEventListener('keydown', handleKeyDown);
      };
    } else if (wasConsentOpenRef.current) {
      wasConsentOpenRef.current = false;
      const prev = previousFocusRef.current;
      if (
        prev &&
        prev !== document.body &&
        prev !== document.documentElement &&
        document.contains(prev)
      ) {
        prev.focus();
      } else {
        const fallback = document.querySelector<HTMLElement>('.location-pill, .brand-btn');
        fallback?.focus();
      }
      previousFocusRef.current = null;
    }
  }, [handleDeclineLocation, locationConsentOpen]);

  const handleUserLocationChange = useCallback(
    async (coords: [number, number], method: 'gps' | 'manual') => {
      setUserLocation(coords);
      setLocationMethod(method);
      setLocationConsentOpen(false);
      recalculateRouteForNewOrigin(coords);
      const label = await reverseGeocodeLabel(coords[0], coords[1]);
      const finalLabel = label || `${coords[0].toFixed(3)}, ${coords[1].toFixed(3)}`;
      setLocationLabel(finalLabel);
      if (method === 'manual') {
        localStorage.setItem(
          MANUAL_LOCATION_KEY,
          JSON.stringify({ lat: coords[0], lng: coords[1], label: finalLabel })
        );
        localStorage.removeItem(LOCATION_PREF_KEY);
      } else {
        localStorage.setItem(LOCATION_PREF_KEY, 'gps');
        localStorage.removeItem(MANUAL_LOCATION_KEY);
      }
      localStorage.removeItem(LEGACY_CONSENT_KEY);
    },
    [recalculateRouteForNewOrigin]
  );

  const handleSelectSearchedLocation = useCallback(
    (lat: number, lng: number, label: string) => {
      const coords: [number, number] = [lat, lng];
      localStorage.setItem(MANUAL_LOCATION_KEY, JSON.stringify({ lat, lng, label }));
      localStorage.removeItem(LOCATION_PREF_KEY);
      localStorage.removeItem(LEGACY_CONSENT_KEY);
      setLocationConsentOpen(false);
      setUserLocation(coords);
      setLocationLabel(label);
      setLocationMethod('manual');
      setFlyToTarget({ lat, lng, zoom: 14 });
      recalculateRouteForNewOrigin(coords);
    },
    [recalculateRouteForNewOrigin]
  );

  const cancelDirections = useCallback(() => {
    routeRequestIdRef.current += 1;
    routeAbortRef.current?.abort();
    routeAbortRef.current = null;
    setRouteTarget(null);
    setRouteOrigin(null);
    setRouteData(null);
    setRouteError(null);
    setRoutingLoading(false);
    setStepsExpanded(false);
  }, []);

  const handleStartDirections = useCallback(
    async (target: CaseItem) => {
      await startDirectionsFrom(target, userLocation);
    },
    [startDirectionsFrom, userLocation]
  );

  const filteredCases = useMemo(() => {
    let list = cases.map((c) => ({
      ...c,
      distanceKm: hasValidCoords(c)
        ? haversineKm(userLocation[0], userLocation[1], c.lat, c.lng)
        : null,
    }));

    if (filters.search.trim()) {
      const q = normalizeVietnamese(filters.search);
      list = list.filter((c) => {
        const hay = normalizeVietnamese(
          `${c.fullName} ${c.title || ''} ${c.address} ${c.story} ${c.source} ${c.region} ${c.category}`
        );
        return hay.includes(q);
      });
    }

    if (filters.category === 'needed') {
      list = list.filter((c) => c.supportStatus !== 'supported');
    } else if (filters.category === 'supported') {
      list = list.filter((c) => c.supportStatus === 'supported');
    } else if (filters.category !== 'all') {
      list = list.filter((c) => c.category === filters.category);
    }

    if (filters.region === 'Hà Nội') {
      list = list.filter((c) => normalizeVietnamese(c.address).includes('ha noi'));
    } else if (filters.region === 'TP. Hồ Chí Minh') {
      list = list.filter((c) => normalizeVietnamese(c.address).includes('ho chi minh'));
    } else if (filters.region !== 'all') {
      list = list.filter((c) => c.region === filters.region);
    }

    if (filters.timeframe === '7d' || filters.timeframe === '30d') {
      const days = filters.timeframe === '7d' ? 7 : 30;
      const cutoff = Date.now() - days * 86400 * 1000;
      list = list.filter((c) => new Date(c.publishedAt).getTime() >= cutoff);
    }

    if (filters.timeframe === 'nearest') {
      list.sort(
        (a, b) =>
          (a.distanceKm ?? Number.POSITIVE_INFINITY) -
          (b.distanceKm ?? Number.POSITIVE_INFINITY)
      );
    } else {
      list.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
    }

    return list;
  }, [cases, filters, userLocation]);

  const resetFilters = useCallback(() => {
    setFilters({
      search: '',
      category: 'all',
      region: 'all',
      timeframe: 'nearest',
    });
  }, []);

  const pendingCount = useMemo(() => {
    return (
      moderation.uploads.filter((u) => u.status === 'pending').length +
      moderation.supportReports.filter((r) => r.status === 'pending').length
    );
  }, [moderation]);

  const handleModerationAction = async (
    type: 'upload' | 'support',
    id: string,
    action: 'approve' | 'reject'
  ) => {
    if (!adminToken) return;
    const res = await fetch(`/api/moderation/${type}/${id}/${action}`, {
      method: 'POST',
      headers: { 'x-admin-token': adminToken },
    });
    const data = await res.json();
    if (res.ok) {
      showToast(data.message);
      await loadAllData();
    } else {
      showToast(data.error || 'Không thể thực hiện thao tác.');
    }
  };

  const handleTriggerCrawl = async () => {
    setCrawling(true);
    try {
      const res = await fetch('/api/crawl', {
        method: 'POST',
        headers: adminToken ? { 'x-admin-token': adminToken } : {},
      });
      const data = await res.json();
      if (res.status === 401) {
        showToast('Vui lòng xác thực Kiểm duyệt viên (Admin) trước khi thực hiện.');
        setModerationOpen(true);
        return;
      }
      if (res.ok) {
        showToast(data.message || `Đã cập nhật ${data.totalCases} hoàn cảnh.`);
        await loadAllData();
      } else {
        showToast(data.error || 'Lỗi khi crawl dữ liệu.');
      }
    } finally {
      setCrawling(false);
    }
  };

  const handleRefreshCampaigns = useCallback(async () => {
    setRefreshingCampaigns(true);
    try {
      const res = await fetch('/api/campaigns/refresh', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.campaigns)) {
        setCampaigns(data.campaigns);
        setCampaignsStatus('ready');
        setCampaignsError(null);
        showToast(data.message || `Đã cập nhật ${data.campaigns.length} chiến dịch đang gây quỹ.`);
      } else {
        showToast(data.error || 'Không thể cập nhật chiến dịch.');
      }
    } catch {
      showToast('Lỗi kết nối khi cập nhật chiến dịch.');
    } finally {
      setRefreshingCampaigns(false);
    }
  }, [showToast]);

  const handleNavigate = useCallback(
    (nextPage: ActivePage) => {
      if (nextPage !== 'map') {
        setSelectedCase(null);
      } else if (activePage !== 'map') {
        const hasLocation =
          Boolean(readSavedManualLocation()) ||
          localStorage.getItem(LOCATION_PREF_KEY) === 'gps' ||
          locationMethod === 'gps' ||
          locationMethod === 'manual';
        if (!hasLocation) {
          setLocationConsentOpen(true);
        }
      }
      setActivePage(nextPage);
    },
    [activePage, locationMethod]
  );

  const handleFocusCase = (c: CaseItem) => {
    setActivePage('map');
    if (hasValidCoords(c)) {
      setFlyToTarget({ lat: c.lat, lng: c.lng, zoom: 14 });
    }
    setSelectedCase(c);
  };

  const selectedDistance =
    selectedCase && hasValidCoords(selectedCase)
      ? haversineKm(userLocation[0], userLocation[1], selectedCase.lat, selectedCase.lng)
      : null;

  return (
    <>
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        locationLabel={locationLabel}
        locationMethod={locationMethod}
        onRequestRealLocation={() => requestRealGeolocation(true)}
        onSelectSearchedLocation={handleSelectSearchedLocation}
        pendingCount={pendingCount}
        onOpenModeration={() => setModerationOpen(true)}
        onTriggerCrawl={handleTriggerCrawl}
        crawling={crawling}
      />

      <main className="main-content">
        {activePage === 'map' && (
          <div className="map-layout">
            <DiscoverySidebar
              cases={filteredCases}
              totalRawCount={cases.length}
              loadStatus={casesStatus}
              loadError={casesError}
              onRetry={loadCases}
              onResetFilters={resetFilters}
              filters={filters}
              onChangeFilters={setFilters}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
              selectedCaseId={selectedCase?.id ?? null}
              onSelectCase={handleFocusCase}
            />

            <div className="map-wrapper">
              <MapView
                cases={filteredCases}
                userLocation={userLocation}
                flyToTarget={flyToTarget}
                routeData={routeData}
                darkMode={darkMode}
                onSelectCase={(c) => setSelectedCase(c)}
                onUserLocationChange={handleUserLocationChange}
              />

              <button className="locate-fab" onClick={() => requestRealGeolocation(true)}>
                <Crosshair size={16} color="#2563eb" />
                <span>Định vị GPS thực tế</span>
              </button>

              {routeTarget && (
                <div className="directions-banner" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Navigation size={20} color={routeError ? '#e11d48' : '#2563eb'} style={{ flexShrink: 0 }} />
                    <div style={{ fontSize: 13.5, flex: 1, minWidth: 150 }}>
                      <strong>Tới {routeTarget.fullName}</strong>
                      <div style={{ color: routeError ? 'var(--urgent)' : 'var(--text-secondary)', fontSize: 12.5 }}>
                        {routingLoading
                          ? 'Đang tính lộ trình đường bộ thực tế (OSRM)...'
                          : routeError
                            ? routeError
                            : routeData
                              ? `${routeData.distanceKm} km · Khoảng ${routeData.durationMin} phút đi xe`
                              : 'Đang chuẩn bị lộ trình...'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {!routingLoading && routeError && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '6px 10px', fontSize: 12 }}
                          onClick={() => handleStartDirections(routeTarget)}
                        >
                          <RotateCcw size={13} /> Thử lại
                        </button>
                      )}
                      {!routingLoading && routeData && routeData.steps.length > 0 && (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => setStepsExpanded((s) => !s)}
                        >
                          {stepsExpanded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                          {routeData.steps.length} bước
                        </button>
                      )}
                      {canNavigateToCase(routeTarget) && (
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&origin=${(routeOrigin ?? userLocation)[0]},${(routeOrigin ?? userLocation)[1]}&destination=${routeTarget.lat},${routeTarget.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary"
                          style={{ padding: '6px 11px', fontSize: 12 }}
                        >
                          Google Maps <ExternalLink size={12} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={cancelDirections}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--text-secondary)',
                          padding: 4,
                        }}
                        aria-label="Tắt chỉ đường"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>

                  {stepsExpanded && routeData && !routingLoading && !routeError && (
                    <div className="directions-steps-list">
                      {routeData.steps.map((st, idx) => (
                        <div key={idx} className="direction-step-row">
                          <span>{idx + 1}. {st.instruction}</span>
                          <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>{st.distanceLabel}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <ChatbotWidget userLocation={userLocation} onSelectCase={handleFocusCase} />
            </div>
          </div>
        )}

        {activePage === 'upload' && <UploadPage onSubmitted={loadAllData} />}
        {activePage === 'campaigns' && (
          <CampaignsPage
            campaigns={campaigns}
            loadStatus={campaignsStatus}
            loadError={campaignsError}
            onRetry={loadCampaigns}
            onRefresh={handleRefreshCampaigns}
            refreshing={refreshingCampaigns}
          />
        )}
        {activePage === 'stats' && (
          <StatsPage stats={stats} loadStatus={statsStatus} loadError={statsError} onRetry={loadStats} />
        )}
        {activePage === 'about' && <AboutPage />}
      </main>

      {activePage === 'map' && selectedCase && (
        <CaseModal
          caseItem={selectedCase}
          distanceKm={selectedDistance}
          onClose={() => setSelectedCase(null)}
          onStartDirections={handleStartDirections}
          onSupportSubmitted={(msg) => {
            showToast(msg);
            loadAllData();
          }}
        />
      )}

      {moderationOpen && (
        <ModerationModal
          data={moderation}
          adminToken={adminToken}
          onAuthenticated={(token) => {
            setAdminToken(token);
            void loadModeration(token);
          }}
          onClose={() => setModerationOpen(false)}
          onAction={handleModerationAction}
        />
      )}

      {locationConsentOpen && (
        <div className="modal-backdrop">
          <div
            ref={consentDialogRef}
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-consent-title"
            aria-describedby="location-consent-desc"
            tabIndex={-1}
            style={{ maxWidth: 460, textAlign: 'left' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: 'var(--brand-soft)',
                  color: 'var(--brand)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <MapPin size={22} />
              </div>
              <div>
                <h2 id="location-consent-title" style={{ fontSize: 18.5, fontWeight: 800, margin: 0 }}>
                  Cho phép cung cấp vị trí
                </h2>
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Hiển thị các hoàn cảnh khó khăn gần bạn nhất
                </span>
              </div>
            </div>

            <p id="location-consent-desc" style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text-secondary)', marginBottom: 14 }}>
              Whoneeds? cần truy cập vị trí hiện tại của bạn để sắp xếp các hoàn cảnh gần bạn và hỗ trợ chỉ đường trên bản đồ.
            </p>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '12px 14px',
                borderRadius: 12,
                background: 'var(--brand-soft)',
                border: '1px solid var(--brand-soft-border)',
                color: 'var(--text-primary)',
                fontSize: 13.5,
                lineHeight: 1.55,
                marginBottom: 20,
              }}
            >
              <ShieldCheck size={18} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Không lưu trữ thông tin cá nhân:</strong> vị trí của bạn chỉ phục vụ mục đích chỉ đường và cung cấp thông tin các hoàn cảnh gần bạn, hoàn toàn không lưu lại trên máy chủ.
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn-secondary" style={{ minHeight: 40 }} onClick={handleDeclineLocation}>
                Để sau
              </button>
              <button type="button" className="btn-primary" style={{ minHeight: 40 }} onClick={handleAcceptLocation}>
                Đồng ý cung cấp vị trí
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#0f172a',
            color: '#ffffff',
            padding: '10px 20px',
            borderRadius: 999,
            fontSize: 13.5,
            fontWeight: 600,
            boxShadow: '0 10px 24px rgba(0,0,0,0.28)',
            zIndex: 2000,
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}

export default App;
