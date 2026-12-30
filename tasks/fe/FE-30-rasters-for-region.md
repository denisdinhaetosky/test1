# FE-30: Danh sách raster theo vùng và tự chọn raster phủ vùng (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 90m |
| Phụ thuộc | FE-28, BE-14 |
| Spec | `region-index-analysis-spec.md` §3 #15; §7.4 |

## Mô tả

As a map user who draws a region in another place, I want the Analysis tab to offer only the rasters that cover that region and to switch to one of them, so that I do not press "Tính NDVI" on a raster that is somewhere else.

Bối cảnh: người dùng yêu cầu ngày 30/12/2026 sau FE-28. Trước FE-30, raster đã chọn giữ nguyên khi đổi vùng, và bấm Tính thì backend trả lỗi vùng nằm ngoài raster.

## Phạm vi

**Làm:**
1. `lib/analysis.ts`: `polygonBbox`, `bboxCoverage` (phần khung bao vùng nằm trong khung bao raster, phẳng theo độ), `rasterCandidates` (lọc phủ > 0, xếp theo phủ giảm dần rồi theo thứ tự trên map, đếm raster bị ẩn), `chooseRaster` (giữ raster đang chọn nếu còn phủ, nếu không thì raster phủ nhiều nhất), `candidateLabel` (thêm "(phủ ≈ x %)" khi phủ < 0,95).
2. `useAnalysis`: khung bao vùng = khung bao vùng vẽ, hoặc `bbox` của feature (BE-14). Danh sách raster chỉ gồm raster phủ vùng; đổi vùng mà raster đang chọn không phủ thì tự chuyển, kèm dòng thông báo. Thông báo chỉ xoá khi đổi vùng, không xoá khi layer đổi vì lý do khác.
3. `AnalysisPanel`: nhãn có phần trăm phủ, dòng "n raster khác trên map không phủ vùng này.", trạng thái trống "Không có raster nào phủ vùng này", lý do chặn nút Tính `noCoveringRaster`, thông báo chuyển raster trong vùng `role="status"` luôn có trong DOM.
4. Câu chữ ở `analysisMessages.ts`. Vitest.

**Không làm:**
- Kiểm tra raster có dữ liệu thật trong vùng (chỉ so khung bao; backend vẫn báo lỗi nếu không có pixel hợp lệ).
- Tự tính lại sau khi chuyển raster.

## Acceptance Criteria

- [x] AC1: Chưa có vùng: liệt kê mọi raster phù hợp như FE-28.
- [x] AC2: Có vùng: chỉ liệt kê raster phủ vùng, phủ nhiều nhất trước; raster phủ một phần có "(phủ ≈ x %)"; có dòng đếm raster bị ẩn.
- [x] AC3: Đổi vùng: raster đang chọn còn phủ thì giữ; không phủ thì tự chuyển sang raster phủ nhiều nhất, có thông báo, band điền lại theo gợi ý, kết quả cũ thành "Đã cũ".
- [x] AC4: Không raster nào phủ vùng: trạng thái trống và nút Tính bị chặn kèm lý do.
- [x] AC5: Nguồn "Feature của vector" dùng `bbox` của feature.
- [x] AC6: 2 theme × 3 viewport không tràn, axe không lỗi `serious`/`critical`, console không lỗi; Vitest, `vue-tsc`, build pass.

## Test cases

| ID | Loại | AC | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| TC-FE30-01 | Auto | AC1–AC5 | Vitest `lib/analysis.spec.ts`, `useAnalysis.spec.ts`, `analysisMessages.spec.ts` (FE-30) | Pass |
| TC-FE30-02 | Chrome | AC1–AC3 | Raster A (`geotiff_4band_ndvi_known.tif`) và B (`geotiff_rgb_3857_1024.tif`) ở hai nơi không giao nhau; vẽ vùng trong A, rồi trong B, rồi chọn lại vùng 1 | Danh sách và tự chuyển đúng, có thông báo |
| TC-FE30-03 | Chrome | AC2, AC4 | Vùng cắt mép A; vùng xa mọi raster | "(phủ ≈ 53 %)"; trạng thái trống, nút bị chặn |
| TC-FE30-04 | Chrome | AC5 | Nguồn feature, chọn fid 2 trong A, Tính | Chỉ A, tính được |
| TC-FE30-05 | Chrome | AC6 | 2 theme × 1024/1366/1920 | Không tràn, axe sạch, không lỗi console |

## Kết quả test

**Ngày 2026-12-30. Đạt.** `npm run test`: **527 passed** (FE-28: 511). `vue-tsc` và `npm run build` pass (chunk Map Viewer 1.269,78 kB, giới hạn cảnh báo 1.300 kB). Chrome thật (playwright-core, `launchPersistentContext` với profile cố định, cổng 18000/15173): **31/31** kiểm tra đạt (TC-FE30-02..05).

**Lỗi tìm thấy và sửa trong FE-30:**
- `useLayers.addRaster` lưu metadata **sau** khi layer vào `layers`, nên watcher `flush: 'sync'` thấy layer mới mà chưa có metadata: raster vừa thêm vắng mặt khỏi danh sách đến lần đổi layer sau. Sửa: lưu metadata trước, xoá nếu không thêm được. Test mới trong `useLayers.spec.ts` (fail khi bỏ bản sửa).
- `DrawnRegionList`: `role="radiogroup"` đặt trên `<ul>` làm `<li>` mất vai trò danh sách (axe `listitem`, serious, có từ FE-28). Chuyển `role` sang `<div>` bao ngoài.

**Giới hạn:** chỉ so khung bao. Raster nghiêng hoặc vùng chữ L có thể giao khung bao mà không giao dữ liệu; khi đó backend vẫn trả lỗi rõ ràng như FE-28.
