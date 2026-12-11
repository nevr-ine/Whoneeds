import React, { useMemo, useState } from 'react';
import { ExternalLink, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { CampaignItem, LoadStatus } from '../types';
import { FALLBACK_CASE_IMAGE } from '../utils/imageCompress';
import { normalizeVietnamese } from '../utils/vietnamese';

interface CampaignsPageProps {
  campaigns: CampaignItem[];
  loadStatus: LoadStatus;
  loadError: string | null;
  onRetry: () => void;
  onRefresh: () => Promise<void>;
  refreshing: boolean;
}

const REGION_OPTIONS = ['all', 'Toàn quốc', 'Miền Bắc', 'Miền Trung', 'Miền Nam'];

const SOURCE_OPTIONS = [
  { key: 'all', label: 'Tất cả nguồn' },
  { key: 'givenow-', label: 'GiveNow' },
  { key: 'momo-', label: 'MoMo' },
  { key: 'hope-', label: 'Quỹ Hy Vọng' },
];

export const CampaignsPage: React.FC<CampaignsPageProps> = ({
  campaigns,
  loadStatus,
  loadError,
  onRetry,
  onRefresh,
  refreshing,
}) => {
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');

  const formatVnd = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' đ';

  const visible = useMemo(() => {
    const q = normalizeVietnamese(search);
    return campaigns.filter((c) => {
      if (regionFilter !== 'all' && c.region !== regionFilter) return false;
      if (sourceFilter !== 'all' && !c.id.startsWith(sourceFilter)) return false;
      if (q) {
        const hay = normalizeVietnamese(`${c.title} ${c.organizer} ${c.category} ${c.region} ${c.description}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campaigns, regionFilter, sourceFilter, search]);

  const resetCampaignFilters = () => {
    setSearch('');
    setRegionFilter('all');
    setSourceFilter('all');
  };

  return (
    <div className="page-container">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 14,
          marginBottom: 18,
        }}
      >
        <div>
          <h1 className="page-title" style={{ marginBottom: 6 }}>
            Các chiến dịch ủng hộ cộng đồng
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>
            Tổng hợp các chiến dịch đang gây quỹ từ GiveNow, Trái Tim MoMo &amp; Quỹ Hy Vọng (VnExpress)
          </p>
        </div>

        <button
          className="btn-secondary"
          style={{ padding: '9px 14px', fontSize: 13 }}
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RefreshCw size={15} />
          {refreshing ? 'Đang tải...' : 'Cập nhật mới nhất'}
        </button>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          marginBottom: 22,
          padding: 16,
          borderRadius: 14,
          border: '1px solid var(--border-color)',
          background: 'var(--bg-surface)',
        }}
      >
        <div style={{ position: 'relative', maxWidth: 460 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            className="form-input"
            style={{ paddingLeft: 36 }}
            placeholder="Tìm theo tên chiến dịch, quỹ, địa phương..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', marginRight: 4 }}>
            Khu vực:
          </span>
          {REGION_OPTIONS.map((r) => (
            <button
              key={r}
              onClick={() => setRegionFilter(r)}
              className={`filter-chip ${regionFilter === r ? 'active' : ''}`}
            >
              {r === 'all' ? `Tất cả (${campaigns.length})` : r}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-muted)', marginRight: 4 }}>
            Nguồn:
          </span>
          {SOURCE_OPTIONS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSourceFilter(s.key)}
              className={`filter-chip ${sourceFilter === s.key ? 'active' : ''}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {loadStatus === 'loading' ? (
        <div className="empty-state-card">
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Đang tải danh sách chiến dịch...</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Vui lòng chờ trong giây lát.</div>
        </div>
      ) : loadStatus === 'error' ? (
        <div className="empty-state-card error">
          <div style={{ fontWeight: 700, color: 'var(--urgent)', marginBottom: 6 }}>
            Không thể tải danh sách chiến dịch
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
            {loadError || 'Đã xảy ra lỗi kết nối máy chủ.'}
          </div>
          <button type="button" className="btn-primary" onClick={onRetry}>
            <RotateCcw size={14} /> Thử lại
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div
          style={{
            padding: 40,
            textAlign: 'center',
            borderRadius: 16,
            border: '1px dashed var(--border-color)',
            color: 'var(--text-secondary)',
          }}
        >
          <div style={{ marginBottom: 12 }}>
            {campaigns.length === 0
              ? 'Hiện chưa có chiến dịch nào.'
              : 'Không tìm thấy chiến dịch nào phù hợp với bộ lọc hiện tại.'}
          </div>
          {campaigns.length > 0 && (
            <button type="button" className="btn-secondary" onClick={resetCampaignFilters}>
              Xóa bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))',
            gap: 18,
          }}
        >
          {visible.map((camp) => {
            const hasGoal = camp.goal > 0;
            const pct = hasGoal ? Math.min(100, Math.round((camp.raised / camp.goal) * 100)) : 0;
            return (
              <div
                key={camp.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  borderRadius: 16,
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-surface)',
                  overflow: 'hidden',
                }}
              >
                <div style={{ position: 'relative' }}>
                  <img
                    src={camp.imageUrl || FALLBACK_CASE_IMAGE}
                    alt={camp.title}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_CASE_IMAGE;
                    }}
                    style={{ width: '100%', height: 175, objectFit: 'cover', display: 'block' }}
                  />
                  {camp.category && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 10,
                        left: 10,
                        padding: '4px 10px',
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 700,
                        background: 'rgba(15, 23, 42, 0.78)',
                        color: '#ffffff',
                      }}
                    >
                      {camp.category}
                    </span>
                  )}
                </div>

                <div
                  style={{
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--brand)', marginBottom: 6 }}>
                    {camp.organizer} · {camp.region}
                  </div>
                  <h3 style={{ fontSize: 15.5, fontWeight: 700, lineHeight: 1.4, marginBottom: 8 }}>
                    {camp.title}
                  </h3>
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                      lineHeight: 1.5,
                      marginBottom: 14,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      flex: 1,
                    }}
                  >
                    {camp.description}
                  </p>

                  {hasGoal ? (
                    <div style={{ marginTop: 'auto' }}>
                      <div
                        style={{
                          height: 7,
                          borderRadius: 999,
                          background: 'var(--bg-subtle)',
                          overflow: 'hidden',
                          marginBottom: 8,
                        }}
                      >
                        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--brand)' }} />
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 12.5,
                          marginBottom: 10,
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span>
                          <strong>{formatVnd(camp.raised)}</strong> / {formatVnd(camp.goal)}
                        </span>
                        <span style={{ fontWeight: 700, color: 'var(--brand)' }}>
                          {pct}%{camp.supporters > 0 ? ` · ${camp.supporters.toLocaleString('vi-VN')} lượt` : ''}
                        </span>
                      </div>
                      {camp.articleUrl && (
                        <a
                          href={camp.articleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary"
                          style={{
                            width: '100%',
                            justifyContent: 'center',
                            padding: '9px 12px',
                            fontSize: 13,
                            textDecoration: 'none',
                          }}
                        >
                          Tham gia ủng hộ <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div style={{ marginTop: 'auto' }}>
                      {camp.articleUrl && (
                        <a
                          href={camp.articleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary"
                          style={{
                            width: '100%',
                            justifyContent: 'center',
                            padding: '9px 12px',
                            fontSize: 13,
                            textDecoration: 'none',
                          }}
                        >
                          Xem chi tiết &amp; ủng hộ <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
