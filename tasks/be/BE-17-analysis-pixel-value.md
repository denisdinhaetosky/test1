# BE-17: Endpoint giá trị pixel của chỉ số (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 90m |
| Phụ thuộc | BE-13 (dùng chung hàm chia dải với BE-16) |
| Spec | `analysis-result-layer-spec.md` §3 #4, #8; §5 |

## Mô tả

As a map user, I want to click a point on a result layer and read the index value of that pixel, so that I can check a specific spot instead of only the region average (FE-35).

Bối cảnh: tile của raster là ảnh đã stretch, không phải số đo; chỉ backend đọc được giá trị từ file gốc với band và scale/offset đã dùng.

## Phạm vi

**Làm:**
1. `POST /api/rasters/{id}/analysis/index/pixel` (spec §5): request `index`, `bands`, `scaling` (tuỳ chọn, hiểu như BE-13), `point {lon, lat}`; response `status`, `value`, `zone`, `pixel`, `outOfRange`.
2. Kiểm tra tham số dùng lại hàm của BE-13 (`_parse_bands`, `_parse_scaling`); thêm kiểm tra `point` (số hữu hạn, trong khoảng lon/lat).
3. Đọc **một pixel** của file gốc (cửa sổ 1×1 của hai band và mask), chuyển điểm từ WGS84 sang CRS raster; tính chỉ số bằng cùng hàm `COMPUTE`/`to_physical` của BE-13; chỉ số dải bằng cùng hàm chia dải của BE-16.
4. Router, `docs/api-contract.md`, pytest.

**Không làm:**
- Kiểm tra điểm nằm trong vùng đã tính. Cache. Đọc thu nhỏ.

## Yêu cầu kỹ thuật

- Điểm ngoài raster → 200 `status: outsideRaster` (không phải lỗi); `value`, `zone` là `null`, `pixel` không có.
- Pixel bị mask ở một trong hai band hoặc giá trị không hữu hạn → `nodata`; mẫu số 0 → `zeroDenominator`.
- Giá trị tại pixel phải **bằng** giá trị của pixel đó trong `analysis/index` (cùng công thức, `float32` như đường tính vùng).
- Raster không georeference → 422 `RASTER_NOT_GEOREFERENCED`; body quá 10 MB → 413; mã lỗi khác như BE-13. Thông báo lỗi không lộ đường dẫn.
- Không ghi storage; chạy được nhiều request đồng thời.

## Acceptance Criteria

- [ ] AC1: Điểm giữa từng khối của `geotiff_4band_ndvi_known.tif` trả đúng giá trị biết trước (A 0,5; B 0; C −0,2; D 0,8) và `zone` đúng (15, 10, 8, 18, có `min`, `max`, `mid`), cùng dải với polygon của BE-16; `pixel` đúng cột/hàng.
- [ ] AC2: Giá trị bằng giá trị của pixel đó khi tính vùng một pixel; scale/offset từ `scaling` được áp đúng một lần (mẫu `geotiff_4band_scaled.tif`).
- [ ] AC3: `nodata` (khối E, F), `zeroDenominator`, `outsideRaster` trả đúng `status`.
- [ ] AC4: Lỗi tham số (index lạ, band sai, `point` thiếu/ngoài khoảng/NaN), 404, raster không georeference đúng mã; pytest pass; API contract cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE17-01 | Auto | AC1 | `geotiff_4band_ndvi_known` | POST điểm giữa từng khối | Giá trị, `zone`, `pixel` đúng |
| TC-BE17-02 | Auto | AC2 | `geotiff_4band_scaled` | POST có/không `scaling` | Giá trị đúng một lần áp scale; bằng kết quả vùng 1 pixel |
| TC-BE17-03 | Auto | AC3 | Khối E, F; raster có mẫu số 0; điểm ngoài | POST | `nodata`, `zeroDenominator`, `outsideRaster` |
| TC-BE17-04 | Auto | AC4 | — | Tham số sai, id lạ, không georeference | Mã lỗi đúng, không lộ đường dẫn |
| TC-BE17-05 | Auto | AC4 | Test hiện có | `docker compose run --rm backend pytest -q` | Pass |

## Ghi chú / Rủi ro

- Điểm đúng trên biên pixel: lấy pixel theo `floor` của toạ độ pixel (ghi trong test).

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
