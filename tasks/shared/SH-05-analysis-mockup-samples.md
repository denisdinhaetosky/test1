# SH-05: Mockup toolbar vẽ và tab Phân tích, dữ liệu mẫu (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 105m |
| Phụ thuộc | SH-04 đạt |
| Spec | `region-index-analysis-spec.md` §3 #11; §4.5; §7.2–§7.5 |

## Mô tả

As the product owner, I want to approve the drawing toolbar and the Analysis tab on a mockup before they are built, so that layout and wording are settled once.

## Phạm vi

**Làm:**
1. Bổ sung vào `docs/design/map-viewer-mockup.html` (cùng token, 2 theme, khung 1366/1024):
   - toolbar vẽ: 4 nút, trạng thái bật, hướng dẫn khi đang vẽ polygon;
   - vùng vẽ thường / đang chọn trên basemap sáng và tối;
   - tab Phân tích: trống (không raster phù hợp; chưa có vùng), đã chọn, đang tính, thành công (đủ số liệu, histogram RdYlGn, lớp ngưỡng), ước lượng, cảnh báo `outOfRange`, độ phủ < 1, đã cũ;
   - khối scale/offset thu gọn và mở ghi đè;
   - chọn feature: danh sách và trạng thái click trên map;
   - hộp lưu vùng thành Dataset.
2. Bảng ngưỡng NDVI tham khảo (spec §4.5) và màu vùng vẽ (đo tương phản ≥ 3:1 trên nền sáng nhất và tối nhất) đưa vào mockup để duyệt.
3. Dữ liệu mẫu trong `backend/scripts/make_samples.py`:
   - `geotiff_4band_ndvi_known.tif`: 4 band uint16, EPSG:32648, NoData 0, có `description` "Blue", "Green", "Red", "NIR"; các khối giá trị Red/NIR biết trước NDVI (ví dụ 0,5; 0; −0,2; 0,8);
   - `geotiff_4band_scaled.tif`: như trên nhưng có scale 0,0001 và offset −0,1 trên band;
   - `geotiff_4band_no_names.tif`: không description, colorInterp mặc định (giống `sentinel2_small.tif`);
   - `vector_fields_polygons.geojson`: polygon có lỗ, MultiPolygon, feature có `id` trùng, `id` chuỗi, không `id`, kèm thuộc tính `name`, nằm trên raster mẫu.
4. Chờ người dùng duyệt; ghi kết quả duyệt vào "Kết quả test".

**Không làm:**
- Code Vue.

## Acceptance Criteria

- [ ] AC1: Mockup có đủ màn hình/trạng thái ở mục Phạm vi 1, cả 2 theme, chụp kiểm bằng Chrome.
- [ ] AC2: Màu vùng vẽ đạt ≥ 3:1 trên nền sáng nhất và tối nhất (ghi số đo).
- [ ] AC3: `make_samples.py` sinh đủ 4 file mẫu; NDVI của từng khối ghi trong docstring.
- [ ] AC4: Người dùng đã duyệt mockup (ghi ngày, điều chỉnh).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH05-01 | Manual | AC1 | — | Mở mockup, chụp 2 theme × 2 khung | Đủ trạng thái |
| TC-SH05-02 | Manual | AC3 | — | `docker compose run --rm backend python scripts/make_samples.py` | 4 file mới trong `storage/samples` |
| TC-SH05-03 | Manual | AC4 | — | Gửi người dùng duyệt | Đã duyệt |

## Ghi chú / Rủi ro

- Không chặn backend: BE-11..BE-13 làm trong lúc chờ duyệt.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
