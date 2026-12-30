# BE-13: Endpoint tính chỉ số trong vùng (NDVI) (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 210m |
| Phụ thuộc | BE-11, BE-12 |
| Spec | `region-index-analysis-spec.md` §4; §6.1 |

## Mô tả

As an analyst, I want NDVI statistics for a region computed from the raster's original values, so that the numbers are correct regardless of how the raster is displayed.

## Phạm vi

**Làm:**
1. `services/indices.py`: danh sách chỉ số (id, vai trò band, công thức, khoảng); chỉ `ndvi`.
2. `services/analysis.py`:
   - parse và kiểm tra body (spec §6.1) ở biên tin cậy: `index`, `bands`, `scaling`, `region`;
   - kiểm tra geometry (dùng lại kiểm tra position/ring của `vector.py` khi phù hợp): Polygon/MultiPolygon, ring đóng ≥ 4 đỉnh, lon/lat hợp lệ, ≤ `MAX_ANALYSIS_VERTICES`, không vắt qua kinh tuyến 180;
   - `region.type = vectorFeature` → `load_feature` (BE-11); không phải polygon → `FEATURE_NOT_POLYGON`;
   - densify → `transform_geom` sang CRS raster → window giao raster; rỗng → `REGION_OUTSIDE_RASTER`;
   - đọc window 2 band (thu nhỏ khi vượt `MAX_ANALYSIS_PIXELS`, `nearest`), mask NoData trên giá trị thô, `geometry_mask` (`all_touched=False`);
   - **một hàm** `to_physical(raw, scale, offset)` áp scale/offset theo spec §4.2 (ghi đè thay giá trị file);
   - NDVI, thống kê, histogram 100 bin [−1, 1], `outOfRange`, lớp ngưỡng, diện tích/độ phủ (spec §4.4, `pyproj.Geod`);
   - không có pixel hợp lệ → `NO_VALID_PIXELS`.
3. `config.py`: `MAX_ANALYSIS_PIXELS` (25 000 000), `MAX_ANALYSIS_VERTICES` (100 000), qua env.
4. Router: `POST /api/rasters/{id}/analysis/index` (handler `def`). Body tối đa 10 MB (geometry lớn), vượt → 413 theo định dạng lỗi hiện có.
5. Xác nhận `pyproj` có trong image (qua `morecantile`); thiếu thì thêm vào `requirements.txt`.
6. API contract (endpoint, body, response, mã lỗi, env); pytest; đo thời gian.

**Không làm:**
- Cache kết quả, lớp màu NDVI, nhiều feature một lần.

## Yêu cầu kỹ thuật

- Mỗi request mở reader riêng. Số trong JSON là float thường (không NaN/Inf).
- Thông báo lỗi không lộ đường dẫn file hay stack trace.

## Acceptance Criteria

- [x] AC1: NDVI đúng (≤ 1e-6) trên `geotiff_4band_ndvi_known.tif` cho từng khối và cho vùng cắt nhiều khối (mean theo trọng số pixel).
- [x] AC2: NoData, NaN, `NIR + Red = 0` bị loại và đếm đúng vào `pixels`.
- [x] AC3: Scale/offset: từ file đúng; ghi đè thay (không cộng); dữ liệu float với scale 1/offset 0 không đổi; test khẳng định không áp hai lần.
- [x] AC4: Polygon có lỗ, MultiPolygon, vùng một phần ngoài raster (`coverage` < 1), raster EPSG:32648 với vùng WGS84; vùng là feature theo `fid` (kể cả dataset cũ).
- [x] AC5: Vùng lớn vượt ngưỡng → `estimated: true`, `decimation` > 1, kết quả gần đúng giá trị đầy đủ.
- [x] AC6: Mọi mã lỗi ở spec §6.1 có test.
- [x] AC7: `regionAreaM2` của hình vuông đã biết khớp geodesic (sai số < 0,5 %).
- [x] AC8: API contract cập nhật; pytest pass; thời gian đo được ghi lại.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE13-01 | Auto | AC1 | Mẫu NDVI biết trước | Vùng trong khối NDVI 0,5 | mean = 0,5, std = 0 |
| TC-BE13-02 | Auto | AC1 | Như trên | Vùng phủ 2 khối | mean theo số pixel |
| TC-BE13-03 | Auto | AC2 | Khối NoData, khối Red=NIR=0 | Vùng phủ cả hai | `nodata`, `zeroDenominator` đúng |
| TC-BE13-04 | Auto | AC3 | Mẫu có scale/offset | Không ghi đè; ghi đè scale 1 offset 0 | Kết quả khác nhau đúng công thức; `source` đúng |
| TC-BE13-05 | Auto | AC4 | Polygon có lỗ trên khối | Tính | Pixel trong lỗ không được đếm |
| TC-BE13-06 | Auto | AC4 | Vùng nửa ngoài raster | Tính | `coverage` ≈ 0,5 |
| TC-BE13-07 | Auto | AC4 | Vector dạng cũ | `region.vectorFeature` theo `fid` | Đúng geometry |
| TC-BE13-08 | Auto | AC5 | Ngưỡng pixel nhỏ qua env | Tính | `estimated`, sai số nhỏ |
| TC-BE13-09 | Auto | AC6 | — | Từng body sai | Đúng mã lỗi, HTTP |
| TC-BE13-10 | Auto | AC7 | Hình vuông 0,01° tại vĩ độ 48 | Tính | Diện tích khớp `pyproj.Geod` |
| TC-BE13-11 | Manual | AC8 | `sentinel2_small.tif`, mẫu lớn nhất | Đo thời gian vùng nhỏ/lớn | Ghi số liệu |

## Ghi chú / Rủi ro

- Không kiểm tra polygon tự cắt (spec §6.1); ghi vào README ở INT-05.

## Kết quả test

**Ngày 2026-12-30. Đạt.** `docker compose run --rm backend pytest -q`: **456 passed** (trước BE-13: 365). Mới: `backend/tests/test_analysis.py` (91 test). Raster mẫu `geotiff_4band_ndvi_known.tif` được dựng trong test (fixture `geotiff_4band_ndvi_known_tif` trong `test_analysis.py`: 80 × 40 px, 10 m, EPSG:32648, uint16, NoData 0, band Blue/Green/Red/NIR; 8 khối 20 × 20 px: NDVI 0,5 / 0 / −0,2 / 0,8, khối NoData cả hai band, khối NoData ở band Red, 0,5, 0,8). Chưa có file mẫu lưu trên đĩa cho SH-05; SH-05 có thể xuất file này bằng cùng hàm.

| TC | Kết quả | Test |
|---|---|---|
| TC-BE13-01 | Đạt | `test_ndvi_of_each_block` (6 khối, sai số 1e-6, std = 0), `test_response_shape`, `test_percentiles_and_classes` |
| TC-BE13-02 | Đạt | `test_region_over_several_blocks_is_weighted_by_pixels` (cả hàng; một khối và nửa khối) |
| TC-BE13-03 | Đạt | `test_nodata_pixels_are_counted_and_left_out`, `test_zero_denominator_is_counted_separately`, `test_nan_and_nodata_in_float_data`, `test_out_of_range_values_are_counted` |
| TC-BE13-04 | Đạt | `test_scale_and_offset_from_the_file_and_overrides` (từ file; ghi đè thay chứ không cộng; ghi đè một band; nguồn `file`/`override`), dữ liệu float scale 1/offset 0 giữ nguyên, `test_file_scale_of_zero_asks_for_an_override` |
| TC-BE13-05 | Đạt | `test_holes_are_left_out` (300/400 pixel), `test_multipolygon` |
| TC-BE13-06 | Đạt | `test_region_partly_outside_the_raster` (`coverage` 0,5), raster EPSG:32648 với vùng WGS84 là mọi test trên |
| TC-BE13-07 | Đạt | `test_region_from_a_vector_feature` (dataset dạng cũ, chọn theo `fid`, không theo `id` gốc hay thứ tự) |
| TC-BE13-08 | Đạt | `test_large_regions_are_read_reduced` (`MAX_ANALYSIS_PIXELS=400`: `estimated`, `decimation` 3, mean lệch ≤ 0,05) |
| TC-BE13-09 | Đạt | `test_invalid_params` (32 body sai), `test_body_must_be_a_json_object`, `test_invalid_region` (18 geometry sai), `test_too_many_vertices`, `test_not_found_errors`, `test_feature_without_geometry_is_not_a_polygon`, `test_raster_without_georeference`, `test_rotated_raster_is_not_supported`, `test_region_outside_the_raster`, `test_region_smaller_than_a_pixel_centre`, `test_body_over_the_limit` (413), `test_errors_do_not_leak_paths` |
| TC-BE13-10 | Đạt | `test_area_of_a_square_at_latitude_48` (khớp `pyproj.Geod` 1e-9; lệch hình cầu < 0,5 %), `test_raster_in_geographic_crs` (diện tích pixel theo từng hàng) |
| TC-BE13-11 | Đã đo | Xem dưới |
| (khác) | Đạt | 8 request đồng thời cho cùng kết quả; phân tích không ghi file nào vào storage (so mtime); số trong JSON đều hữu hạn (`allow_nan=False`) |

Kiểm chứng test bắt được lỗi: `all_touched=True` → 8 test fail; override cộng dồn vào giá trị file → 1 test fail; bỏ nhánh đếm pixel không hữu hạn → 1 test fail. Đột biến "bỏ kiểm tra NaN đầu tiên" sống sót vì thừa, nên đã gộp về một chỗ.

**Thời gian (TC-BE13-11)**, gọi trực tiếp `analyse_index` trên raster thật trong `storage/` (mount chỉ đọc, không ghi gì), một lần chạy, Docker Desktop trên Windows:

| Raster | Kích thước | Vùng | Thời gian | Pixel trong vùng |
|---|---|---|---|---|
| `sentinel2_small.tif` | 1024 × 1024, uint16 | 2 % / 30 % / 100 % | 36 ms / 15 ms / 78 ms | 438 / 98 242 / 1 048 576 |
| `Map250k-full-georef.tif` (lớn nhất) | 11 516 × 8 268, uint8 | 2 % | 77 ms | 41 106 |
| | | 30 % | 1,32 s | 9 249 341 |
| | | 100 % | 1,03 s, `estimated`, `decimation` 2 | 23 803 572 (cửa sổ 95 triệu pixel đọc thu nhỏ) |

Đây là raster RGB 8 bit dùng band 1 và 2 chỉ để đo. Chưa đo bộ nhớ đỉnh. Chưa đo raster nhiều band float hoặc có overview ngoài.

**Quyết định và điểm cần biết:**
- Body đọc bằng dependency riêng (`read_analysis_body`) để giới hạn 10 MB và trả mã lỗi đúng; không dùng model pydantic nên không có lỗi `INVALID_REQUEST` chung. Quá 10 MB dùng lại mã `FILE_TOO_LARGE` (413), không thêm mã mới.
- Không tự viết lại kiểm tra position/ring của `vector.py` bằng cách import: `_Scan` ném mã `INVALID_GEOJSON` và `GEOJSON_TOO_COMPLEX`, khác mã của endpoint này. Quy tắc vùng ở `analysis._validate_geometry` (cùng các điều kiện: 2–3 số hữu hạn, trong phạm vi lon/lat, ring đóng ≥ 4 vị trí) cộng thêm giới hạn đỉnh và kinh tuyến 180.
- Raster xoay, lật hoặc có shear bị từ chối bằng `RASTER_NOT_GEOREFERENCED` (không có trong spec, thêm vì cửa sổ pixel tính theo bbox chỉ đúng với raster hướng bắc lên). Thông báo nêu rõ lý do.
- `pyproj` 3.8.0 có sẵn qua `rio-tiler` → `morecantile`, đã xác nhận; không sửa `requirements.txt`. Nó là phụ thuộc gián tiếp được import trực tiếp ở `analysis.py`.
- Giá trị NDVI hợp lệ lưu `float32` để vùng 25 triệu pixel không cần hơn 100 MB; thống kê cộng dồn `float64`. Chuyển scale/offset và tính NDVI theo từng khối hàng (~2 triệu pixel).
- `classes`: mỗi pixel hợp lệ vào đúng một lớp kể cả giá trị ngoài [−1, 1] (< 0 vào `water`, ≥ 0,5 vào `dense`).
- Không kiểm tra polygon tự cắt (như spec); ghi vào README ở INT-05.
