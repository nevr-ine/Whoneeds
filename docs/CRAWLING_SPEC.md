# Đặc tả thu thập & chuẩn hóa dữ liệu (Crawling Spec)

> **Lưu ý:** Mã nguồn script crawler cục bộ (`/crawler/`) không được đưa lên repository công khai. Tài liệu này mô tả đầy đủ kiến trúc, nguồn tin, điều kiện lọc, các mẫu Regex và schema JSON đầu ra để bất kỳ ai fork dự án đều có thể tự xây dựng bộ thu thập tương thích.

---

## 1. Nguồn báo chí chính thống (Allowlist / Denylist)

Hệ thống chỉ tiếp nhận hoàn cảnh từ chuyên mục nhân ái của các cơ quan báo chí chính thống (`OFFICIAL_PRESS_DOMAINS` trong `server/index.js`):

| Báo / Đài | Chuyên mục | URL gốc |
| --- | --- | --- |
| Dân trí | Tấm lòng nhân ái | `https://dantri.com.vn/tam-long-nhan-ai/hoan-canh.htm` |
| VietNamNet | Chia sẻ | `https://vietnamnet.vn/ban-doc/chia-se` |
| Thanh Niên | Lá lành đùm lá rách | `https://thanhnien.vn/ban-doc/la-lanh-dum-la-rach.htm` |
| Sài Gòn Giải Phóng | Nhịp cầu nhân ái | `https://www.sggp.org.vn/nhip-cau-nhan-ai/` |
| Lao Động | Tấm lòng vàng | `https://laodong.vn/tlv-canh-doi` |
| Sức khỏe & Đời sống | Vòng tay nhân ái | `https://giadinh.suckhoedoisong.vn/vong-tay-nhan-ai.htm` |
| Nhân Đạo VTV1 | Nhịp cầu nhân ái | `https://nhandaovtv.vn/nhip-cau-nhan-ai-vtv1.htm` |

- **Từ chối (Denylist):** Mọi đường dẫn mạng xã hội (`facebook.com`, `fb.com`, `tiktok.com`, `zalo.me`, `instagram.com`, `threads.net`, `youtube.com`, `youtu.be`) đều bị chặn ở API (`isOfficialPressUrl`).

---

## 2. Điều kiện lọc & từ khóa loại trừ

Một bài báo chỉ được giữ lại thành hồ sơ hoàn cảnh khi thỏa mãn **tất cả** các điều kiện sau:

1. **Có từ khóa hoàn cảnh (`HARDSHIP_REQUIRED_KEYWORDS`):** Nội dung tiêu đề hoặc tóm tắt phải chứa ít nhất một từ khóa liên quan tới khó khăn/bệnh tật/tai nạn (ví dụ: `hoàn cảnh`, `khó khăn`, `nghèo`, `mồ côi`, `ung thư`, `bệnh`, `tai nạn`, `hiểm nghèo`, `chạy thận`, `viện phí`, `mổ tim`, `neo đơn`, `khuyết tật`, `suy thận`, `bỏng`, `cơ nhỡ`, `thương tâm`, ...).
2. **Không thuộc tin PR / sự kiện / tổ chức (`PR_REJECT_KEYWORDS`):** Loại bỏ bài viết chứa từ khóa doanh nghiệp, ngân hàng, hành chính, sự kiện thiện nguyện, bếp cơm/nhóm thiện nguyện hoặc tin tổng kết gộp nhiều hoàn cảnh:
   - Doanh nghiệp / hành chính: `tài trợ`, `trao giải`, `doanh nghiệp`, `ngân hàng`, `khai trương`, `hội nghị`, `hội thảo`, `ubnd`, `đại hội`, `nghị quyết`, `quốc hội`, `chính phủ`, `khởi tố`, `bắt giữ`.
   - Nhóm thiện nguyện / bếp cơm / sự kiện: `nhóm thiện nguyện`, `phần cơm thiện nguyện`, `suất cơm thiện nguyện`, `cơm 0 đồng`, `cơm 1.000`, `bếp ăn từ thiện`, `bếp ăn 0 đồng`, `giải golf`, `khánh thành`, `trao học bổng`, `tặng học bổng`, `tặng học phí cho học sinh`, `trao quà trung thu`, `tết ấm vùng cao`, `chuyến xe nhân ái`, `khám, cấp thuốc miễn phí`, `chương trình thiện nguyện`, `tết cho em`, `nhà đại đoàn kết`, `những tấm lòng vàng`, `đồng hành cùng báo`, `tặng sách cho các trường`.
   - Tin tổng kết gộp nhiều hoàn cảnh: `trao, chuyển tiền bạn đọc`, `kết chuyển tấm lòng bạn đọc`, `mời độc giả chung tay`.
3. **Họ tên & địa chỉ hợp lệ:**
   - Tên nhân vật (`fullName`) phải bắt đầu bằng chữ hoa, có ít nhất 2 từ, không chứa ký tự thừa.
   - Địa chỉ (`address`) không nằm trong danh sách địa chỉ tòa soạn/cơ quan (`BAD_ADDRESS_PHRASES` như `giảng võ`, `268 nguyễn đình chiểu`, `432-434 nguyễn thị minh khai`, `156 xã đàn`, `lô e2`, ...).
   - Ảnh đại diện không dùng placeholder `unsplash.com`.
4. **Phân loại trạng thái hỗ trợ (`supportStatus`):**
   - Mặc định `'needed'`.
   - Chuyển sang `'supported'` nếu tiêu đề khớp nhóm `SUPPORTED_TITLE_KEYWORDS` (ví dụ: `trao hơn`, `bạn đọc trao`, `kết chuyển`, `đã trao`, `trao tiền`, `tiếp nhận`, ...).
5. **Phân loại nhóm đối tượng (`category`):**
   - So khớp theo thứ tự ưu tiên: `Bệnh hiểm nghèo` → `Tai nạn` → `Trẻ em mồ côi` → `Người già neo đơn` → mặc định `Hoàn cảnh đặc biệt`.

---

## 3. Các mẫu Regex trích xuất tiêu biểu

### 3.1. Metadata & Ngày xuất bản
- **Meta tag OpenGraph/HTML:**
  ```regex
  <meta[^>]+(?:property|name)=["']<prop>["'][^>]+content=["']([^"']+)["']
  ```
- **Ngày xuất bản (`extract_published_date`):**
  - Chuẩn ISO từ `article:published_time` hoặc `"datePublished"`: `(\d{4}-\d{2}-\d{2})`
  - Định dạng `DD/MM/YYYY` trong thẻ `.time`: `<div[^>]+class=["'][^"']*\btime\b[^"']*["'][^>]*>\s*(\d{2})/(\d{2})/(\d{4})`
  - Định dạng trên URL (`ngay-DD-MM-YYYY`): `ngay-(\d{2})-(\d{2})-(\d{4})`

### 3.2. Họ tên, Năm sinh & Chuẩn hóa địa chỉ
- **Nhận diện tên theo tiền tố nhân xưng (`PERSONAL_PREFIXES`):**
  `ông|bà|anh|chị|em|cháu|bé|cụ|lão|góa phụ|nam sinh|nữ sinh|bệnh nhi|bệnh nhân|cô giáo|thầy giáo` theo sau bởi chuỗi 2–5 từ viết hoa (ví dụ: `(?:ông|bà|anh|chị|em|cháu|bé|cụ)\s+([A-ZÀ-Ỹ][\wÀ-ỹ]*(?:\s+[A-ZÀ-Ỹ][\wÀ-ỹ]*){1,4})`).
- **Tách tiền tố trong ngoặc ở địa chỉ:**
  `^[^()]{1,35}\)\s*(?:ở|tại|trú tại)?\s*(.+)$`
- **Mở rộng viết tắt hành chính (kiểu báo Thanh Niên / SGGP):**
  - `\bP\.\s*` → `Phường `
  - `\bQ\.\s*` → `Quận `
  - `\bH\.\s*` → `Huyện `
  - `\bX\.\s*` → `Xã `
  - `\bTT\.\s*` → `Thị trấn `
  - `\bTP\.\s*` → `TP. `
- **Chống trùng lặp:** Chuẩn hóa `articleUrl` (lowercase, bỏ dấu `/` cuối) và băm MD5 để tạo `id`.

---

## 4. Quy trình Geocoding & Độ chính xác tọa độ (`locationPrecision`)

1. **Truy vấn Photon OpenStreetMap (`https://photon.komoot.io/api/`):**
   - Thử lần lượt từ địa chỉ đầy đủ đến 3 cấp cuối (`Xã, Huyện, Tỉnh`) và 2 cấp cuối (`Huyện, Tỉnh`), lưu cache theo địa chỉ để tránh gọi lặp.
   - Chỉ chấp nhận tọa độ nằm trong vùng lãnh thổ Việt Nam: `8.0 <= lat <= 23.5` và `102.0 <= lng <= 110.0`.
2. **Không fallback về Hà Nội:**
   - Nếu không nhận diện được địa phương, hệ thống trả về `lat: null, lng: null, region: 'Chưa xác định', locationPrecision: 'unverified'`.
3. **Quy ước 3 mức độ chính xác (`locationPrecision`):**
   - `'verified'`: Tọa độ đã được xác minh rõ ràng (cho phép bật chỉ đường OSRM và liên kết Google Maps).
   - `'estimated'`: Tọa độ ước lượng cấp quận/huyện/tỉnh hoặc hồ sơ cũ thiếu trường `locationPrecision` (hiển thị nhãn *"Vị trí ước lượng"*, tạm khóa chỉ đường).
   - `'unverified'`: Thiếu tọa độ hợp lệ (vẫn hiển thị trong danh sách với nhãn *"Chưa có tọa độ"*, không vẽ ghim lên bản đồ).

---

## 5. Chiến dịch cộng đồng real-time (`server/campaignsFetcher.js`)

API `POST /api/campaigns/refresh` chạy trực tiếp bằng Node.js `fetch` (tương thích Vercel serverless) trên 3 nguồn:

- **GiveNow (`https://givenow.vn/du-an/`):** Bóc tách thẻ `.progression-studios-index-shadow`; loại bỏ các thẻ có chữ kết thúc/đạt mục tiêu hoặc `goal <= 0 || raised >= goal`.
- **MoMo (`https://momo.vn/trai-tim-momo`, `/cong-dong`, `/heo-dat-momo`):** Đọc JSON trong `<script id="__NEXT_DATA__">`; loại bỏ chiến dịch có `IsEndCampaign === true`, `FinishPercent >= 100`, `goal > 0 && raised >= goal`, hoặc `TimeToEndDate` đã hết hạn (`0 ngày`, `hết hạn`, `kết thúc`).
- **Quỹ Hy Vọng (`https://quyhyvong.com/chuong-trinh`):** Thu thập các đường dẫn `/chuong-trinh/...` đang hoạt động và loại bỏ tiêu đề đã kết thúc.

---

## 6. Schema JSON đầu ra

### `data/cases.json`
```json
{
  "id": "crawl-example-1",
  "fullName": "Nguyễn Văn A",
  "title": "Tiêu đề bài báo",
  "birthYear": "1985",
  "address": "Xã ..., Huyện ..., Tỉnh ...",
  "region": "Miền Bắc | Miền Trung | Miền Nam | Chưa xác định",
  "category": "Bệnh hiểm nghèo | Tai nạn | Trẻ em mồ côi | Người già neo đơn | Hoàn cảnh đặc biệt",
  "story": "Tóm tắt hoàn cảnh",
  "lat": 21.0285,
  "lng": 105.8542,
  "locationPrecision": "verified | estimated | unverified",
  "source": "Dân trí",
  "section": "TẤM LÒNG NHÂN ÁI",
  "articleUrl": "https://...",
  "imageUrl": "https://...",
  "supportStatus": "needed | supported",
  "publishedAt": "2026-12-01",
  "bankInfo": {
    "accountName": "...",
    "accountNumber": "...",
    "bankName": "..."
  }
}
```

### `data/campaigns.json`
```json
{
  "id": "givenow-abc123",
  "title": "Tên chiến dịch",
  "organizer": "Đơn vị tổ chức",
  "region": "Miền Bắc | Miền Trung | Miền Nam | Toàn quốc",
  "category": "Danh mục",
  "raised": 50000000,
  "goal": 100000000,
  "supporters": 120,
  "articleUrl": "https://...",
  "description": "Mô tả ngắn",
  "imageUrl": "https://..."
}
```
