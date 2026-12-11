import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Navigation, Paperclip, ShieldCheck, X } from 'lucide-react';
import { CaseItem, ProofImage } from '../types';
import { compressImageFiles, FALLBACK_CASE_IMAGE } from '../utils/imageCompress';
import { canNavigateToCase, getLocationPrecision } from '../utils/locationPrecision';

interface CaseModalProps {
  caseItem: CaseItem;
  distanceKm: number | null;
  onClose: () => void;
  onStartDirections: (c: CaseItem) => void;
  onSupportSubmitted: (msg: string) => void;
}

type DrawerTab = 'info' | 'transfer' | 'support';

export const CaseModal: React.FC<CaseModalProps> = ({
  caseItem,
  distanceKm,
  onClose,
  onStartDirections,
  onSupportSubmitted,
}) => {
  const [tab, setTab] = useState<DrawerTab>('info');
  const [copied, setCopied] = useState(false);
  const [helperName, setHelperName] = useState('');
  const [helperPhone, setHelperPhone] = useState('');
  const [note, setNote] = useState('');
  const [proofImages, setProofImages] = useState<ProofImage[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCopyStk = () => {
    navigator.clipboard?.writeText(caseItem.bankInfo.accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const compressed = await compressImageFiles(e.target.files, 3);
    setProofImages(compressed);
  };

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!helperName.trim() || !helperPhone.trim()) {
      setError('Vui lòng nhập đầy đủ họ tên và số điện thoại.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/cases/${caseItem.id}/support-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ helperName, helperPhone, proofImages, note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể gửi xác nhận.');
      } else {
        onSupportSubmitted(data.message);
        onClose();
      }
    } catch {
      setError('Lỗi kết nối tới máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside className="detail-drawer">
      <div className="drawer-header">
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--brand)', textTransform: 'uppercase' }}>
            Hồ sơ xác thực · {caseItem.source}
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>{caseItem.fullName}</h2>
        </div>
        <button className="circle-icon-btn" onClick={onClose} aria-label="Đóng chi tiết">
          <X size={18} />
        </button>
      </div>

      <div className="drawer-tabs">
        <button
          className={`drawer-tab-btn ${tab === 'info' ? 'active' : ''}`}
          onClick={() => setTab('info')}
        >
          Tổng quan
        </button>
        <button
          className={`drawer-tab-btn ${tab === 'transfer' ? 'active' : ''}`}
          onClick={() => setTab('transfer')}
        >
          Ủng hộ
        </button>
        <button
          className={`drawer-tab-btn ${tab === 'support' ? 'active' : ''}`}
          onClick={() => setTab('support')}
        >
          Báo đã hỗ trợ
        </button>
      </div>

      <div className="drawer-body">
        <div className="badge-row">
          <span className="badge badge-source">{caseItem.section}</span>
          {distanceKm !== null && (
            <span className="badge badge-distance">
              {getLocationPrecision(caseItem) === 'estimated' ? 'Ước lượng ~' : 'Cách bạn '}
              {distanceKm.toFixed(1)} km
            </span>
          )}
          <span
            className={`badge ${caseItem.supportStatus === 'supported' ? 'badge-supported' : 'badge-needed'
              }`}
          >
            {caseItem.supportStatus === 'supported' ? 'Đã được hỗ trợ' : 'Đang cần hỗ trợ'}
          </span>
          {getLocationPrecision(caseItem) === 'estimated' && (
            <span className="badge badge-estimated">Vị trí ước lượng</span>
          )}
          {getLocationPrecision(caseItem) === 'unverified' && (
            <span className="badge badge-unverified">Chưa có tọa độ xác minh</span>
          )}
        </div>

        {tab === 'info' && (
          <>
            <img
              src={caseItem.imageUrl}
              alt={caseItem.fullName}
              className="drawer-hero-img"
              onError={(e) => {
                e.currentTarget.src = FALLBACK_CASE_IMAGE;
              }}
            />

            <div style={{ fontSize: 14, lineHeight: 1.65, marginBottom: 18 }}>
              <div style={{ marginBottom: 6 }}>
                <strong>Năm sinh:</strong> {caseItem.birthYear}
              </div>
              <div style={{ marginBottom: 6 }}>
                <strong>Địa chỉ:</strong> {caseItem.address}
              </div>
              <div>
                <strong>Hoàn cảnh:</strong> {caseItem.story}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {caseItem.articleUrl && (
                <a
                  href={caseItem.articleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                  style={{ width: '100%' }}
                >
                  Đọc bài báo gốc trên {caseItem.source} <ExternalLink size={15} />
                </a>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  className="btn-secondary"
                  disabled={!canNavigateToCase(caseItem)}
                  onClick={() => onStartDirections(caseItem)}
                  title={
                    canNavigateToCase(caseItem)
                      ? 'Chỉ đường tới hoàn cảnh này'
                      : 'Chưa đủ tọa độ xác minh để chỉ đường'
                  }
                >
                  <Navigation size={15} />
                  {canNavigateToCase(caseItem) ? 'Chỉ đường' : 'Chưa đủ tọa độ'}
                </button>
                <button className="btn-secondary" onClick={() => setTab('transfer')}>
                  Thông tin ủng hộ
                </button>
              </div>
              {!canNavigateToCase(caseItem) && (
                <div className="trust-notice" style={{ marginBottom: 0 }}>
                  {getLocationPrecision(caseItem) === 'estimated'
                    ? 'Vị trí trên bản đồ hiện chỉ là ước lượng theo địa phương, nên tạm khóa chỉ đường để tránh dẫn sai.'
                    : 'Hồ sơ này chưa có tọa độ xác minh trên bản đồ.'}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'transfer' && !caseItem.articleUrl && (
          <div className="trust-notice">Hồ sơ này chưa có thông tin ủng hộ công khai.</div>
        )}

        {tab === 'transfer' && caseItem.articleUrl && (
          <>
            <div className="trust-notice">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--brand)', marginBottom: 4 }}>
                <ShieldCheck size={16} /> Minh bạch 100%
              </div>
              Chuyển trực tiếp theo thông tin báo chí chính thống — <strong>WhoNeed?</strong> không giữ
              tiền trung gian. Vui lòng đối chiếu lại số tài khoản trong bài báo gốc trước khi chuyển.
            </div>

            <div className="bank-trust-card">
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Đơn vị / Người tiếp nhận
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>
                {caseItem.bankInfo.accountName}
              </div>

              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Số tài khoản
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--brand)' }}>
                  {caseItem.bankInfo.accountNumber}
                </span>
                <button className="btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={handleCopyStk}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                <strong>Ngân hàng:</strong> {caseItem.bankInfo.bankName}
              </div>
            </div>

            <a
              href={caseItem.articleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary"
              style={{ width: '100%' }}
            >
              Đối chiếu mã số & tài khoản trên bài báo gốc <ExternalLink size={15} />
            </a>
          </>
        )}

        {tab === 'support' && (
          <form onSubmit={handleSubmitSupport}>
            <div className="trust-notice">
              Báo cáo của bạn sẽ được lưu kèm ảnh minh chứng và chuyển tới <strong>Kiểm duyệt viên</strong> xác
              thực trước khi cập nhật trạng thái hoàn cảnh lên bản đồ.
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="form-label">Ảnh minh chứng hỗ trợ (tối đa 3 ảnh)</label>
              <label className="btn-secondary" style={{ cursor: 'pointer', width: '100%' }}>
                <Paperclip size={15} /> Chọn ảnh minh chứng từ thiết bị
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFilePick}
                  style={{ display: 'none' }}
                />
              </label>
              {proofImages.length > 0 && (
                <div className="proof-thumb-row">
                  {proofImages.map((img, i) =>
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

            <div style={{ marginBottom: 12 }}>
              <label className="form-label">Họ và tên của bạn *</label>
              <input
                className="form-input"
                placeholder="Nguyễn Văn A"
                value={helperName}
                onChange={(e) => setHelperName(e.target.value)}
                required
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label className="form-label">Số điện thoại liên hệ *</label>
              <input
                className="form-input"
                placeholder="09xxxxxxxx"
                value={helperPhone}
                onChange={(e) => setHelperPhone(e.target.value)}
                required
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="form-label">Ghi chú thêm (nếu có)</label>
              <input
                className="form-input"
                placeholder="Đã trao trực tiếp / chuyển khoản qua quỹ báo..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {error && (
              <div style={{ color: 'var(--urgent)', fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Đang gửi kiểm duyệt...' : 'Gửi xác nhận hỗ trợ'}
            </button>
          </form>
        )}
      </div>
    </aside>
  );
};
