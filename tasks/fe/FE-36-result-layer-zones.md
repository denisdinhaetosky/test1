# FE-36: Layer kết quả theo dải giá trị (CR-10, sửa FE-34)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 150m |
| Phụ thuộc | BE-16 (FE-34 đã xong) |
| Spec | `analysis-result-layer-spec.md` §3 #1, #5, #9; §6; §7 |

## Mô tả

As a map user who computes NDVI in a region, I want the result layer to be coloured by value band inside the region, so that I can see where the index is strong or weak.

Bối cảnh: FE-34 (bản 1) tạo một polygon một màu theo mean. Spec bản 2 thay bằng polygon theo dải từ backend (BE-16), tô theo color ramp, kèm viền vùng. Khung của FE-34 (source trong bộ nhớ, `addResult` cập nhật theo `analysisKey`, loại khỏi chọn feature, thêm lại khi đổi basemap, tên, thuộc tính phẳng) giữ nguyên.

## Phạm vi

**Làm:**
1. `lib/api.ts`: kiểu `zones` trong `AnalysisResponse` (BE-16).
2. `lib/resultLayer.ts`: bỏ `resultColor` theo mean; thêm `resultStops` (ramp đã chọn hoặc ramp RdYlGn dự phòng), `zoneFillExpression(stops, min, max)` (`interpolate` theo `mid`), FeatureCollection gồm feature dải (`kind: 'zone'`) và feature viền vùng (`kind: 'region'` + thuộc tính phẳng), `resultProperties` thêm `zonesEstimated`, `zonesDecimation`.
3. `layerStyles.ts`: `resultDefinition` thay đường `vectorDefinition(..., data)` của FE-34 (bỏ tham số `data` vừa thêm ở FE-34): style layer `-hit` (fill trong suốt trên feature vùng, nhận click), `-fill` (data-driven), `-casing`, `-outline` (viền vùng); không có `-line`, `-circle`. `fillLayerOf`/`styleLayerIds` của layer kết quả theo danh sách mới. `layerStack.ts`: `resultStyle { rampId, fillOpacity }` (mặc định ramp của chỉ số, 0,65); layer kết quả không có `vectorStyle`.
4. `vectorStyle.ts`/`layerSync.ts`: `vectorStylePaint` và `opacityPaint` không ghi đè `fill-color` data-driven của layer kết quả; phần paint của layer kết quả (ramp, độ đục) ở hàm riêng, áp lại khi đổi basemap.
5. `useLayers.addResult`: nhận `zones`, `region.geometry`, ramp; cập nhật cùng `analysisKey` đổi dữ liệu nhưng giữ `resultStyle`; bỏ tham số `color` theo mean. `useAnalysis.compute()` truyền `zones`, ramp (`useRamps`).
6. Vitest (cập nhật các test của FE-34), `frontend/CLAUDE.md`.

**Không làm:**
- Khối Kết quả, chú giải, ô Dải màu/Tô vùng trong dòng layer (FE-37); popup (FE-35). Dòng layer kết quả tạm hiện như vector thường (ô màu lấy màu giữa ramp).

## Yêu cầu kỹ thuật

- Không thêm `LayerKind` mới; không thêm dependency.
- Đổi basemap: source trong bộ nhớ và paint của ramp/độ đục được thêm lại đúng; dữ liệu mới nhất sau khi cập nhật.
- `bounds` = khung bao của `region.geometry` (đã có `geometryBbox`).
- Dải trống (không feature) → layer chỉ có viền vùng; vẫn tạo layer.
- Biểu thức màu: bỏ stop trùng vị trí, ramp một stop dùng một màu (spec §7). Ramp dự phòng là bản sao đúng 11 màu `rdylgn` của `backend/app/services/ramps.py`; kiểm trên Chrome rằng màu dự phòng trùng màu ramp của server.

## Acceptance Criteria

- [ ] AC1: Tính thành công → một layer kết quả trên cùng các overlay, dưới vùng vẽ, có polygon theo dải (đúng số feature, đúng màu ramp tại `mid`) và viền vùng; lỗi/huỷ/request bị thay không tạo layer.
- [ ] AC2: Màu dải theo ramp mặc định của chỉ số (NDVI `rdylgn`); ramp chưa tải → ramp dự phòng; độ đục vùng tô mặc định 0,65; layer không dùng màu theo mean.
- [ ] AC3: Cùng `analysisKey` và layer cũ còn trên map → cập nhật dữ liệu, giữ thứ tự/hiện-ẩn/độ mờ/ramp/độ đục; khác hoặc đã gỡ → layer mới.
- [ ] AC4: Đổi basemap giữ layer với dữ liệu và ramp đang chọn; bật/tắt, độ mờ, thứ tự, phóng tới, gỡ chạy như vector thường.
- [ ] AC5: Vẫn loại khỏi danh sách chọn feature; không request nào tới `/api/vectors/result-…`.
- [ ] AC6: Vitest, `vue-tsc`, build pass; build không có cảnh báo chunk mới.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE36-01 | Auto | AC2 | — | Vitest `resultLayer.spec.ts`: biểu thức màu tại các `mid`, stop trùng vị trí, ramp một stop, ramp dự phòng, feature vùng (`id` 1000), thuộc tính | Pass |
| TC-FE36-02 | Auto | AC1, AC3, AC4 | Map giả | Vitest `useLayers.spec.ts`: `addResult` mới, cùng key (giữ ramp/độ đục), key khác, sau khi gỡ; đổi basemap thêm lại | Pass |
| TC-FE36-03 | Auto | AC1 | API giả | Vitest `useAnalysis.spec.ts`: thành công truyền `zones`; lỗi, huỷ, bị thay không tạo | Pass |
| TC-FE36-04 | Chrome | AC1, AC4, AC5 | `geotiff_4band_ndvi_gradient.tif` (BE-16), `vector_fields_polygons.geojson` | Tính vùng vẽ và fid 0; đổi basemap; mở danh sách chọn feature; xem network | Nhiều dải màu đúng, viền vùng, không request `/api/vectors/result-…` |

## Ghi chú / Rủi ro

- Quy tắc Chrome trên máy này: `launchPersistentContext` với profile cố định ngoài repo (CLAUDE.md cá nhân).
- Cập nhật mục "Layer kết quả phân tích (CR-10)" trong `frontend/CLAUDE.md`.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
