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
   - **Map:** vùng được chia thành nhiều dải màu theo ramp (ví dụ vùng có gradient từ NDVI −0,2 đến 0,8 và một ô NoData không tô), độ đục vùng tô 0,65, **viền vùng** hai nét (đọc được trên basemap sáng nhất và tối nhất), vùng vẽ nằm trên;
   - **Tab Layer:** 2 layer kết quả cạnh layer raster/vector thường; ô màu của dòng là gradient của ramp; dòng phụ `Kết quả NDVI · mean 0,54`, một dòng "ước lượng"; dòng mở rộng: khối **Kết quả** (chú giải thang màu −1 → 1 + số liệu), Opacity, khối **Style** với **Dải màu** (select ramp) và **Tô vùng** (slider) và Khôi phục mặc định; không có ô chọn màu;
   - **Popup:** một kết quả với giá trị pixel lớn + ô màu + dải; trạng thái đang đọc, không dữ liệu, ngoài raster, lỗi (có Thử lại); nhiều kết quả (cuộn); "ước lượng" và cảnh báo `outOfRange`/độ phủ; popup gần mép màn hình (đổi phía);
   - con trỏ `pointer` trên layer kết quả (ghi chú trong mockup).
2. Đo tương phản của màu dải trên basemap sáng nhất và tối nhất ở độ đục 0,65 và 1; ghi số đo, nêu giới hạn đã chấp nhận (spec §3 #7). Tận dụng bảng đo của bản 1 (màu RdYlGn theo dải), thêm độ đục.
3. Chờ người dùng duyệt (spec CR-10 bản 2 và mockup cùng lúc); ghi kết quả duyệt vào "Kết quả test".

**Không làm:**
- Code Vue. Dữ liệu mẫu mới (mẫu gradient do BE-16 tạo; mockup dùng số liệu giả).

## Acceptance Criteria

- [ ] AC1: Mockup có đủ màn hình ở mục Phạm vi 1, cả 2 theme, chụp kiểm bằng Chrome.
- [ ] AC2: Số đo tương phản màu theo ramp (độ đục 0,65 và 1) ghi trong task.
- [ ] AC3: Người dùng đã duyệt mockup và spec bản 2 (ghi ngày, điều chỉnh).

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

_Điền khi hoàn thành bản 2: ngày, lệnh đã chạy, pass/fail, ghi chú._
