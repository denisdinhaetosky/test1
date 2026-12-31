# SH-06: Mockup layer kết quả và popup (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 75m |
| Phụ thuộc | — |
| Spec | `analysis-result-layer-spec.md` §3 #9; §5.2; §6; §7 |

## Mô tả

As the product owner, I want to approve how a result layer looks in the Layer tab and on the map before it is built, so that the popup and the row are settled once.

## Phạm vi

**Làm:**
1. Bổ sung vào `docs/design/map-viewer-mockup.html` (cùng token, 2 theme, khung 1366/1024):
   - tab Layer có 2 layer kết quả cạnh layer raster/vector thường: dòng phụ `Kết quả NDVI · mean 0,54`, có một dòng "ước lượng";
   - dòng layer kết quả mở rộng: khối **Kết quả** trên khối Style;
   - map có layer kết quả tô màu theo mean (ví dụ mean 0,54 và 0,12 để thấy màu xanh và vàng), vùng vẽ nằm trên;
   - popup: một kết quả; nhiều kết quả (cuộn); kết quả có "ước lượng", cảnh báo `outOfRange`, cảnh báo độ phủ; popup gần mép màn hình (đổi phía);
   - con trỏ `pointer` trên layer kết quả (ghi chú trong mockup).
2. Đo tương phản màu tô theo ramp tại các mean mẫu trên basemap sáng nhất và tối nhất; ghi số đo, nêu rõ giới hạn đã chấp nhận (spec §3 #7).
3. Chờ người dùng duyệt; ghi kết quả duyệt vào "Kết quả test".

**Không làm:**
- Code Vue. Dữ liệu mẫu mới (dùng mẫu của SH-05).

## Acceptance Criteria

- [ ] AC1: Mockup có đủ màn hình ở mục Phạm vi 1, cả 2 theme, chụp kiểm bằng Chrome.
- [ ] AC2: Số đo tương phản màu theo ramp ghi trong task.
- [ ] AC3: Người dùng đã duyệt mockup (ghi ngày, điều chỉnh).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH06-01 | Manual | AC1 | — | Mở mockup, chụp 2 theme × 2 khung | Đủ màn hình |
| TC-SH06-02 | Manual | AC2 | — | Đo tương phản màu tô tại mean mẫu trên nền sáng/tối | Có số đo |
| TC-SH06-03 | Manual | AC3 | — | Gửi người dùng duyệt | Đã duyệt |

## Ghi chú / Rủi ro

- FE-35 không bắt đầu trước khi AC3 đạt. BE-15, FE-34 không chờ.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
