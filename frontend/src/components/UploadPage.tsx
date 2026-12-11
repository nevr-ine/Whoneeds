import React, { useState } from 'react';
import { CheckCircle2, Paperclip } from 'lucide-react';
import { ProofImage } from '../types';
import { compressImageFiles } from '../utils/imageCompress';

interface UploadPageProps {
  onSubmitted: () => void;
}

export const UploadPage: React.FC<UploadPageProps> = ({ onSubmitted }) => {
  const [images, setImages] = useState<ProofImage[]>([]);
  const [fullName, setFullName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [address, setAddress] = useState('');
  const [story, setStory] = useState('');
  const [category, setCategory] = useState('Hoàn cảnh đặc biệt');
  const [submitterName, setSubmitterName] = useState('');
  const [submitterPhone, setSubmitterPhone] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const compressed = await compressImageFiles(e.target.files, 3);
    setImages(compressed);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          birthYear,
          address,
          story,
          category,
          images,
          submitterName,
          submitterPhone,
          submitterEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể gửi thông tin.');
      } else {
        setSuccessMsg(data.message);
        setFullName('');
        setBirthYear('');
        setAddress('');
        setStory('');
        setSubmitterName('');
        setSubmitterPhone('');
        setSubmitterEmail('');
        setImages([]);
        onSubmitted();
      }
    } catch {
      setError('Lỗi kết nối tới máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 6 }}>
          Đề xuất hoàn cảnh cần hỗ trợ
        </h1>
        <p style={{ fontSize: 14.5, color: 'var(--text-secondary)' }}>
          Điền thông tin hoàn cảnh khó khăn tại địa phương. Hồ sơ sẽ được kiểm duyệt viên xác thực trước khi hiển thị lên bản đồ.
        </p>
      </div>

      <form className="surface-card" onSubmit={handleSubmit}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 16,
            marginBottom: 16,
          }}
        >
          <div>
            <label className="form-label">Họ và tên người cần hỗ trợ *</label>
            <input
              className="form-input"
              placeholder="Ví dụ: Nguyễn Văn A"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="form-label">Năm sinh</label>
            <input
              className="form-input"
              placeholder="Ví dụ: 1985"
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">Địa chỉ chi tiết (Thôn/Xã, Huyện, Tỉnh) *</label>
            <input
              className="form-input"
              placeholder="Thôn/Phường, Quận/Huyện, Tỉnh/Thành phố"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="form-label">Phân loại hoàn cảnh</label>
            <select
              className="form-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="Hoàn cảnh đặc biệt">Hoàn cảnh đặc biệt</option>
              <option value="Bệnh hiểm nghèo">Bệnh hiểm nghèo</option>
              <option value="Trẻ em mồ côi">Trẻ em mồ côi</option>
              <option value="Tai nạn">Tai nạn</option>
              <option value="Người già neo đơn">Người già neo đơn</option>
            </select>
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <label className="form-label">Tóm tắt hoàn cảnh *</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="Tóm tắt ngắn gọn hoàn cảnh khó khăn..."
            value={story}
            onChange={(e) => setStory(e.target.value)}
            required
          />
        </div>

        <div style={{ marginBottom: 20 }}>
          <label className="form-label">Ảnh bổ sung (tùy chọn, tối đa 3 ảnh)</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <label className="btn-secondary" style={{ cursor: 'pointer' }}>
              <Paperclip size={15} /> Chọn ảnh từ máy
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
            </label>
            {images.map((img, i) =>
              img.dataUrl ? (
                <img key={i} src={img.dataUrl} alt={img.name} className="proof-thumb" />
              ) : null
            )}
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--border-color)',
            paddingTop: 18,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 16,
          }}
        >
          <div>
            <label className="form-label">Họ và tên người đề xuất *</label>
            <input
              className="form-input"
              placeholder="Họ tên của bạn"
              value={submitterName}
              onChange={(e) => setSubmitterName(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="form-label">Số điện thoại *</label>
            <input
              className="form-input"
              placeholder="09xxxxxxxx"
              value={submitterPhone}
              onChange={(e) => setSubmitterPhone(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="form-label">Email</label>
            <input
              className="form-input"
              type="email"
              placeholder="email@example.com"
              value={submitterEmail}
              onChange={(e) => setSubmitterEmail(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div
            style={{
              marginTop: 16,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--urgent-soft)',
              color: 'var(--urgent)',
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        {successMsg && (
          <div
            style={{
              marginTop: 16,
              padding: '12px 16px',
              borderRadius: 10,
              background: 'var(--brand-soft)',
              color: 'var(--brand)',
              fontSize: 14,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <CheckCircle2 size={18} />
            {successMsg}
          </div>
        )}

        <div
          style={{
            marginTop: 22,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div
            style={{
              fontSize: 13.5,
              lineHeight: 1.65,
              color: 'var(--text-secondary)',
              maxWidth: 660,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <p style={{ margin: 0 }}>
              Thay mặt gia đình người được hỗ trợ, chúng tôi xin chân thành cảm ơn sự giúp đỡ của bạn.
            </p>
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-primary)' }}>
              Cần lưu ý là không phải thông tin nào được đẩy lên đều được duyệt, chúng tôi sẽ liên hệ với bạn dựa
              trên những thông tin được cung cấp để xác thực các hộ khó khăn.
            </p>
            <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-primary)' }}>
              Chúc bạn một ngày tốt lành
            </p>
          </div>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Đang gửi...' : 'Gửi hồ sơ kiểm duyệt'}
          </button>
        </div>
      </form>
    </div>
  );
};
