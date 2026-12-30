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

- [ ] AC1: NDVI đúng (≤ 1e-6) trên `geotiff_4band_ndvi_known.tif` cho từng khối và cho vùng cắt nhiều khối (mean theo trọng số pixel).
- [ ] AC2: NoData, NaN, `NIR + Red = 0` bị loại và đếm đúng vào `pixels`.
- [ ] AC3: Scale/offset: từ file đúng; ghi đè thay (không cộng); dữ liệu float với scale 1/offset 0 không đổi; test khẳng định không áp hai lần.
- [ ] AC4: Polygon có lỗ, MultiPolygon, vùng một phần ngoài raster (`coverage` < 1), raster EPSG:32648 với vùng WGS84; vùng là feature theo `fid` (kể cả dataset cũ).
- [ ] AC5: Vùng lớn vượt ngưỡng → `estimated: true`, `decimation` > 1, kết quả gần đúng giá trị đầy đủ.
- [ ] AC6: Mọi mã lỗi ở spec §6.1 có test.
- [ ] AC7: `regionAreaM2` của hình vuông đã biết khớp geodesic (sai số < 0,5 %).
- [ ] AC8: API contract cập nhật; pytest pass; thời gian đo được ghi lại.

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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
