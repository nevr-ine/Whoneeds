import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, RotateCcw, Search } from 'lucide-react';
import { CaseItem, FilterState, LoadStatus } from '../types';
import { FALLBACK_CASE_IMAGE } from '../utils/imageCompress';
import { getLocationPrecision } from '../utils/locationPrecision';

const PAGE_SIZE = 60;

interface DiscoverySidebarProps {
  cases: (CaseItem & { distanceKm: number | null })[];
  totalRawCount: number;
  loadStatus: LoadStatus;
  loadError: string | null;
  onRetry: () => void;
  onResetFilters: () => void;
  filters: FilterState;
  onChangeFilters: (next: FilterState) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  selectedCaseId: string | null;
  onSelectCase: (c: CaseItem) => void;
}

const CHIPS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'needed', label: 'Chưa hỗ trợ' },
  { key: 'supported', label: 'Đã hỗ trợ' },
  { key: 'Bệnh hiểm nghèo', label: 'Bệnh hiểm nghèo' },
  { key: 'Trẻ em mồ côi', label: 'Trẻ em' },
  { key: 'Tai nạn', label: 'Tai nạn' },
  { key: 'Người già neo đơn', label: 'Người già' },
];

export const DiscoverySidebar: React.FC<DiscoverySidebarProps> = ({
  cases,
  totalRawCount,
  loadStatus,
  loadError,
  onRetry,
  onResetFilters,
  filters,
  onChangeFilters,
  collapsed,
  onToggleCollapse,
  selectedCaseId,
  onSelectCase,
}) => {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const listRef = useRef<HTMLDivElement | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    if (listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [filters]);

  useEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;
    if (collapsed && aside.contains(document.activeElement)) {
      toggleBtnRef.current?.focus();
    }
    (aside as HTMLElement & { inert: boolean }).inert = collapsed;
  }, [collapsed]);

  const visibleCases = cases.slice(0, visibleCount);
  const hasMore = visibleCount < cases.length;
  const hasActiveFilter =
    filters.search.trim() !== '' ||
    filters.category !== 'all' ||
    filters.region !== 'all' ||
    filters.timeframe !== 'nearest';

  return (
    <>
      <aside
        id="discovery-sidebar-panel"
        ref={asideRef}
        aria-hidden={collapsed}
        className={`discovery-sidebar ${collapsed ? 'collapsed' : ''}`}
      >
        <div className="sidebar-header">
          <div className="search-box-wrap">
            <Search size={16} />
            <input
              className="search-input"
              placeholder="Tìm tên, tỉnh/huyện, hoàn cảnh..."
              value={filters.search}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            />
          </div>

          <div className="chip-row">
            {CHIPS.map((chip) => (
              <button
                key={chip.key}
                className={`filter-chip ${filters.category === chip.key ? 'active' : ''}`}
                onClick={() => onChangeFilters({ ...filters, category: chip.key })}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <select
              className="form-input"
              style={{ padding: '6px 10px', fontSize: 12.5 }}
              value={filters.region}
              onChange={(e) => onChangeFilters({ ...filters, region: e.target.value })}
            >
              <option value="all">Tất cả vùng miền</option>
              <option value="Hà Nội">Hà Nội</option>
              <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
              <option value="Miền Bắc">Miền Bắc</option>
              <option value="Miền Trung">Miền Trung</option>
              <option value="Miền Nam">Miền Nam</option>
            </select>

            <select
              className="form-input"
              style={{ padding: '6px 10px', fontSize: 12.5 }}
              value={filters.timeframe}
              onChange={(e) => onChangeFilters({ ...filters, timeframe: e.target.value })}
            >
              <option value="nearest">Gần tôi nhất</option>
              <option value="all">Mới cập nhật</option>
              <option value="7d">7 ngày qua</option>
              <option value="30d">30 ngày qua</option>
            </select>
          </div>
        </div>

        <div className="sidebar-meta-row">
          <span>
            {loadStatus === 'loading' ? (
              'Đang tải dữ liệu...'
            ) : loadStatus === 'error' ? (
              'Lỗi tải danh sách'
            ) : (
              <>
                Hiển thị <strong>{visibleCases.length}</strong> / <strong>{cases.length}</strong> hoàn cảnh
              </>
            )}
          </span>
          <span>Sắp xếp: {filters.timeframe === 'nearest' ? 'Khoảng cách' : 'Mới cập nhật'}</span>
        </div>

        <div className="sidebar-list" ref={listRef}>
          {loadStatus === 'loading' && (
            <div className="empty-state-card">
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Đang tải danh sách hoàn cảnh...</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Vui lòng chờ trong giây lát.
              </div>
            </div>
          )}

          {loadStatus === 'error' && (
            <div className="empty-state-card error">
              <div style={{ fontWeight: 700, color: 'var(--urgent)', marginBottom: 6 }}>
                Không thể tải danh sách hoàn cảnh
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
                {loadError || 'Đã xảy ra lỗi kết nối máy chủ.'}
              </div>
              <button type="button" className="btn-primary" style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={onRetry}>
                <RotateCcw size={14} /> Thử lại
              </button>
            </div>
          )}

          {loadStatus === 'ready' && cases.length === 0 && (
            <div className="empty-state-card">
              <div style={{ fontWeight: 700, marginBottom: 6 }}>
                {totalRawCount === 0 ? 'Chưa có hoàn cảnh nào' : 'Không tìm thấy kết quả phù hợp'}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
                {totalRawCount === 0
                  ? 'Hệ thống hiện chưa có hồ sơ nào được duyệt.'
                  : 'Thử xóa bớt bộ lọc hoặc đổi từ khóa tìm kiếm.'}
              </div>
              {hasActiveFilter && totalRawCount > 0 && (
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ padding: '7px 14px', fontSize: 12.5 }}
                  onClick={onResetFilters}
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          )}

          {loadStatus === 'ready' &&
            visibleCases.map((c) => {
              const precision = getLocationPrecision(c);
              return (
                <button
                  key={c.id}
                  className={`case-list-card ${selectedCaseId === c.id ? 'selected' : ''}`}
                  onClick={() => onSelectCase(c)}
                >
                  <img
                    src={c.imageUrl}
                    alt={c.fullName}
                    className="case-list-thumb"
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CASE_IMAGE;
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 3,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {c.fullName}
                      </span>
                      {precision === 'unverified' || c.distanceKm === null ? (
                        <span
                          className="badge badge-unverified"
                          style={{ padding: '2px 7px', fontSize: 11, flexShrink: 0 }}
                        >
                          Chưa có tọa độ
                        </span>
                      ) : (
                        <span
                          className="badge badge-distance"
                          style={{ padding: '2px 7px', fontSize: 11, flexShrink: 0 }}
                        >
                          {precision === 'estimated' ? '~' : ''}
                          {c.distanceKm.toFixed(1)} km
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        marginBottom: 5,
                      }}
                    >
                      <MapPin size={12} style={{ flexShrink: 0 }} />
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {c.address}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className="badge badge-source" style={{ padding: '2px 7px', fontSize: 10.5 }}>
                        {c.source}
                      </span>
                      <span
                        className={`badge ${
                          c.supportStatus === 'supported' ? 'badge-supported' : 'badge-needed'
                        }`}
                        style={{ padding: '2px 7px', fontSize: 10.5 }}
                      >
                        {c.supportStatus === 'supported' ? 'Đã hỗ trợ' : 'Cần hỗ trợ'}
                      </span>
                      {precision === 'estimated' && (
                        <span className="badge badge-estimated" style={{ padding: '2px 7px', fontSize: 10.5 }}>
                          Vị trí ước lượng
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}

          {loadStatus === 'ready' && hasMore && (
            <button
              type="button"
              className="btn-secondary"
              style={{ width: '100%', padding: '9px 14px', fontSize: 13 }}
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            >
              Xem thêm ({Math.min(PAGE_SIZE, cases.length - visibleCount)} / {cases.length - visibleCount} còn lại)
            </button>
          )}
        </div>
      </aside>

      <button
        ref={toggleBtnRef}
        type="button"
        className={`sidebar-toggle-tab ${collapsed ? 'collapsed' : ''}`}
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-controls="discovery-sidebar-panel"
        aria-label={collapsed ? 'Mở danh sách hoàn cảnh' : 'Thu gọn danh sách hoàn cảnh'}
        title={collapsed ? 'Mở danh sách hoàn cảnh' : 'Thu gọn danh sách'}
      >
        {collapsed ? (
          <>
            <ChevronRight size={16} />
            <span className="sidebar-toggle-label">Danh sách</span>
          </>
        ) : (
          <ChevronLeft size={16} />
        )}
      </button>
    </>
  );
};
