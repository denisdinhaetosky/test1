# FE-35: Popup kết quả và khối Kết quả trong dòng layer (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 150m |
| Phụ thuộc | FE-34, mockup SH-06 đã duyệt |
| Spec | `analysis-result-layer-spec.md` §3 #4, #6; §7 |

## Mô tả

As a map user looking at result layers, I want to click one on the map, or open its row in the Layer tab, to read its values, so that I do not have to recompute to see them.

## Phạm vi

**Làm:**
1. Dòng layer kết quả (`LayerPanel.vue`): dòng phụ `Kết quả {chỉ số} · mean {giá trị}` (+ "ước lượng") thay "Vector"; dòng mở rộng có khối **Kết quả** trên khối Style.
2. Component dùng chung cho nội dung kết quả (popup và khối Kết quả), dùng hàm định dạng của `lib/analysis.ts`.
3. Popup (component mới, ví dụ `ResultPopup.vue`) và composable xử lý click/rê chuột trên lớp tô của layer kết quả đang hiện:
   - chỉ chạy khi không ở chế độ vẽ, sửa vùng, chọn feature;
   - liệt kê mọi kết quả tại điểm click theo thứ tự layer từ trên xuống;
   - đóng: ×, Esc, click chỗ trống, bật chế độ khác, đổi basemap; layer bị gỡ/ẩn → bỏ mục;
   - neo vào điểm click, đi theo map, vị trí bằng `popoverPlacement`; `mv-float`, hai theme;
   - con trỏ `pointer` khi rê trên layer kết quả.
4. Câu chữ trong module messages; Vitest cho logic thuần (chọn mục popup, điều kiện mở/đóng, dòng phụ).

**Không làm:**
- Popup cho layer vector thường. Dependency mới (không dùng `maplibregl.Popup` nếu không khớp design; quyết định ghi lại trong task).

## Yêu cầu kỹ thuật

- Popup không lấy focus khi mở; `role="dialog"` không modal, `aria-labelledby` trỏ tới tiêu đề; nút × có nhãn.
- Esc đóng popup không làm hỏng quy tắc Esc của chế độ vẽ (FE-26) và menu/popover khác.
- Không truyền thông tin chỉ bằng màu (cảnh báo có chữ).

## Acceptance Criteria

- [ ] AC1: Dòng phụ và khối Kết quả đúng mockup; khối Kết quả đọc được bằng bàn phím (mở dòng bằng Enter/Space).
- [ ] AC2: Click layer kết quả mở popup đúng nội dung; nhiều layer chồng → danh sách theo thứ tự trên xuống; click chỗ trống/× /Esc đóng.
- [ ] AC3: Không mở popup khi đang vẽ, sửa vùng, chọn feature; bật các chế độ đó hoặc đổi basemap thì popup đóng.
- [ ] AC4: Popup đi theo khi kéo/zoom, không tràn khung ở mép màn hình; gỡ/ẩn layer cập nhật popup.
- [ ] AC5: 2 theme × 1366/1920: axe không lỗi `serious`/`critical` trên dòng layer kết quả và popup, không lỗi console; Vitest, `vue-tsc`, build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE35-01 | Auto | AC2, AC3 | — | Vitest logic chọn mục popup, điều kiện mở/đóng, dòng phụ | Pass |
| TC-FE35-02 | Chrome | AC1 | 2 layer kết quả | Tab tới dòng, mở bằng Enter, đọc khối Kết quả | Đúng nội dung, focus đúng |
| TC-FE35-03 | Chrome | AC2, AC4 | 2 layer kết quả chồng nhau (cùng vùng, khác raster) | Click vùng chồng, kéo map, click gần mép, gỡ một layer | 2 mục, đi theo map, không tràn, còn 1 mục |
| TC-FE35-04 | Chrome | AC3 | Popup đang mở | Bật vẽ polygon; bật chọn feature; đổi basemap; click khi đang vẽ | Popup đóng, không mở khi đang ở chế độ khác |
| TC-FE35-05 | Chrome | AC5 | — | 2 theme × 2 viewport, axe | Sạch |

## Ghi chú / Rủi ro

- Quy tắc Chrome trên máy này: `launchPersistentContext` với profile cố định ngoài repo (CLAUDE.md cá nhân).

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
