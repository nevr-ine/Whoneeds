import React, { useState } from 'react';
import { Check, ExternalLink, Lock, X } from 'lucide-react';
import { ModerationData } from '../types';

interface ModerationModalProps {
  data: ModerationData;
  adminToken: string | null;
  onAuthenticated: (token: string) => void;
  onClose: () => void;
  onAction: (type: 'upload' | 'support', id: string, action: 'approve' | 'reject') => void;
}

  export const ModerationModal: React.FC<ModerationModalProps> = ({
    data,
    adminToken,
    onAuthenticated,
    onClose,
    onAction,
  }) => {
    const [passcode, setPasscode] = useState('');
    const [authError, setAuthError] = useState('');
    const [loggingIn, setLoggingIn] = useState(false);

    const pendingUploads = data.uploads.filter((u) => u.status === 'pending');
    const pendingReports = data.supportReports.filter((r) => r.status === 'pending');

    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError('');
      setLoggingIn(true);
      try {
        const res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode }),
        });
        const resData = await res.json();
        if (!res.ok) {
          setAuthError(resData.error || 'Sai mã kiểm duyệt.');
        } else {
          onAuthenticated(resData.token);
        }
      } catch {
        setAuthError('Lỗi kết nối máy chủ.');
      } finally {
        setLoggingIn(false);
      }
    };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal-card" onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ fontSize: 20, fontWeight: 800 }}>Kiểm duyệt nội dung (Human Moderation)</h2>
            <button className="circle-icon-btn" onClick={onClose} aria-label="Đóng">
              <X size={18} />
            </button>
          </div>

        {!adminToken ? (
            <form onSubmit={handleLogin} style={{ maxWidth: 400, margin: '24px auto', textAlign: 'center' }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  background: 'var(--brand-soft)',
                  color: 'var(--brand)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                }}
              >
                <Lock size={24} />
              </div>
              <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>Xác thực kiểm duyệt viên</h3>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
                Nhập mã kiểm duyệt để duyệt hồ sơ mới hoặc xác nhận hoàn cảnh đã được hỗ trợ.
              </p>
              <input
                type="password"
                className="form-input"
                placeholder="Nhập mã Admin..."
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                style={{ marginBottom: 12 }}
                required
              />
              {authError && (
                <div style={{ color: 'var(--urgent)', fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                  {authError}
                </div>
              )}
              <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={loggingIn}>
                {loggingIn ? 'Đang kiểm tra...' : 'Mở khóa hàng đợi kiểm duyệt'}
              </button>
            </form>
          ) : (
                      <>
                        <h3 style={{ fontSize: 15, fontWeight: 700, marginTop: 12, marginBottom: 10 }}>
                          1. Xác nhận "Đã được hỗ trợ" chờ duyệt ({pendingReports.length})
                        </h3>
                        {pendingReports.length === 0 ? (
                          <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                            Không có báo cáo hỗ trợ nào đang chờ.
                          </p>
                        ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pendingReports.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      border: '1px solid var(--border-color)',
                      borderRadius: 12,
                      padding: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: 13.5, flex: 1 }}>
                      <div>
                        <strong>Hoàn cảnh:</strong> {r.caseName} ({r.caseAddress})
                      </div>
                      <div>
                        <strong>Người hỗ trợ:</strong> {r.helperName} — SĐT: {r.helperPhone}
                      </div>
                      {r.note && <div style={{ color: 'var(--text-secondary)' }}>Ghi chú: {r.note}</div>}
                      {r.proofImages && r.proofImages.length > 0 && (
                        <div className="proof-thumb-row">
                          {r.proofImages.map((img, i) =>
                            img.dataUrl ? (
                              <img key={i} src={img.dataUrl} alt={img.name} className="proof-thumb" />
                            ) : (
                              <span key={i} className="badge badge-source">
                                {img.name}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn-primary" onClick={() => onAction('support', r.id, 'approve')}>
                        <Check size={14} /> Duyệt
                      </button>
                      <button className="btn-secondary" onClick={() => onAction('support', r.id, 'reject')}>
                        Từ chối
                      </button>
                    </div>
                  </div>
                        ))}
                      </div>
            )}

                                <h3 style={{ fontSize: 15, fontWeight: 700, marginTop: 22, marginBottom: 10 }}>
                                  2. Hồ sơ hoàn cảnh mới chờ duyệt ({pendingUploads.length})
                                </h3>
                                {pendingUploads.length === 0 ? (
                                  <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                                    Không có hồ sơ tải lên nào đang chờ.
                                  </p>
                                ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {pendingUploads.map((u) => (
                  <div
                    key={u.id}
                    style={{
                      border: '1px solid var(--border-color)',
                      borderRadius: 12,
                      padding: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: 13.5, flex: 1 }}>
                      <div>
                        <strong>{u.fullName}</strong> ({u.birthYear}) — {u.address}
                        {u.locationPrecision === 'unverified' && (
                          <span className="badge badge-unverified" style={{ marginLeft: 8, padding: '2px 7px', fontSize: 10.5 }}>
                            Chưa có tọa độ
                          </span>
                        )}
                        {u.locationPrecision === 'estimated' && (
                          <span className="badge badge-estimated" style={{ marginLeft: 8, padding: '2px 7px', fontSize: 10.5 }}>
                            Vị trí ước lượng
                          </span>
                        )}
                      </div>
                      <div style={{ color: 'var(--text-secondary)', margin: '4px 0' }}>{u.story}</div>
                      <div>
                        Người gửi: {u.submitterName} ({u.submitterPhone}) ·{' '}
                        <a
                          href={u.articleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: 'var(--info)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                        >
                          Kiểm tra link báo <ExternalLink size={12} />
                        </a>
                      </div>
                      {u.images && u.images.length > 0 && (
                        <div className="proof-thumb-row">
                          {u.images.map((img, i) =>
                            img.dataUrl ? (
                              <img key={i} src={img.dataUrl} alt={img.name} className="proof-thumb" />
                            ) : null
                          )}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn-primary" onClick={() => onAction('upload', u.id, 'approve')}>
                        <Check size={14} /> Duyệt lên bản đồ
                      </button>
                      <button className="btn-secondary" onClick={() => onAction('upload', u.id, 'reject')}>
                        Từ chối
                      </button>
                    </div>
                  </div>
                                ))}
                              </div>
            )}
                          </>
                        )}
                      </div>
    </div>
                  );
};
