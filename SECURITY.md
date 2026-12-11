# Chính sách bảo mật (Security Policy)

## Báo cáo lỗ hổng bảo mật

Nếu bạn phát hiện lỗ hổng bảo mật hoặc rò rỉ dữ liệu trong **Whoneed**, vui lòng **không** mở GitHub Issue công khai. Hãy liên hệ trực tiếp với nhóm duy trì dự án qua kênh riêng tư (ví dụ: GitHub Security Advisories / Private Vulnerability Reporting trên repository) kèm mô tả chi tiết và các bước tái hiện.

## Mô hình bảo mật & Lưu ý triển khai

- **Xác thực kiểm duyệt viên (Admin):**
  - Toàn bộ thao tác xem hàng đợi kiểm duyệt (`GET /api/moderation`), duyệt/từ chối hồ sơ (`POST /api/moderation/:type/:id/approve|reject`) và kích hoạt crawler hồ sơ (`POST /api/crawl`) đều yêu cầu header `x-admin-token` hợp lệ.
  - Token được ký bằng `HMAC-SHA256` (có thời hạn 24 giờ, tương thích serverless), sử dụng `ADMIN_SESSION_SECRET` và `ADMIN_PASSCODE` từ biến môi trường.
  - Không bao giờ commit `.env`, `.env.local` hoặc passcode thật vào Git.
- **Bảo vệ thông tin cá nhân (PII):**
  - Thông tin liên hệ của người đề xuất và người báo cáo hỗ trợ được lưu trong hàng đợi kiểm duyệt. API đọc hàng đợi yêu cầu quyền quản trị. API danh sách hồ sơ và chatbot chỉ trả các trường hồ sơ công khai và lọc thông tin liên hệ từng được lưu trong trường số tài khoản.
  - Giữ dữ liệu vận hành, ảnh minh chứng và hàng đợi kiểm duyệt trong bộ lưu trữ riêng. Repository chỉ chứa dữ liệu giả lập ở `examples/data/`.
- **Giới hạn tần suất (Rate Limiting):**
  - Các endpoint `POST /api/admin/login`, `POST /api/uploads`, `POST /api/cases/:id/support-report`, `POST /api/extract-url` và `POST /api/campaigns/refresh` có rate-limit theo IP ở bộ nhớ tiến trình (riêng `/api/campaigns/refresh` có thêm cooldown 60 giây). Khi triển khai quy mô lớn, nên kết hợp thêm WAF/rate-limiter ở tầng edge hoặc reverse proxy.
- **Kết nối cơ sở dữ liệu:**
  - Khi cấu hình `DATABASE_URL` (PostgreSQL/Neon), `DATABASE_SSL_REJECT_UNAUTHORIZED` mặc định là `true`.
