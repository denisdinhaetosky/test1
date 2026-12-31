# BE-15: Geometry của vùng trong response tính chỉ số (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 45m |
| Phụ thuộc | BE-13 |
| Spec | `analysis-result-layer-spec.md` §3 #8; §4 |

> Bản 2 của CR-10 (spec §4.4): giữ nguyên; `region.geometry` dùng làm viền vùng của layer kết quả theo dải (BE-16, FE-36).

## Mô tả

As a map user who has just computed NDVI, I want the result to come back with the exact region it was computed on, so that the map can show a result layer with the right shape (FE-34).

Bối cảnh: với nguồn vùng `vectorFeature`, frontend chỉ có `vectorId` + `fid`. Geometry của MapLibre đã bị cắt theo tile và đơn giản hoá (spec CR-09 §7.3), không dùng được. `_read_region` trong `services/analysis.py` đã có polygon đã kiểm tra cho cả hai nguồn.

## Phạm vi

**Làm:**
1. `services/analysis.py`: `region` của response thêm `geometry` — GeoJSON cùng kiểu với vùng nhận được (`Polygon` | `MultiPolygon`), WGS84, toạ độ 2 chiều, **trước** densify. Nguồn `geometry`: geometry đã kiểm tra từ request. Nguồn `vectorFeature`: geometry gốc của feature.
2. Cập nhật `docs/api-contract.md` (mục BE-13: response) và ví dụ response ở spec CR-09 §6.1 (một dòng ghi chú CR-10).
3. pytest.

**Không làm:**
- Đổi request, đổi các trường đang có của response.
- Đơn giản hoá geometry, giới hạn mới (đã có `MAX_ANALYSIS_VERTICES`).

## Yêu cầu kỹ thuật

- Toạ độ thứ ba (nếu có) bị bỏ; vòng giữ nguyên thứ tự đỉnh, vẫn đóng.
- `region.type`, `vectorId`, `fid`, `regionAreaM2`, `validAreaM2`, `coverage` không đổi.

## Acceptance Criteria

- [x] AC1: Nguồn `geometry`: `region.geometry` bằng geometry đã gửi (cùng kiểu, cùng đỉnh, 2 chiều), kể cả polygon có lỗ.
- [x] AC2: Nguồn `vectorFeature`: `region.geometry` bằng geometry gốc của feature trong `data.geojson` (Polygon, MultiPolygon, có toạ độ 3 chiều → 2 chiều), không phải geometry đã densify.
- [x] AC3: Lỗi không đổi (không có `geometry` trong body lỗi); các trường khác của response không đổi; API contract cập nhật; pytest pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE15-01 | Auto | AC1 | Polygon có lỗ, toạ độ 3 chiều | POST `analysis/index` nguồn `geometry` | `region.geometry` cùng kiểu, cùng đỉnh, 2 chiều |
| TC-BE15-02 | Auto | AC2 | `vector_fields_polygons` (Polygon có lỗ, MultiPolygon) | POST nguồn `vectorFeature` cho từng fid | `region.geometry` bằng geometry trong `data.geojson`, số đỉnh không tăng |
| TC-BE15-03 | Auto | AC3 | Test hiện có của BE-13 | `docker compose run --rm backend pytest -q` | Pass, không test cũ nào phải sửa ngoài việc chấp nhận trường mới |

## Ghi chú / Rủi ro

- Payload tăng theo số đỉnh của vùng (tối đa 100 000 đỉnh, vài MB). Chấp nhận (spec §4).

## Kết quả test

**Ngày 2026-12-31. Đạt.** `docker compose run --rm backend pytest -q`: **459 passed** (trước: 457).

| TC | Kết quả | Test |
|---|---|---|
| TC-BE15-01 | Đạt | `test_region_geometry_is_echoed_for_a_drawn_region` (Polygon có lỗ, toạ độ 3 chiều; MultiPolygon) |
| TC-BE15-02 | Đạt | `test_region_geometry_of_a_vector_feature_is_the_stored_one` (Polygon có lỗ, MultiPolygon, 3 chiều; số đỉnh không tăng) |
| TC-BE15-03 | Đạt | pytest toàn bộ; `test_response_shape` mong đợi thêm `geometry` |

Tài liệu: `docs/api-contract.md` (BE-13: response), ví dụ ở `specs/region-index-analysis-spec.md` §6.1.
