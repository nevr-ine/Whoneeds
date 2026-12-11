import React from 'react';
import { ShieldCheck, Newspaper, MapPin, Scale } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="page-container">
      <h1 className="page-title">Về dự án Whoneeds?</h1>
      <p style={{ fontSize: 16, lineHeight: 1.7, color: 'var(--text-secondary)', maxWidth: 820, marginBottom: 28 }}>
        <strong>Whoneeds?</strong> là nền tảng bản đồ thiện nguyện địa phương giúp kết nối những tấm lòng hảo tâm với
        các hộ gia đình và cá nhân có hoàn cảnh đặc biệt khó khăn xung quanh vị trí của bạn.
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: 20,
        }}
      >
        <div style={{ padding: 20, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <Newspaper size={28} color="#2563eb" style={{ marginBottom: 10 }} />
          <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>Chỉ dùng báo chí chính thống</h3>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Dữ liệu được tổng hợp từ chuyên mục nhân ái của Dân trí, Lao Động, VietNamNet. Không tiếp nhận nguồn
            mạng xã hội chưa qua xác thực.
          </p>
        </div>

        <div style={{ padding: 20, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <MapPin size={28} color="#e11d48" style={{ marginBottom: 10 }} />
          <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>Bản đồ chi tiết địa phương</h3>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Định vị vị trí hiện tại để hiển thị các hoàn cảnh gần bạn nhất, hỗ trợ chỉ đường trực tiếp và xem bài báo gốc.
          </p>
        </div>

        <div style={{ padding: 20, borderRadius: 16, border: '1px solid var(--border-color)' }}>
          <ShieldCheck size={28} color="#16a34a" style={{ marginBottom: 10 }} />
          <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>Kiểm duyệt bởi con người</h3>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            Mọi đề xuất hoàn cảnh mới hoặc báo cáo "Đã được hỗ trợ" đều đi qua hàng đợi kiểm duyệt viên xác thực
            trước khi hiển thị công khai.
          </p>
        </div>

      </div>

      <section
        style={{
          marginTop: 28,
          padding: 24,
          borderRadius: 16,
          border: '1px solid var(--border-color)',
          background: 'var(--bg-surface)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Scale size={24} color="#059669" />
          <h2 style={{ fontSize: 19, fontWeight: 800, margin: 0 }}>
            Tuyên bố trách nhiệm &amp; Minh bạch
          </h2>
        </div>
        <ul
          style={{
            margin: 0,
            paddingLeft: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            fontSize: 14.5,
            lineHeight: 1.65,
            color: 'var(--text-secondary)',
          }}
        >
          <li>
            <strong>Toàn bộ thông tin đều là công khai:</strong> Dữ liệu hoàn cảnh và chiến dịch được tổng hợp từ
            nguồn công khai của báo chí chính thống và các quỹ thiện nguyện hợp pháp, luôn đính kèm đường dẫn gốc
            để cộng đồng tự đối chiếu, kiểm chứng.
          </li>
          <li>
            <strong>Không đứng ra trung gian nhận tiền:</strong> Whoneeds? chỉ là nền tảng kết nối thông tin phi lợi
            nhuận — không thu phí, không đứng ra kêu gọi qua tài khoản trung gian và không tiếp nhận, lưu giữ hay
            phân phối bất kỳ khoản tiền ủng hộ nào. Mọi hoạt động ủng hộ được thực hiện trực tiếp giữa nhà hảo tâm
            với nhân vật, tòa soạn báo hoặc quỹ thiện nguyện chính thức.
          </li>
          <li>
            <strong>Vị trí và khoảng cách chỉ mang tính tương đối:</strong> Nhiều hoàn cảnh không có địa chỉ cụ
            thể trên báo chí, nên tọa độ ghim bản đồ và khoảng cách hiển thị chỉ mang tính tham khảo để bạn
            mường tượng độ gần xa, không đảm bảo chính xác 100%. Nếu có nhu cầu hỗ trợ trực tiếp, vui lòng tự
            liên hệ với hoàn cảnh muốn giúp đỡ hoặc qua tòa soạn báo/quỹ tiếp nhận.
          </li>
          <li>
            <strong>Sẵn sàng làm việc và tuân thủ pháp luật:</strong> Dự án cam kết tuân thủ quy định của pháp luật
            Việt Nam, tôn trọng quyền riêng tư và bản quyền nguồn tin; sẵn sàng phối hợp làm việc, đính chính hoặc
            gỡ bỏ nội dung ngay khi có yêu cầu từ cơ quan chức năng, đơn vị báo chí hoặc cá nhân liên quan.
          </li>
        </ul>
      </section>
    </div>
  );
};
