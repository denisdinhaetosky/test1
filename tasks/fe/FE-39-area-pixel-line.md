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

- [ ] AC1: Không có pixel bị loại → chỉ dòng "Diện tích tính: … (… pixel)".
- [ ] AC2: Có pixel bị loại → dòng "Bỏ qua …" đúng số theo lý do, bỏ phần có số 0.
- [ ] AC3: Cùng nội dung ở tab Phân tích, khối Kết quả, popup.
- [ ] AC4: Vitest, build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE39-01 | Auto | AC1, AC2 | — | Hàm với (0, 0), (20, 0), (0, 4), (20, 4) pixel bỏ qua | Chuỗi đúng spec §5.1 |
| TC-FE39-02 | Auto | AC3 | Response mẫu | `resultSummary` từ thuộc tính layer | Giống chuỗi của tab Phân tích |
| TC-FE39-03 | Manual | AC3 | Chrome, mẫu `geotiff_4band_ndvi_known.tif` (có NoData) | Tính, mở khối Kết quả, click popup | Ba nơi cùng hai dòng |

## Ghi chú / Rủi ro

- Mẫu có pixel NIR + Red = 0: kiểm xem mẫu hiện có có ca này không; nếu không, kiểm bằng Vitest và ghi lại.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
