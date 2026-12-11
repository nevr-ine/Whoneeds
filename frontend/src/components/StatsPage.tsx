import React from 'react';
import { RotateCcw } from 'lucide-react';
import { LoadStatus, StatsData } from '../types';

interface StatsPageProps {
  stats: StatsData | null;
  loadStatus: LoadStatus;
  loadError: string | null;
  onRetry: () => void;
}

export const StatsPage: React.FC<StatsPageProps> = ({ stats, loadStatus, loadError, onRetry }) => {
  if (loadStatus === 'loading') {
    return (
      <div className="page-container">
        <div className="empty-state-card">Đang tải thống kê...</div>
      </div>
    );
  }

  if (loadStatus === 'error') {
    return (
      <div className="page-container">
        <div className="empty-state-card error">
          <div style={{ fontWeight: 700, color: 'var(--urgent)', marginBottom: 6 }}>
            Không thể tải thống kê
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginBottom: 14 }}>
            {loadError || 'Đã xảy ra lỗi kết nối máy chủ.'}
          </div>
          <button type="button" className="btn-primary" onClick={onRetry}>
            <RotateCcw size={14} /> Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="page-container">
        <div className="empty-state-card">Chưa có dữ liệu thống kê.</div>
      </div>
    );
  }

  const total = Math.max(stats.totalCases || 0, 1);
  const sourceEntries = Object.entries(stats.bySource || {}).sort((a, b) => b[1] - a[1]);
  const regionEntries = Object.entries(stats.byRegion || {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="page-container">
      <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 20 }}>Thống kê minh bạch cộng đồng</h1>

        <div className="stats-kpi-grid">
          <div className="surface-card">
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
              Tổng hoàn cảnh trên bản đồ
            </div>
                <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--brand)', marginTop: 4 }}>
                  {stats.totalCases}
                </div>
              </div>
              <div className="surface-card">
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  Đang cần hỗ trợ
                </div>
                <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--urgent)', marginTop: 4 }}>
                  {stats.neededCases}
                </div>
              </div>
              <div className="surface-card">
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  Đã được hỗ trợ
                </div>
                <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--brand)', marginTop: 4 }}>
                  {stats.supportedCases}
                </div>
              </div>
              <div className="surface-card">
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
                  Nguồn báo chính thống
                </div>
                <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>
                  {sourceEntries.length}
                </div>
              </div>
            </div>

            <div className="stats-two-col">
              <div className="surface-card">
                  <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 16 }}>
                    Phân bổ theo nguồn báo chính thống
                  </h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    {sourceEntries.map(([src, cnt]) => {
                      const pct = Math.round((cnt / total) * 100);
                      return (
                        <div key={src}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 13.5,
                              marginBottom: 5,
                            }}
                          >
                            <strong>{src}</strong>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              {cnt} bài ({pct}%)
                            </span>
                          </div>
                          <div
                            style={{
                              height: 8,
                              borderRadius: 999,
                              background: 'var(--bg-subtle)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: '100%',
                                background: 'var(--brand)',
                                borderRadius: 999,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                    <div className="surface-card">
                      <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 16 }}>
                        Phân bổ theo khu vực
                      </h2>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        {regionEntries.map(([region, cnt]) => {
                          const pct = Math.round((cnt / total) * 100);
                          return (
                <div key={region}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 13.5,
                      marginBottom: 5,
                    }}
                  >
                    <strong>{region}</strong>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {cnt} hoàn cảnh ({pct}%)
                    </span>
                  </div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 999,
                      background: 'var(--bg-subtle)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        background: '#2563eb',
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>
                          );
                        })}
                    </div>
        </div>
            </div>
          </div>
          );
};
