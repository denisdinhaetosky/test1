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

- [x] AC1: Mockup có đủ màn hình/trạng thái ở mục Phạm vi 1, cả 2 theme, chụp kiểm bằng Chrome.
- [x] AC2: Màu vùng vẽ đạt ≥ 3:1 trên nền sáng nhất và tối nhất (ghi số đo).
- [x] AC3: `make_samples.py` sinh đủ 4 file mẫu; NDVI của từng khối ghi trong docstring.
- [x] AC4: Người dùng đã duyệt mockup (ghi ngày, điều chỉnh).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH05-01 | Manual | AC1 | — | Mở mockup, chụp 2 theme × 2 khung | Đủ trạng thái |
| TC-SH05-02 | Manual | AC3 | — | `docker compose run --rm backend python scripts/make_samples.py` | 4 file mới trong `storage/samples` |
| TC-SH05-03 | Manual | AC4 | — | Gửi người dùng duyệt | Đã duyệt |

## Ghi chú / Rủi ro

- Không chặn backend: BE-11..BE-13 làm trong lúc chờ duyệt.

## Kết quả test

**Trạng thái (2026-12-30): AC1–AC4 đạt.** Người dùng duyệt mockup cùng ngày.

### Dữ liệu mẫu (TC-SH05-02)

Lệnh: `MSYS_NO_PATHCONV=1 docker compose run --rm backend python scripts/make_samples.py`. Sinh thêm 4 file vào `storage/samples` (đã bị gitignore): `geotiff_4band_ndvi_known.tif`, `geotiff_4band_scaled.tif`, `geotiff_4band_no_names.tif` (mỗi file 0,6 MB, 400 × 200 px, 4 × 2 khối 100 × 100 px, EPSG:32648), `vector_fields_polygons.geojson` (7 feature). Các file mẫu cũ được sinh lại giống hệt (git status không đổi ngoài `make_samples.py`). NDVI từng khối ghi trong docstring của script.

Kiểm bằng API thật (storage tạm, không đụng `storage/`): upload 3 raster và vector, rồi `POST /api/rasters/{id}/analysis/index` với `vectorFeature`:

| fid | Vùng | Mean | Pixel hợp lệ |
|---|---|---|---|
| 0 | Khối A | 0,5 | 10 000 |
| 1 | Khối B và C (id trùng) | −0,1 | 20 000 |
| 2 | Khối D (id chuỗi) | 0,8 | 10 000 |
| 3 | Khối G có lỗ (không có id) | 0,5 | 7 500 (lỗ bị loại) |
| 4 | A và H (MultiPolygon) | 0,65 | 20 000 |
| 5 | Dải trên D và H, không có tên | 0,8 | 10 000 |
| 6 | Khối E (toàn NoData) | — | 422 `NO_VALID_PIXELS` |

Raster `_scaled` (scale 0,0001, offset −0,1) cho cùng NDVI với raster gốc (fid 0: 0,5; fid 2: 0,8). `geotiff_4band_ndvi_known.tif` và `_scaled` có gợi ý band Red 3 / NIR 4 (nguồn `description`); `geotiff_4band_no_names.tif` không có gợi ý. Mô tả band đúng 4 tên Blue, Green, Red, NIR. `fid` bắt đầu từ 0.

### Mockup (TC-SH05-01)

`docs/design/map-viewer-mockup.html` có thêm tab thứ ba "Phân tích" và 2 nhóm màn trong thanh điều khiển: **r** (vẽ vùng: `r-idle`, `r-none`, `r-rect`, `r-poly`, `r-edit`) và **n** (tab Phân tích: `n-noraster`, `n-noregion`, `n-ready`, `n-same`, `n-nohint`, `n-scale-file`, `n-scale-override`, `n-computing`, `n-result`, `n-estimated`, `n-outofrange`, `n-coverage`, `n-stale`, `n-error`, `n-save`, `n-feature`, `n-feature-sel`, `n-feature-many`). Phía dưới trang có bảng đo tương phản màu vùng, bảng ngưỡng NDVI và danh sách điểm cần duyệt.

Chrome thật (script `playwright-core` trong thư mục tạm ngoài repo, đã xoá sau khi xong): 23 màn × 2 theme × 2 khung (1366, 1024) = **92 ảnh**; không có lỗi console, không có nội dung tràn ngang panel hay toolbar, toolbar không chồng control zoom. Đã xem trực tiếp: `r-idle`, `r-poly`, `r-edit`, `n-ready`, `n-result`, `n-error`, `n-scale-override`, `n-save`, `n-feature`, `n-outofrange` ở cả hai theme. Mockup là trang tĩnh nên không kiểm phím và focus; phần đó kiểm ở FE-26..FE-28.

### Đo tương phản màu vùng (AC2)

Màu vùng vẽ **`#c026d3`** (tím hồng), cũng là màu của feature vector đang chọn. Nét ≥ 3:1 (WCAG 1.4.11) với các nền cùng bộ với CR-08:

| Basemap | Nền | Tương phản |
|---|---|---|
| Positron | `#f2f3f0` | 4,23 |
| Liberty | `#f8f4f0` | 4,30 |
| OpenStreetMap | `#f2efe9` | 4,10 |
| Không nền | `#f3f4f6` | 4,28 |
| Dark | `#0c0c0c` | 4,15 |

Nhỏ nhất 4,10 (sáng) và 4,15 (tối). Vùng thường nét đứt 2 px, vùng đang chọn nét liền 3,5 px (khác độ dày và kiểu nét, không chỉ màu). Màu này khác 8 màu tự gán của vector (CR-08) nhưng gần hồng `#d81b60` và tím `#9467bd`; vì vậy vùng vẽ phân biệt bằng kiểu nét và đỉnh kéo được. Chưa đo trên raster hoặc vector có màu bất kỳ (không đo trước được).

### Điều chỉnh so với spec, cần người dùng duyệt

1. **Backspace** không bỏ được đỉnh khi vẽ polygon (kết quả SH-04). Hướng dẫn trong toolbar chỉ ghi Enter, bấm đúp, bấm đỉnh đầu và Esc.
2. Toolbar vẽ chỉ hiện khi tab Phân tích đang mở (vùng đã vẽ vẫn hiện ở các tab khác); các màn a–k đã duyệt ở CR-06/07 không đổi ngoài tab thứ ba.
3. "Đã cũ" làm mờ biểu đồ và đổi số sang màu chữ phụ, không làm mờ chữ, để chữ vẫn đạt 4,5:1.
4. Câu cảnh báo vùng ra ngoài raster viết là "Chỉ ≈ x % diện tích vùng nằm trong raster" (spec chưa nói rõ x là phần nào).
5. Chọn vùng để tính bằng danh sách radio, mỗi lần một vùng.
6. Bảng ngưỡng NDVI (Nước < 0, Đất trống 0–0,2, Thưa 0,2–0,5, Dày ≥ 0,5) và màu từng nhóm.

### Duyệt (AC4, TC-SH05-03)

**2026-12-30: đã duyệt, không đổi mockup.** Người dùng đồng ý cả 8 đề xuất: 6 điều chỉnh ở mục trên (Backspace, toolbar chỉ ở tab Phân tích, "đã cũ", câu vùng ra ngoài raster, radio và màu chung, ngưỡng NDVI giữ nguyên và không cho sửa) cùng hai điểm còn mở: polygon vẽ dở mất khi đổi basemap (thêm toast thông tin), và gợi ý band mơ hồ trả `null`. Đã ghi vào spec §3 #14, §7.1, §7.2. Hệ quả cho FE: FE-25 phát ra tín hiệu "polygon dở bị huỷ" để FE-28/MapView hiện toast; FE-26 huỷ chế độ vẽ khi rời tab.
