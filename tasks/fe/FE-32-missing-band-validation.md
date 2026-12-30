# FE-32: Đánh dấu band Red/NIR còn thiếu trong tab Phân tích (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 45m |
| Phụ thuộc | FE-28 |
| Spec | `region-index-analysis-spec.md` §3 #17; §7.4 |

## Mô tả

As a map user whose raster gives no band suggestion, I want the empty Red/NIR fields to stand out, so that I know why "Tính NDVI" is greyed out and what to fill in.

Bối cảnh: người dùng yêu cầu ngày 30/12/2026 sau FE-31. Trước FE-32, ô band trống trông như ô bình thường; lý do chặn chỉ nằm dưới nút Tính.

## Phạm vi

**Làm:**
1. `UiSelect`: thêm prop `invalid` (`aria-invalid`, viền `border-danger`) và `describedby` (`aria-describedby`).
2. `AnalysisPanel`: khi đã có raster mà band Red/NIR chưa chọn, ô đó được đánh dấu và có dòng chữ màu danger kèm icon ngay dưới hai ô: "Chưa chọn band Red và NIR." / "Chưa chọn band Red." / "Chưa chọn band NIR." Hai band trùng nhau: cả hai ô được đánh dấu, dùng câu báo trùng đang có (`role="alert"`). Ô được đánh dấu trỏ `aria-describedby` tới câu tương ứng.
3. Dòng thiếu band không phải `role="alert"` (hiện ngay khi chọn raster, không đọc to); trình đọc màn hình đọc qua `aria-describedby` khi focus vào ô.
4. Câu gợi ý khi file không có thông tin đổi thành "Chưa có gợi ý cho raster này: file không đủ thông tin để nhận ra band Red và NIR." để không lặp ý với dòng thiếu band.
5. Câu chữ ở `analysisMessages.ts` (`missingBandsText`, `SAME_BAND_TEXT`). Vitest.

**Không làm:**
- Đánh dấu các mục khác còn thiếu (vùng, scale/offset đã có cách báo riêng).
- Bấm nút Tính đang bị chặn để nhảy tới ô thiếu.

## Acceptance Criteria

- [x] AC1: Raster không có gợi ý: hai ô band có viền danger và `aria-invalid`, dòng "Chưa chọn band Red và NIR." hiện ngay dưới; nút Tính bị chặn.
- [x] AC2: Chọn một band: chỉ ô còn trống được đánh dấu, câu nêu đúng band còn thiếu; chọn đủ thì hết đánh dấu.
- [x] AC3: Hai band trùng: cả hai ô được đánh dấu, câu báo trùng hiện; raster có gợi ý: không có gì bị đánh dấu.
- [x] AC4: Viền đánh dấu đạt tương phản ≥ 3:1 ở cả 2 theme; axe không lỗi `serious`/`critical`; không tràn ngang ở 3 viewport; Vitest, `vue-tsc`, build pass.

## Test cases

| ID | Loại | AC | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| TC-FE32-01 | Auto | AC1, AC2 | Vitest `analysisMessages.spec.ts` (`missingBandsText`), `analysis.spec.ts` (câu gợi ý) | Pass |
| TC-FE32-02 | Chrome | AC1–AC3 | `geotiff_4band_ndvi_known.tif` rồi `geotiff_4band_no_names.tif`; chọn Red bằng phím; NIR = Red; NIR = 4 | Đánh dấu và câu đúng từng bước |
| TC-FE32-03 | Chrome | AC4 | 2 theme × 1024/1366/1920, đo tương phản viền | ≥ 3:1, axe sạch, không tràn |

## Kết quả test

**Ngày 2026-12-30. Đạt.** `npm run test`: **532 passed**. `vue-tsc` và `npm run build` pass. Chrome thật (playwright-core, `launchPersistentContext` với profile cố định, cổng 18000/15173): **54/54** kiểm tra đạt. Tương phản viền đánh dấu với nền panel: **9,41:1** (tối), **6,47:1** (sáng).
