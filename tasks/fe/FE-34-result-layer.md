# FE-34: Layer kết quả tự tạo sau mỗi lần tính (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 150m |
| Phụ thuộc | BE-15 |
| Spec | `analysis-result-layer-spec.md` §3 #1–#3, #5, #7; §5; §6 |

## Mô tả

As a map user who computes NDVI in a region, I want a layer showing the result to appear on the map each time, so that I can see where the value applies and compare several results.

Bối cảnh: CR-09 chỉ hiện số liệu trong tab Phân tích. Người dùng chốt ngày 31/12/2026: một polygon đúng vùng đã tính, chỉ trong phiên, tự tạo mỗi lần tính, màu theo mean.

## Phạm vi

**Làm:**
1. `lib/api.ts`: kiểu `region.geometry` trong `AnalysisResponse` (BE-15).
2. Module thuần mới (ví dụ `lib/resultLayer.ts`):
   - bảng hiển thị theo chỉ số `ndvi → { ramp: 'rdylgn', min: −1, max: 1 }`;
   - màu theo mean (`colorAt` của `lib/analysis.ts`), dự phòng `nextVectorColor` khi chưa có ramp;
   - tên `{chỉ số} · {nhãn vùng} · {raster}`, thêm ` (n)` khi trùng;
   - FeatureCollection một feature `id = 0` với thuộc tính phẳng (spec §5.3);
   - bản tóm tắt dùng cho dòng layer và popup (FE-35).
3. `layerStack.ts`: trường `result` của `LogicalLayer` (`analysisKey`, chỉ số, bản tóm tắt). `layerStyles.ts`: `vectorDefinition` nhận dữ liệu trong bộ nhớ thay cho URL (hoặc hàm dựng riêng dùng chung phần style layer).
4. `useLayers`: `addResult(...)` thêm layer kết quả (trên cùng), hoặc cập nhật layer có cùng `analysisKey` đang trên map: `setData` cho source, giữ thứ tự, hiện/ẩn, độ mờ, style (spec §3 #5). `datasetId` = `result-{n}`.
5. `useAnalysis.compute()`: sau khi nhận kết quả thành công (và request còn hiệu lực) gọi `addResult`. Lỗi, huỷ, request bị thay → không gọi.
6. Loại layer kết quả khỏi: `featurePick.ts` (danh sách layer chọn feature), trạng thái "đã thêm" của tab Dataset, mọi nơi gọi API theo `datasetId` (rà toàn bộ chỗ dùng `datasetId`).
7. Vitest.

**Không làm:**
- Popup, dòng phụ và khối Kết quả trong dòng layer (FE-35). Dòng layer kết quả tạm hiện như vector thường.
- Lưu lên server, ghi nhớ sau khi tải lại trang.

## Yêu cầu kỹ thuật

- Không thêm `LayerKind` mới; không thêm dependency.
- Đổi basemap: source trong bộ nhớ phải nằm trong `definitions` của `useLayers` với dữ liệu **mới nhất** (sau khi cập nhật ở mục 4), để thêm lại đúng.
- `geometryTypes` = `[region.geometry.type]`; `bounds` = khung bao geometry (`polygonBbox` hoặc tương đương cho MultiPolygon).
- Màu theo ramp là `color` và `defaultColor`; cập nhật cùng đầu vào không ghi đè màu người dùng đã chọn.
- `frontend/CLAUDE.md`: thêm một dòng về layer kết quả (source trong bộ nhớ, `datasetId` giả không gọi API).

## Acceptance Criteria

- [ ] AC1: Tính thành công (vùng vẽ, feature vector) → một layer kết quả trên cùng các overlay, dưới vùng vẽ; hình đúng vùng (lỗ, MultiPolygon); lỗi/huỷ/request bị thay không tạo layer.
- [ ] AC2: Tên, màu theo mean, thuộc tính đúng spec §5.2, §5.3, §6; ramp chưa tải → màu bảng CR-08.
- [ ] AC3: Cùng `analysisKey` và layer cũ còn trên map → cập nhật layer cũ, giữ thứ tự/hiện-ẩn/độ mờ/style; layer cũ đã gỡ hoặc đầu vào khác → layer mới.
- [ ] AC4: Đổi basemap giữ layer kết quả với dữ liệu mới nhất; bật/tắt, độ mờ, thứ tự, style, phóng tới, gỡ chạy như vector thường.
- [ ] AC5: Layer kết quả không có trong danh sách chọn feature; không có request nào tới `/api/vectors/result-…`.
- [ ] AC6: Vitest, `vue-tsc`, build pass; build không có cảnh báo chunk mới.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE34-01 | Auto | AC2 | — | Vitest `resultLayer.spec.ts`: màu tại mean −1/0/0,54/1, kẹp ngoài khoảng, không ramp; tên trùng; thuộc tính | Pass |
| TC-FE34-02 | Auto | AC1, AC3, AC4 | Map giả | Vitest `useLayers.spec.ts`: `addResult` mới, cùng key, key khác, sau khi gỡ; đổi basemap thêm lại dữ liệu mới nhất | Pass |
| TC-FE34-03 | Auto | AC1 | API giả | Vitest `useAnalysis.spec.ts`: thành công tạo layer; lỗi, huỷ, request bị thay không tạo | Pass |
| TC-FE34-04 | Auto | AC5 | — | Vitest `featurePick.spec.ts`: layer kết quả bị loại | Pass |
| TC-FE34-05 | Chrome | AC1, AC4, AC5 | Mẫu `geotiff_4band_ndvi_known.tif`, `vector_fields_polygons.geojson` | Tính với vùng vẽ và fid 0, fid 4; đổi basemap; mở danh sách chọn feature; xem network | Layer đúng hình, đúng thứ tự; không request `/api/vectors/result-…` |

## Ghi chú / Rủi ro

- Quy tắc Chrome trên máy này: `launchPersistentContext` với profile cố định ngoài repo (CLAUDE.md cá nhân).

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
