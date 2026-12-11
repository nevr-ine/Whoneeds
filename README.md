# Whoneeds? — Bản đồ kết nối và hỗ trợ hoàn cảnh khó khăn

**Whoneeds?** là nền tảng bản đồ thiện nguyện phi lợi nhuận giúp kết nối những tấm lòng hảo tâm với các hộ gia đình và cá nhân có hoàn cảnh đặc biệt khó khăn xung quanh vị trí của bạn, dựa trên nguồn tin từ **báo chí chính thống** và các quỹ thiện nguyện hợp pháp.

> **Tuyên bố minh bạch:** Whoneeds? chỉ là nền tảng kết nối thông tin phi lợi nhuận — **không** thu phí, **không** đứng ra kêu gọi qua tài khoản trung gian và **không** tiếp nhận, lưu giữ hay phân phối bất kỳ khoản tiền ủng hộ nào. Hồ sơ có nguồn báo dẫn trực tiếp tới bài gốc để cộng đồng tự đối chiếu.

### Lời tựa của tác giả

> *"Dự án này được thiết kế như một sản phẩm phục vụ cho môn học. Mình opensource nó để nếu ai có ý tưởng tương tự có thể fork về cải tiến luôn. Chúc bạn làm ra được những thứ có ý nghĩa"*

---

## Giao diện minh họa

> *Hình ảnh minh họa giao diện thực tế (khuôn mặt nhân vật và tọa độ GPS cá nhân đã được làm mờ để bảo vệ quyền riêng tư; nội dung bài viết thuộc bản quyền của các cơ quan báo chí và quỹ gốc).*

| Bản đồ hoàn cảnh & Chi tiết | Chiến dịch ủng hộ cộng đồng |
| --- | --- |
| ![Bản đồ hoàn cảnh](docs/screenshots/map-view.jpg) | ![Chiến dịch cộng đồng](docs/screenshots/campaigns-view.jpg) |

---

## Tính năng chính

- **Bản đồ tương tác (MapLibre GL):** Hiển thị vị trí các hoàn cảnh theo vùng miền, lọc theo danh mục, trạng thái hỗ trợ, thời gian hoặc khoảng cách gần bạn nhất.
- **Định vị & Chỉ đường thực tế:** Hỗ trợ định vị GPS/IP hoặc tìm kiếm địa chỉ (Photon/Nominatim OSM) và chỉ đường chi tiết qua OSRM.
- **Trợ lý tìm kiếm:** Tìm nhanh 3 hoàn cảnh phù hợp và gần nhất theo nhu cầu, bay thẳng tới ghim trên bản đồ.
- **Chiến dịch cộng đồng & Thống kê:** Tổng hợp các chiến dịch đang kêu gọi và biểu đồ thống kê theo nguồn báo, khu vực.
- **Đóng góp & Kiểm duyệt bởi con người (Human Moderation):**
  - Người dùng có thể đề xuất hoàn cảnh mới (kèm tự động trích xuất từ link báo chính thống) hoặc báo cáo *"Đã được hỗ trợ"*.
  - Mọi đề xuất đều đi qua hàng đợi kiểm duyệt viên (yêu cầu xác thực Admin) trước khi hiển thị công khai.

---

## Công nghệ sử dụng

- **Frontend:** React 19, TypeScript, Vite, MapLibre GL, Lucide Icons
- **Backend:** Node.js, Express (`server/index.js`), cập nhật chiến dịch real-time bằng Node.js (`server/campaignsFetcher.js`), hỗ trợ lưu trữ kép qua PostgreSQL (`pg`) hoặc JSON cục bộ (`data/*.json`)
- **Đặc tả thu thập dữ liệu:** Xem [docs/CRAWLING_SPEC.md](docs/CRAWLING_SPEC.md) *(mã nguồn crawler cục bộ không đưa lên repo công khai)*
- **Triển khai:** Cấu hình sẵn cho Vercel (`vercel.json`, `api/index.js`) + Neon Postgres

---

## Cấu trúc thư mục

```text
Whoneed/
├── api/                  # Entrypoint serverless cho Vercel
├── data/                 # Dữ liệu chạy local, được Git bỏ qua
├── docs/
│   └── CRAWLING_SPEC.md  # Đặc tả nguồn tin, điều kiện lọc, regex & schema JSON
├── examples/data/        # Hồ sơ, chiến dịch và thống kê giả lập
├── frontend/             # Ứng dụng React + Vite + TypeScript
├── scripts/              # Script nạp dữ liệu mẫu (seed-demo.js)
├── server/               # Express API server, lưu trữ & fetcher chiến dịch real-time
├── .env.example          # Mẫu biến môi trường
├── AGENTS.md             # Hướng dẫn kiến trúc & quy ước cho contributor/agent
├── package.json          # Scripts & dependencies backend
├── vercel.json           # Cấu hình build/rewrite cho Vercel
├── SECURITY.md           # Chính sách bảo mật
└── LICENSE               # Giấy phép MIT
```

---

## Cài đặt và chạy ở Local

### Yêu cầu
- Node.js >= 18

### Các bước thực hiện

1. **Cài đặt dependencies.**
   ```bash
   npm ci
   npm ci --prefix frontend
   ```

2. **Cấu hình môi trường nếu cần kiểm duyệt.** Sao chép `.env.example` thành `.env` bằng `cp .env.example .env` hoặc `Copy-Item .env.example .env` trên PowerShell. Điền `ADMIN_PASSCODE` để đăng nhập kiểm duyệt, và đặt `ADMIN_SESSION_SECRET` nếu cần khóa ký phiên riêng. Server tự đọc `.env` ở thư mục gốc và ưu tiên biến đã có trong môi trường. Để chạy bằng tệp JSON trong `data/`, để trống `DATABASE_URL` và `POSTGRES_URL`. Server có thể chạy mà không cần tệp `.env`.

3. **Nạp dữ liệu mẫu khi thử trên bản clone mới.**
   ```bash
   npm run seed:demo
   ```
   Lệnh sao chép các tệp còn thiếu từ `examples/data/` vào `data/` và giữ nguyên các tệp đã có. Hồ sơ, chiến dịch và số liệu mẫu đều là hư cấu. Các ghim dùng tọa độ minh họa cấp thành phố. *(Nếu muốn tự xây dựng bộ cào dữ liệu báo chí riêng, xem đặc tả điều kiện và regex tại [docs/CRAWLING_SPEC.md](docs/CRAWLING_SPEC.md)).*

4. **Build frontend và khởi chạy server.**
   ```bash
   npm run build
   npm start
   ```
   Mở `http://localhost:3001`. Khi phát triển frontend, có thể chạy `npm run dev --prefix frontend` ở terminal riêng trong lúc backend chạy ở cổng mặc định.

---

## Triển khai lên Vercel

1. Kết nối repository với Vercel (Root Directory là thư mục gốc của project).
2. Thiết lập các biến môi trường trong Vercel Project Settings:
   - `ADMIN_PASSCODE` (bắt buộc cho kiểm duyệt)
   - `ADMIN_SESSION_SECRET` (khuyến nghị)
   - `DATABASE_URL` (cần để lưu dữ liệu khi filesystem trên Vercel chỉ đọc)
3. Vercel tự build frontend và chạy API theo `vercel.json`. Cấu hình triển khai loại trừ `data/` và crawler Python. Tính năng trích xuất bài báo và chạy crawler cần một máy chủ có Python.

---

## Đóng góp & Giấy phép

Mọi đóng góp (PR, báo lỗi, cải thiện parser báo chí, nâng cao độ chính xác geocoding) đều được hoan nghênh. Vui lòng đọc [SECURITY.md](SECURITY.md) trước khi báo cáo vấn đề liên quan đến bảo mật.

Mã nguồn do dự án phát hành và dữ liệu mẫu dùng giấy phép [MIT](LICENSE). Worker MapLibre GL JS đi kèm [giấy phép của MapLibre và các thành phần liên quan](frontend/public/assets/maplibre-gl-LICENSE.txt). Quyền tái phân phối ảnh và nội dung từ các nguồn bên ngoài cần được xác minh riêng.

## Trước khi công khai repository

Chỉ đưa dữ liệu giả lập trong `examples/data/` vào bản phát hành. Giữ dữ liệu chạy thực tế và hàng đợi kiểm duyệt trong `data/`. Giữ cấu hình và khóa thật trong tệp môi trường cục bộ hoặc kho bí mật của môi trường triển khai.

Rà cả danh sách tệp đã được Git theo dõi, lịch sử commit, các nhánh và thẻ trước khi đổi repository sang public. Nếu thông tin xác thực từng xuất hiện trong Git, hãy thu hồi hoặc thay mới khóa và xử lý các tham chiếu chứa khóa trước khi mở repo. Kiểm tra cả dữ liệu thật từng được đưa vào lịch sử.
