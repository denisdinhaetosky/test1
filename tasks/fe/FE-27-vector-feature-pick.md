# FE-27: Chọn polygon từ vector layer (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | BE-11, FE-25 |
| Spec | `region-index-analysis-spec.md` §5; §7.3 |

## Mô tả

As an analyst with field boundaries already uploaded, I want to pick one polygon by clicking it or from a list, so that I can analyse an existing field without redrawing it.

## Phạm vi

**Làm:**
1. `api.ts`: `getVectorFeatures(id, signal)`; kiểu `VectorFeatureItem`.
2. Chế độ `pickFeature` (FE-25): click map → `queryRenderedFeatures` trên style-layer fill của vector layer đã chọn → `feature.id` = `fid`; con trỏ đổi khi hover polygon.
3. Lớp tô feature đang chọn (filter `['==', ['id'], fid]`), trên cùng cùng lớp vẽ, giữ khi đổi basemap.
4. Danh sách chọn bằng bàn phím: `UiSelect` khi ≤ 1000 mục; nhiều hơn → ô nhập `fid` kiểm tra có trong danh sách.
5. Layer bị gỡ/ẩn → bỏ chọn, kết quả đã cũ.
6. Câu chữ + Vitest cho logic chọn (module thuần).

**Không làm:**
- Popup thuộc tính feature.

## Acceptance Criteria

- [x] AC1: Click polygon → đúng `fid` (so với `GET /features`), kể cả MultiPolygon, polygon có lỗ, dataset có `id` gốc trùng/chuỗi.
- [x] AC2: Chọn qua danh sách và qua ô `fid` cho cùng kết quả.
- [x] AC3: Feature đang chọn tô nổi, giữ khi đổi basemap, nằm trên overlay.
- [x] AC4: Chỉ layer đang hiện có polygon được liệt kê; trạng thái trống có câu hướng dẫn.
- [x] AC5: Vitest và build pass; bàn phím dùng được.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE27-01 | Manual | AC1 | `vector_fields_polygons.geojson` | Click từng polygon | `fid` đúng |
| TC-FE27-02 | Manual | AC2 | Như trên | Chọn trong danh sách | Cùng feature được tô |
| TC-FE27-03 | Manual | AC3 | Feature đang chọn | Đổi basemap | Còn tô, trên cùng |
| TC-FE27-04 | Manual | AC4 | Chỉ có vector điểm | Mở chọn feature | Trạng thái trống |
| TC-FE27-05 | Auto | AC5 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- `queryRenderedFeatures` chỉ dùng để lấy `fid`; geometry luôn lấy ở server.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
