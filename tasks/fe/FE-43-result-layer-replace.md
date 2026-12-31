# FE-43: Tính lại cùng raster và vùng thì thay layer kết quả (CR-13)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 180m |
| Phụ thuộc | FE-34, FE-36, FE-35 (CR-10) |
| Spec | `analysis-result-layer-spec.md` §3 #5, §7.6, §10 #4 (sửa theo CR-13) |

## Mô tả

As an analyst, I want a new computation for the same region and raster to replace the result layer I already have, so that moving or editing a region and computing again does not leave an old result on the map.

Nguyên nhân (đã xác nhận bằng code và test): khoá nhận diện layer (`analysisKey`) chứa toạ độ vùng, nên kéo vùng rồi tính lại cho khoá mới và `addResult` thêm layer mới, layer cũ ở nguyên chỗ cũ.

## Phạm vi

**Làm:**
1. `lib/analysis.ts`: `resultLayerKey(inputs)` = raster + vùng (id vùng vẽ, hoặc vector + fid); `null` khi thiếu raster hoặc vùng. `analysisKey` (nhãn "Đã cũ") giữ nguyên.
2. `ResultInfo.analysisKey` và `ResultLayerInput.analysisKey` đổi tên thành `layerKey`; `useAnalysis.compute` lấy khoá trước khi gọi API và truyền xuống.
3. `useLayers.addResult`: cùng `layerKey` thì thay `result`, dữ liệu nguồn, `bounds`, `geometryTypes`; giữ thứ tự, hiện/ẩn, độ mờ, `resultStyle`, tên.
4. `usePickResult`: mục popup giữ `result` lúc liệt kê; layer có `result` mới thì mục bị bỏ (popup hết mục thì đóng), để không hiện giá trị cũ.
5. Vitest; sửa spec CR-10, `frontend/CLAUDE.md`, README.

**Không làm:**
- Tự xoá layer khi chỉ sửa vùng mà chưa tính lại (layer vẫn là ảnh chụp lúc tính, spec CR-10 §7.6).
- Đổi tên layer, tự tính lại, giữ nhiều kết quả cho cùng một vùng và raster.

## Acceptance Criteria

- [x] AC1: Kéo hoặc sửa vùng rồi Tính lại → vẫn một layer kết quả, nằm ở vị trí mới, số liệu mới. — Chrome: Mean −0,14 → 0,28, tab Layer vẫn 2 (raster + 1 kết quả), không còn layer ở chỗ cũ.
- [x] AC2: Đổi band hoặc scale/offset rồi Tính lại cùng vùng, cùng raster → thay layer. — Vitest (`resultLayerKey` không đổi theo band, scale).
- [x] AC3: Vùng khác, feature khác hoặc raster khác → layer mới. — Vitest (`resultLayerKey`, `useAnalysis`); Chrome: vùng thứ hai làm tab Layer thành 3.
- [x] AC4: Thay giữ thứ tự, hiện/ẩn, độ mờ, ramp, độ đục, tên; cập nhật `bounds`, `geometryTypes` và source. — Vitest `useLayers` (vùng dời, đổi Polygon ↔ MultiPolygon).
- [x] AC5: Popup đang mở của layer bị thay thì bỏ mục cũ. — Chrome: popup mở khi click kết quả, đóng sau Tính lại.
- [x] AC6: `npm run test`, `vue-tsc`, `npm run build` pass; không có lỗi JavaScript trên Chrome. — Vitest 675 passed, build không cảnh báo, `pageerror` rỗng.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE43-01 | Auto | AC2, AC3 | Inputs giả | `resultLayerKey` | Không đổi theo hình vùng, band, scale; đổi theo raster, id vùng, vector, fid; `null` khi thiếu |
| TC-FE43-02 | Auto | AC3 | `useAnalysis` với `addResult` giả | Tính; đổi band; dời vùng; chọn vùng khác; đổi raster | 5 lần gọi, 3 khoá khác nhau |
| TC-FE43-03 | Auto | AC4 | `useLayers` | Thêm kết quả, đổi độ mờ, thêm lại với vùng dời | `updated`, một layer, bounds mới, độ mờ giữ |
| TC-FE43-04 | Manual | AC1, AC3, AC5 | Chrome, Vite 15173, backend riêng 18000, `geotiff_4band_ndvi_known.tif` | Vẽ chữ nhật, Tính; kéo vùng; Tính lại; click kết quả, Tính lại; vẽ vùng 2, Tính | 1 layer (vị trí mới), popup đóng, rồi 2 layer kết quả |

## Ghi chú

- Quyết định của người dùng 31/12/2026: phương án B (thay khi cùng raster và cùng vùng; vùng hoặc raster khác thì layer mới để so sánh).
- Kiểm tra Chrome chạy trên Vite dev (cổng 15173) với backend Docker riêng (cổng 18000, storage tạm đã xoá), profile cố định; chưa chạy trên bản demo build, pytest không chạy vì backend không đổi.
- Hệ quả đã báo: không còn cách giữ hai kết quả cùng vùng và cùng raster (ví dụ so hai cặp band).
