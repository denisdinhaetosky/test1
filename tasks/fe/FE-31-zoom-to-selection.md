# FE-31: Nút phóng tới raster và feature đang chọn trong tab Phân tích (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 45m |
| Phụ thuộc | FE-28, FE-30, BE-14 |
| Spec | `region-index-analysis-spec.md` §3 #16; §7.4 |

## Mô tả

As a map user working in the Analysis tab, I want to move the map to the raster and to the feature I have chosen, so that I can see what I am about to analyse without going to the Layer tab.

Bối cảnh: người dùng hỏi ngày 30/12/2026 sau INT-05 "nút view vào layer chọn đâu rồi". Zoom tới layer nằm trong menu ⋯ của dòng layer (CR-06). Vùng vẽ đã có nút phóng tới (FE-28); raster và feature đang chọn chưa có. Người dùng đồng ý làm hai nút này, không đưa nút zoom ra ngoài dòng layer ở tab Layer.

## Phạm vi

**Làm:**
1. `AnalysisPanel`: nút icon cạnh ô Raster, nhãn "Phóng tới raster {tên}", gọi `layersApi.zoomTo` (giống "Zoom tới layer" của tab Layer).
2. `VectorFeaturePicker`: nút icon cạnh dòng "Đã chọn: …", nhãn "Phóng tới {tên feature}" (không có tên thì "Feature {fid}"); nằm ngoài vùng `role="status"`; ẩn khi chưa chọn feature và khi đang ở chế độ "Chọn trên bản đồ".
3. `usePickFeature.zoomToSelected()`: `fitBounds` theo `bbox` của feature (BE-14). Hằng số `REGION_FIT` (`drawStyle.ts`) dùng chung với `useDraw.zoomTo`.
4. Câu chữ ở `analysisMessages.ts`, `featurePickMessages.ts` (`featureDisplayName`, `zoomToFeatureLabel`). Vitest.

**Không làm:**
- Đưa nút zoom ra ngoài dòng layer ở tab Layer (đổi thiết kế CR-06 đã duyệt).
- Tự phóng khi đổi vùng hoặc raster.
- Tính khoảng che của panel khi phóng (hành vi hiện có của mọi nút zoom, xem Ghi chú).

## Acceptance Criteria

- [x] AC1: Nút phóng tới raster đang chọn đưa cả raster vào khung nhìn; dùng được bằng bàn phím, focus giữ trên nút.
- [x] AC2: Nút phóng tới feature đang chọn đưa khung bao feature vào khung nhìn; tên nút theo nhãn feature hoặc fid.
- [x] AC3: Nút feature không có khi chưa chọn feature hoặc đang chọn trên bản đồ, và không nằm trong vùng `role="status"`.
- [x] AC4: 2 theme × 1024/1366/1920: không tràn ngang, axe không lỗi `serious`/`critical`, không lỗi console; Vitest, `vue-tsc`, build pass.

## Test cases

| ID | Loại | AC | Bước | Kết quả mong đợi |
|---|---|---|---|---|
| TC-FE31-01 | Auto | AC2, AC3 | Vitest `usePickFeature.spec.ts`, `featurePickMessages.spec.ts`, `analysisMessages.spec.ts` (FE-31) | Pass |
| TC-FE31-02 | Chrome | AC1 | Kéo map ra xa, bấm (và Enter) nút phóng tới raster | Khung nhìn chứa bounds của raster |
| TC-FE31-03 | Chrome | AC2, AC3 | Chọn fid 2 ("Khối D") rồi fid 5 (không tên); bật "Chọn trên bản đồ" rồi Esc | Nút đúng tên, phóng đúng; ẩn khi đang chọn trên bản đồ |
| TC-FE31-04 | Chrome | AC4 | 2 theme × 3 viewport | Không tràn, axe sạch, không lỗi console |

## Ghi chú

- Mọi nút zoom (layer, vùng vẽ, raster, feature) căn theo toàn khung bản đồ, nên một phần vùng có thể nằm dưới panel bên trái khi panel mở. Có từ trước FE-31; chưa sửa.

## Kết quả test

**Ngày 2026-12-30. Đạt.** `npm run test`: **531 passed** (INT-05: 528). `vue-tsc` và `npm run build` pass (chunk Map Viewer 1.270,52 kB). Chrome thật (playwright-core, `launchPersistentContext` với profile cố định, cổng 18000/15173): **72/72** kiểm tra đạt (TC-FE31-02..04, 12 kiểm tra cho mỗi tổ hợp theme × viewport).
