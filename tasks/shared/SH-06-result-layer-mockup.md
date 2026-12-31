# SH-06: Mockup layer kết quả theo dải và popup (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 90m (bản 2; bản 1 đã làm 75m) |
| Phụ thuộc | — |
| Spec | `analysis-result-layer-spec.md` §3 #1, #4, #7, #9; §6; §7; §8 |

## Mô tả

As the product owner, I want to approve how a result layer looks on the map, in the Layer tab and in the popup before it is built, so that the zone colours, the legend, the style block and the pixel value are settled once.

## Phạm vi

**Làm (bản 2):**
1. Sửa `docs/design/map-viewer-mockup.html` (cùng token, 2 theme, khung 1366/1024; thay các màn nhóm **x** của bản 1):
   - **Map:** vùng được chia thành nhiều dải màu theo ramp (ví dụ vùng có gradient từ NDVI −0,2 đến 0,8 và một ô NoData không tô), độ đục vùng tô 0,8, **viền vùng** hai nét (đọc được trên basemap sáng nhất và tối nhất), vùng vẽ nằm trên;
   - **Tab Layer:** 2 layer kết quả cạnh layer raster/vector thường; ô màu của dòng là gradient của ramp; dòng phụ `Kết quả NDVI · mean 0,54`, một dòng "ước lượng"; dòng mở rộng: khối **Kết quả** (chú giải thang màu −1 → 1 + số liệu), Opacity, khối **Style** với **Dải màu** (select ramp) và **Tô vùng** (slider) và Khôi phục mặc định; không có ô chọn màu;
   - **Popup:** một kết quả với giá trị pixel lớn + ô màu + dải; trạng thái đang đọc, không dữ liệu, ngoài raster, lỗi (có Thử lại); nhiều kết quả (cuộn); "ước lượng" và cảnh báo `outOfRange`/độ phủ; popup gần mép màn hình (đổi phía);
   - con trỏ `pointer` trên layer kết quả (ghi chú trong mockup).
2. Đo tương phản của màu dải trên basemap sáng nhất và tối nhất ở độ đục 0,8 và 1; ghi số đo, nêu giới hạn đã chấp nhận (spec §3 #7). Tận dụng bảng đo của bản 1 (màu RdYlGn theo dải), thêm độ đục.
3. Chờ người dùng duyệt (spec CR-10 bản 2 và mockup cùng lúc); ghi kết quả duyệt vào "Kết quả test".

**Không làm:**
- Code Vue. Dữ liệu mẫu mới (mẫu gradient do BE-16 tạo; mockup dùng số liệu giả).

## Acceptance Criteria

- [x] AC1: Mockup có đủ màn hình ở mục Phạm vi 1, cả 2 theme, chụp kiểm bằng Chrome.
- [x] AC2: Số đo tương phản màu theo ramp (độ đục 0,8 và 1) ghi trong task.
- [x] AC3: Người dùng đã duyệt mockup và spec bản 2 (ghi ngày, điều chỉnh).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH06-01 | Manual | AC1 | — | Mở mockup, chụp 2 theme × 2 khung | Đủ màn hình |
| TC-SH06-02 | Manual | AC2 | — | Đo tương phản màu tô tại các dải trên nền sáng/tối | Có số đo |
| TC-SH06-03 | Manual | AC3 | — | Gửi người dùng duyệt | Đã duyệt |

## Ghi chú / Rủi ro

- FE-35 và FE-37 không bắt đầu trước khi AC3 đạt. BE-16, BE-17, FE-36 không chờ.

## Lịch sử

Bản 1 (2026-12-31, commit `904e643`): mockup layer một polygon một màu theo mean, khối Kết quả, popup số liệu; đo tương phản RdYlGn theo mean (nét 1,5 px: trên nền sáng chỉ mean ≤ −0,66 hoặc ≥ 0,77 đạt 3:1; trên nền tối chỉ hai đầu mút không đạt). Người dùng xem và nói không đúng ý (cần polygon theo dải giá trị và giá trị pixel khi click), nên làm lại bản 2. Bảng đo bản 1 vẫn dùng được cho màu ramp; câu hỏi A/B (nét viền tối) được thay bằng "viền vùng hai nét" ở bản 2.

## Kết quả test

Bản 2, 2026-12-31. Mockup `docs/design/map-viewer-mockup.html`, nhóm "Kết quả (x, CR-10)", 10 màn: `x-layers`, `x-layers-end`, `x-ramp`, `x-popup-1`, `x-popup-n`, `x-popup-edge`, `x-popup-loading`, `x-popup-nodata`, `x-popup-outside`, `x-popup-error` (hash `#screen=<id>&theme=dark|light&frame=1366|1024`).

- **AC1 đạt (chờ duyệt thị giác):** Chrome thật (Playwright, profile cố định ngoài repo), 10 màn × 2 theme × 2 khung = 40 ảnh, 0 lỗi console, 0 popup ra ngoài khung, 0 panel tràn ngang. Popup tự đổi bên khi gần mép phải (`x-popup-edge`). Khi nội dung dài hơn 440 px, phần dưới của popup cuộn trong popup.
- **AC2 đạt:** đo trong trang (bảng 20 dải, cuối trang mockup, `window.SH06`). Màu tô trộn với nền ở độ đục 65 % và 100 %, so với nền sáng nhất trong 4 nền sáng và nền tối nhất, ngưỡng 3:1.
  - Độ đục 80 % (mặc định, đã duyệt; mockup đo ban đầu ở 65 %, đổi lên 80 % sau khi duyệt): nền sáng dải 0–1 và 19 đạt; nền tối dải 2–18 đạt (dải 0–1 và 19 dưới 3:1).
  - Độ đục 100 %: nền sáng dải 0–2 và 18–19 đạt; nền tối dải 1–19 đạt (dải 0 là 2,8:1).
  - Viền vùng hai nét (casing trắng 5 px + nét `#0f172a` 2 px): nét so với casing 17,7:1 và 15,1:1, nên viền thấy được trên cả hai nền.
  - **Giới hạn đã chấp nhận (spec §3 #7):** trên nền sáng ở độ đục mặc định 80 %, các dải vàng và xanh nhạt (NDVI khoảng 0 đến 0,5) gần như không tách khỏi nền về độ sáng. Chúng vẫn phân biệt được qua màu đậm hai bên, có chú giải; người dùng kéo Tô vùng lên 100 % hoặc đổi Dải màu; giá trị luôn có chữ trong popup.
- **AC3 đạt (2026-12-31):** người dùng duyệt spec bản 2 và mockup với hai điều chỉnh: (1) chú giải giữ **20 ô rời** (khớp các dải trên map); (2) độ đục Tô vùng mặc định **80 %** thay cho 65 % (màu raster bên dưới lẫn vào các dải ở 65 %). Mockup và spec đã đổi theo, ảnh chụp chạy lại (40 ảnh, 0 lỗi).
- Ảnh chụp: `%TEMP%\sh06v2\shots` (tạm, có thể mất khi dọn thư mục).
