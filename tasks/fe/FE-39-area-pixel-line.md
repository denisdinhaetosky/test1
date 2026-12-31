# FE-39: Dòng diện tích và pixel chung cho kết quả phân tích (CR-11)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 60m |
| Phụ thuộc | mockup SH-07 đã duyệt |
| Spec | `map-viewer-refinements-spec.md` §3 #3; §5 |

## Mô tả

As an analyst, I want the result to say which area was used and how many pixels were skipped and why, so that I understand the numbers without guessing what "a / b" means.

Bối cảnh: `AnalysisResult.vue` tự dựng "Pixel hợp lệ a / b · diện tích" và dòng "N pixel NoData bỏ qua" (gộp cả mẫu số 0); `resultView.resultSummary()` (khối Kết quả, popup) dựng chuỗi tương tự nhưng không có dòng bỏ qua. Layer kết quả không lưu `nodata`/`zeroDenominator`.

## Phạm vi

**Làm:**
1. Một hàm thuần (ví dụ trong `lib/analysis.ts` hoặc `lib/resultView.ts`) nhận `valid`, `nodata`, `zeroDenominator`, `validAreaM2` và trả `{ area: string, skipped: string | null }` theo spec §5.1. Câu chữ trong module messages.
2. `AnalysisResult.vue` và `resultSummary()`/`ResultSummary.vue` dùng hàm này; bỏ chuỗi cũ.
3. `lib/resultLayer.ts`: lưu thêm `pixelsNodata`, `pixelsZeroDenominator`. Ghi chú trỏ về CR-11 ở spec CR-10 §6.3.
4. Vitest: các ca của spec §5.1; cập nhật test cũ (`resultView.spec.ts` "Pixel hợp lệ …").

**Không làm:**
- Đổi số liệu khác, quy tắc "đã cũ", popup.

## Acceptance Criteria

- [x] AC1: Không có pixel bị loại → chỉ dòng "Diện tích tính: … (… pixel)". — Vitest `pixelLines` (TC-FE39-01): "Diện tích tính: 133,6 ha (133.608 pixel)", không có dòng thứ hai.
- [x] AC2: Có pixel bị loại → dòng "Bỏ qua …" đúng số theo lý do, bỏ phần có số 0. — Vitest: cả hai lý do ("Bỏ qua 24 pixel: 20 không có dữ liệu (NoData), 4 có mẫu số bằng 0"), một lý do ("Bỏ qua 20 pixel không có dữ liệu (NoData)" / "Bỏ qua 4 pixel có mẫu số bằng 0"); Chrome: "Bỏ qua 3.640 pixel không có dữ liệu (NoData)".
- [x] AC3: Cùng nội dung ở tab Phân tích, khối Kết quả, popup. — Vitest TC-FE39-02 (`resultSummary` bằng `pixelLines` của response); Chrome TC-FE39-03: tab Phân tích, khối Kết quả và popup cùng hai dòng.
- [x] AC4: Vitest, build pass. — `npm run test` 647 passed, `vue-tsc` sạch, `npm run build` pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE39-01 | Auto | AC1, AC2 | — | Hàm với (0, 0), (20, 0), (0, 4), (20, 4) pixel bỏ qua | Chuỗi đúng spec §5.1 |
| TC-FE39-02 | Auto | AC3 | Response mẫu | `resultSummary` từ thuộc tính layer | Giống chuỗi của tab Phân tích |
| TC-FE39-03 | Manual | AC3 | Chrome, mẫu `geotiff_4band_ndvi_known.tif` (có NoData) | Tính, mở khối Kết quả, click popup | Ba nơi cùng hai dòng |

## Ghi chú / Rủi ro

- Mẫu có pixel NIR + Red = 0: kiểm xem mẫu hiện có có ca này không; nếu không, kiểm bằng Vitest và ghi lại.

## Kết quả test

**2026-12-31.**

- `npm run test`: 48 file, **647 passed**; `vue-tsc` sạch; `npm run build` pass.
- Code: `pixelLines(pixels, validAreaM2)` ở `lib/analysis.ts`, câu chữ `areaLine`/`skippedLine` ở `lib/analysisMessages.ts`; `AnalysisResult.vue` và `ResultSummary.vue` (qua `resultSummary().pixels`) dùng nó; `resultLayer.ts` lưu thêm `pixelsNodata`, `pixelsZeroDenominator`; spec CR-10 §6.3 ghi chú. Layer không có hai thuộc tính này (không xảy ra, layer chỉ sống trong phiên) hiện không có dòng "Bỏ qua".
- **TC-FE39-03 (Chrome thật, backend 18000 storage tạm, Vite 15173, `geotiff_4band_ndvi_known.tif`, hình chữ nhật 1.070 ha):** tab Phân tích, khối Kết quả (layer "Kết quả") và popup khi bấm vào vùng đều ra "Diện tích tính: 106,8 ha (10.680 pixel)" và "Bỏ qua 3.640 pixel không có dữ liệu (NoData)".
- Mẫu hiện có **không có** pixel NIR + Red = 0, nên ca "có mẫu số bằng 0" (một lý do và hai lý do) chỉ được kiểm bằng Vitest.
