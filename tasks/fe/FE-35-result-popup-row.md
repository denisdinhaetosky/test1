# FE-35: Popup giá trị pixel khi click layer kết quả (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 180m (bản 2; bản 1 là 150m gồm cả khối Kết quả, nay ở FE-37) |
| Phụ thuộc | FE-36, BE-17, FE-37 (component số liệu), mockup SH-06 đã duyệt |
| Spec | `analysis-result-layer-spec.md` §3 #4, #6; §5; §8.3 |

## Mô tả

As a map user looking at a result layer, I want to click a point and read the index value of that pixel together with the region figures, so that I can check a specific spot.

## Phạm vi

**Làm:**
1. `lib/api.ts`: `analysePixel(rasterId, body, signal)` và kiểu response (BE-17).
2. Composable xử lý click/rê chuột trên lớp `-hit` (vùng, kể cả chỗ NoData) của layer kết quả đang hiện (`usePickResult` hoặc tên tương tự):
   - chỉ chạy khi không ở chế độ vẽ, sửa vùng, chọn feature;
   - liệt kê mọi kết quả tại điểm click theo thứ tự layer từ trên xuống; mỗi mục gọi `analysePixel` với `rasterId`, `bands`, `scaling` (hai band, từ thuộc tính đã lưu) và `lngLat` của click; huỷ khi đóng hoặc click chỗ khác;
   - trạng thái từng mục: đang đọc / có giá trị / `nodata` / `zeroDenominator` / `outsideRaster` / lỗi (Thử lại);
   - đóng: ×, Esc, click chỗ trống, bật chế độ khác, đổi basemap; layer bị gỡ/ẩn → bỏ mục;
   - con trỏ `pointer` khi rê trên layer kết quả.
3. Popup (component mới, ví dụ `ResultPopup.vue`): mỗi mục có tên layer, giá trị pixel lớn + ô màu theo ramp hiện tại (`colorAt` tại `zone.mid`) + dải ("dải 0,5 đến 0,6"), rồi số liệu vùng (component dùng chung của FE-37); ghi chú "ước lượng" khi lưới dải thô hơn file; neo vào điểm click, đi theo map, vị trí bằng `popoverPlacement`; `mv-float`, hai theme.
4. Câu chữ trong module messages (kèm câu lỗi theo mã); Vitest cho logic thuần (chọn mục, điều kiện mở/đóng, chọn câu theo `status`, dựng request).

**Không làm:**
- Popup cho layer vector thường. Dependency mới (không dùng `maplibregl.Popup` nếu không khớp design; quyết định ghi lại trong task).

## Yêu cầu kỹ thuật

- Popup không lấy focus khi mở; `role="dialog"` không modal, `aria-labelledby` trỏ tới tiêu đề; nút × có nhãn; vùng `role="status"` cho "Đang đọc giá trị…" có sẵn trong DOM.
- Esc đóng popup không làm hỏng quy tắc Esc của chế độ vẽ (FE-26) và menu/popover khác.
- Không truyền thông tin chỉ bằng màu (cảnh báo có chữ).
- Giá trị hiển thị lấy từ response của backend (không tính ở trình duyệt); ô màu = màu ramp đang chọn tại `zone.mid` của response.
- Kinh độ click đưa về −180…180 (`lngLat.wrap()`) trước khi gửi.

## Acceptance Criteria

- [ ] AC1: Click vào layer kết quả mở popup với giá trị pixel đúng (mẫu có giá trị biết trước) và dải màu đúng; số liệu vùng đúng.
- [ ] AC2: Các trạng thái đang đọc, không dữ liệu, ngoài raster, lỗi (Thử lại) hiển thị đúng; không còn request treo khi đóng popup.
- [ ] AC3: Nhiều layer chồng → danh sách theo thứ tự trên xuống, mỗi mục giá trị riêng; click chỗ trống/× /Esc đóng.
- [ ] AC4: Không mở popup khi đang vẽ, sửa vùng, chọn feature; bật các chế độ đó hoặc đổi basemap thì popup đóng.
- [ ] AC5: Popup đi theo khi kéo/zoom, không tràn khung ở mép màn hình; gỡ/ẩn layer cập nhật popup.
- [ ] AC6: 2 theme × 1366/1920: axe không lỗi `serious`/`critical` trên popup, không lỗi console; Vitest, `vue-tsc`, build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE35-01 | Auto | AC2, AC3, AC4 | — | Vitest logic chọn mục popup, điều kiện mở/đóng, câu theo `status`, dựng request | Pass |
| TC-FE35-02 | Chrome | AC1 | `geotiff_4band_ndvi_gradient.tif`, vùng nhiều dải | Click các dải khác nhau; so với giá trị mong đợi | Đúng giá trị và dải |
| TC-FE35-03 | Chrome | AC2 | Chặn/giả lỗi request; click ô NoData và ngoài raster | Click | Đúng từng trạng thái, Thử lại chạy |
| TC-FE35-04 | Chrome | AC3, AC5 | 2 layer kết quả chồng nhau | Click vùng chồng, kéo map, click gần mép, gỡ một layer | 2 mục, đi theo map, không tràn, còn 1 mục |
| TC-FE35-05 | Chrome | AC4 | Popup đang mở | Bật vẽ polygon; bật chọn feature; đổi basemap; click khi đang vẽ | Popup đóng, không mở khi đang ở chế độ khác |
| TC-FE35-06 | Chrome | AC6 | — | 2 theme × 2 viewport, axe | Sạch |

## Ghi chú / Rủi ro

- Quy tắc Chrome trên máy này: `launchPersistentContext` với profile cố định ngoài repo (CLAUDE.md cá nhân).

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
