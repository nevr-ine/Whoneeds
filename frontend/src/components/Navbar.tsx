import React, { useState } from 'react';
import {
  BarChart3,
  Crosshair,
  HeartHandshake,
  Info,
  Map,
  MapPin,
  Moon,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { ActivePage } from '../types';

interface NavbarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  locationLabel: string;
  locationMethod: 'gps' | 'ip' | 'manual' | 'default';
  onRequestRealLocation: () => void;
  onSelectSearchedLocation: (lat: number, lng: number, label: string) => void;
  pendingCount: number;
  onOpenModeration: () => void;
  onTriggerCrawl: () => void;
  crawling: boolean;
}

interface GeoSearchResult {
  label: string;
  lat: number;
  lng: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  locationLabel,
  locationMethod,
  onRequestRealLocation,
  onSelectSearchedLocation,
  pendingCount,
  onOpenModeration,
  onTriggerCrawl,
  crawling,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [geoQuery, setGeoQuery] = useState('');
  const [geoResults, setGeoResults] = useState<GeoSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const methodTag =
    locationMethod === 'gps'
      ? 'GPS'
      : locationMethod === 'ip'
        ? 'IP'
        : locationMethod === 'manual'
          ? 'Thủ công'
          : 'Mặc định';

  const handleGeoSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (geoQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/geocode-search?q=${encodeURIComponent(geoQuery.trim())}`);
      if (res.ok) setGeoResults(await res.json());
    } finally {
      setSearching(false);
    }
  };

  return (
      <>
        <header className="navbar">
          <div className="navbar-left">
            <button className="brand-btn" onClick={() => onNavigate('map')} title="Trang chủ bản đồ">
              <img src="/assets/logo-world.svg" alt="Whoneeds?" className="brand-logo" />
              <span className="brand-name">Whoneeds?</span>
            </button>

            <nav className="nav-links">
              <button
                className={`nav-link-btn ${activePage === 'map' ? 'active' : ''}`}
                onClick={() => onNavigate('map')}
              >
                Bản đồ
              </button>
              <button
                className={`nav-link-btn ${activePage === 'upload' ? 'active' : ''}`}
                onClick={() => onNavigate('upload')}
              >
                Đề xuất
              </button>
              <button
                className={`nav-link-btn ${activePage === 'campaigns' ? 'active' : ''}`}
                onClick={() => onNavigate('campaigns')}
              >
                Chiến dịch
              </button>
              <button
                className={`nav-link-btn ${activePage === 'stats' ? 'active' : ''}`}
                onClick={() => onNavigate('stats')}
              >
                Thống kê
              </button>
              <button
                className={`nav-link-btn ${activePage === 'about' ? 'active' : ''}`}
                onClick={() => onNavigate('about')}
              >
                Giới thiệu
              </button>
            </nav>
          </div>

          <div className="navbar-right">
            <button
              className="location-pill"
              onClick={() => {
                setLocOpen((o) => !o);
                setMenuOpen(false);
              }}
              title="Đổi vị trí hoặc định vị GPS thực tế"
            >
              <MapPin size={14} color="#2563eb" style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {locationLabel} · {methodTag}
              </span>
            </button>

            {locOpen && (
              <div className="location-popover">
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                  Vị trí hiện tại của bạn
                </div>
                <button
                  className="btn-primary"
                  style={{ width: '100%', padding: '8px 12px', fontSize: 12.5, marginBottom: 10 }}
                  onClick={() => {
                    setLocOpen(false);
                    onRequestRealLocation();
                  }}
                >
                  <Crosshair size={14} /> Lấy vị trí GPS thực tế
                </button>

                <form onSubmit={handleGeoSearch} style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="form-input"
                    style={{ padding: '7px 10px', fontSize: 12.5 }}
                    placeholder="Gõ địa chỉ / phường / quận..."
                    value={geoQuery}
                    onChange={(e) => setGeoQuery(e.target.value)}
                  />
                  <button type="submit" className="btn-secondary" style={{ padding: '7px 10px' }}>
                    <Search size={14} />
                  </button>
                </form>

                {searching && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
                    Đang tìm địa chỉ...
                  </div>
                )}

                {geoResults.length > 0 && (
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 190, overflowY: 'auto' }}>
                    {geoResults.map((r, i) => (
                      <button
                        key={i}
                        className="avatar-menu-item"
                        style={{ fontSize: 12, padding: '7px 9px' }}
                        onClick={() => {
                          const shortLabel = r.label.split(',').slice(0, 2).join(', ');
                          onSelectSearchedLocation(r.lat, r.lng, shortLabel);
                          setLocOpen(false);
                        }}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              className="circle-icon-btn"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Chế độ sáng' : 'Chế độ tối'}
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            <button
              className="avatar-btn"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setLocOpen(false);
              }}
              title="Kiểm duyệt & Hệ thống"
            >
              <span>AD</span>
              {pendingCount > 0 && <span className="avatar-badge">{pendingCount}</span>}
            </button>

            {menuOpen && (
              <div className="avatar-menu">
                <button
                  className="avatar-menu-item mobile-only-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleDarkMode();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {darkMode ? <Sun size={17} color="#eab308" /> : <Moon size={17} color="#64748b" />}
                    {darkMode ? 'Chế độ sáng' : 'Chế độ tối'}
                  </span>
                </button>
                <button
                  className="avatar-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenModeration();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ShieldCheck size={17} color="#059669" />
                    Kiểm duyệt (Admin)
                  </span>
                  {pendingCount > 0 && <span className="badge badge-needed">{pendingCount} chờ</span>}
                </button>
                <button
                  className="avatar-menu-item"
                  disabled={crawling}
                  onClick={() => {
                    setMenuOpen(false);
                    onTriggerCrawl();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <RefreshCw size={16} color="#2563eb" />
                    {crawling ? 'Đang cập nhật...' : 'Cập nhật dữ liệu báo chí'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </header>

        <nav className="mobile-bottom-nav" aria-label="Điều hướng di động">
          <button
            className={`mobile-bottom-btn ${activePage === 'map' ? 'active' : ''}`}
            onClick={() => onNavigate('map')}
          >
            <Map size={19} />
            <span>Bản đồ</span>
          </button>
          <button
            className={`mobile-bottom-btn ${activePage === 'upload' ? 'active' : ''}`}
            onClick={() => onNavigate('upload')}
          >
            <PlusCircle size={19} />
            <span>Đề xuất</span>
          </button>
          <button
            className={`mobile-bottom-btn ${activePage === 'campaigns' ? 'active' : ''}`}
            onClick={() => onNavigate('campaigns')}
          >
            <HeartHandshake size={19} />
            <span>Chiến dịch</span>
          </button>
          <button
            className={`mobile-bottom-btn ${activePage === 'stats' ? 'active' : ''}`}
            onClick={() => onNavigate('stats')}
          >
            <BarChart3 size={19} />
            <span>Thống kê</span>
          </button>
          <button
            className={`mobile-bottom-btn ${activePage === 'about' ? 'active' : ''}`}
            onClick={() => onNavigate('about')}
          >
            <Info size={19} />
            <span>Giới thiệu</span>
          </button>
        </nav>
      </>
      );
};
