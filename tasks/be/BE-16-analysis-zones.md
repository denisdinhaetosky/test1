# BE-16: Polygon theo dải giá trị trong response tính chỉ số (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 180m |
| Phụ thuộc | BE-15 |
| Spec | `analysis-result-layer-spec.md` §3 #1, #8, #10; §4 |

## Mô tả

As a map user who has just computed NDVI, I want the response to carry the region split into polygons by value band, so that the map can show where inside the region the index is strong or weak (FE-36).

Bối cảnh: người dùng xem mockup bản 1 (một polygon một màu theo mean) và nói cần thấy vùng nào mạnh, vùng nào yếu bên trong vùng. Trình duyệt không có giá trị từng pixel nên backend phải chia. Backend đã có lưới giá trị chỉ số của vùng trong `analyse_index`; task này thêm bước gom pixel cùng dải thành polygon.

## Phạm vi

**Làm:**
1. `services/analysis.py` (hoặc module mới `services/zones.py` nếu file quá dài): hàm chia dải dùng chung (`zone_of(values)`, `NDVI: min −1, max 1, step 0,1`, `clamp(floor((v − min)/step + 1e-5), 0, 19)`, dung sai theo spec §4.1), bảng khoảng/bước theo chỉ số trong `INDICES`.
2. Lập polygon: từ lưới `result` của vùng (pixel thuộc vùng, hợp lệ) tính chỉ số dải từng pixel; `rasterio.features.shapes` cho từng dải (kết nối 4, mask = pixel dải đó), chuyển sang WGS84 (`pyproj.Transformer`), làm tròn 7 chữ số thập phân, gộp mỗi dải thành một feature `MultiPolygon` (spec §4.2).
3. Giới hạn (spec §4.3): lưới dải thưa theo hệ số nguyên khi vượt `MAX_ZONE_PIXELS`; thô gấp đôi và lập lại khi tổng đỉnh vượt `MAX_ZONE_VERTICES`; `decimation` tính so với pixel của file, `estimated`. Biến môi trường mới trong `config.py`.
4. Response thêm `zones` với FeatureCollection ở `zones.geojson`, feature `id` = chỉ số dải (spec §4.2). Các trường khác không đổi.
5. `docs/api-contract.md` (mục BE-13: response, biến môi trường) và ghi chú ở spec CR-09 §6.1.
6. Mẫu mới trong `scripts/make_samples.py`: `geotiff_4band_ndvi_gradient.tif` (NDVI tăng đều theo cột từ khoảng −0,3 đến 0,9, một ô NoData bên trong), để thấy nhiều dải trong một vùng; ghi trong README (mục mẫu).
7. pytest.

**Không làm:**
- Endpoint pixel (BE-17). Đổi request. Cache. Đơn giản hoá đường biên.

## Yêu cầu kỹ thuật

- Cùng hàm chia dải cho polygon và cho BE-17 (không chép hai bản).
- Tổng `pixels` của các feature ≤ `pixels.valid` (bằng khi `decimation = 1`).
- Dải không có pixel không có feature; vùng chỉ có một dải cho đúng một feature.
- Lỗi và mã lỗi không đổi (`NO_VALID_PIXELS` vẫn trước khi lập dải); không có `zones` trong body lỗi.
- Đo và ghi vào "Kết quả test": thời gian thêm và kích thước response với vùng nhỏ, vùng 1 triệu pixel (nhiễu và mượt), và raster lớn nhất trong mẫu.

## Acceptance Criteria

- [x] AC1: Mẫu NDVI biết trước (`geotiff_4band_ndvi_known.tif`): vùng một khối cho đúng một feature đúng dải (A 0,5 → `zone` 15, B 0 → 10, C −0,2 → 8, D 0,8 → 18; giá trị `float32` đúng biên không rơi xuống dải dưới); vùng nhiều khối cho nhiều feature, `pixels` đúng; khối NoData không có polygon.
- [x] AC2: Polygon đúng hình: lỗ của vùng không có polygon; dải có hai mảng rời là một `MultiPolygon` hai phần; toạ độ là WGS84 trùng vị trí khối (so với `region.geometry` trong dung sai nửa pixel).
- [x] AC3: Biên dải: giá trị đúng 0,5 vào dải 15; −0,2, 0,7, −0,6 (lưu `float32`) vào dải 8, 17, 4; giá trị 1 vào dải 19; ngoài khoảng (override scale sai) dồn vào dải đầu/cuối.
- [x] AC4: Giới hạn: vượt `MAX_ZONE_PIXELS` hoặc `MAX_ZONE_VERTICES` thì `decimation ≥ 2`, `estimated = true`, response vẫn hợp lệ; số liệu `stats`/`pixels` bằng kết quả khi không giới hạn.
- [x] AC5: Lỗi không đổi; các trường cũ không đổi; API contract và README mẫu cập nhật; pytest pass; số đo hiệu năng đã ghi.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE16-01 | Auto | AC1 | `geotiff_4band_ndvi_known` | POST từng khối A, B, C, D, E; hàng A–D | Đúng dải, `pixels`; E → 422 `NO_VALID_PIXELS` |
| TC-BE16-02 | Auto | AC2 | Vùng có lỗ; vùng hai khối cách nhau cùng dải | POST | Không polygon trong lỗ; `MultiPolygon` hai phần; vị trí đúng |
| TC-BE16-03 | Auto | AC3 | Raster nhỏ tạo trong test, giá trị 0,5 / −0,2 / 0,7 / −0,6 / 1 / 1,5 / −2; và unit test `zone_of` trên mảng `float32` | POST | Dải 15 / 8 / 17 / 4 / 19 / 19 / 0 |
| TC-BE16-04 | Auto | AC4 | `monkeypatch` hạ `MAX_ZONE_PIXELS`, `MAX_ZONE_VERTICES` | POST raster gradient | `decimation ≥ 2`, `estimated`, số liệu bằng bản không giới hạn |
| TC-BE16-05 | Auto | AC5 | Test BE-13/BE-15 hiện có | `docker compose run --rm backend pytest -q` | Pass |
| TC-BE16-06 | Manual | AC5 | Raster lớn nhất trong mẫu | Đo thời gian và kích thước | Ghi số vào task |

## Ghi chú / Rủi ro

- Biên bậc thang là chủ ý (spec §10). Viền vùng chính xác là `region.geometry`.
- Payload tăng theo số đỉnh (tối đa vài MB, spec §4.3).

## Kết quả test

**Ngày 2026-12-31. Đạt.** `docker compose run --rm backend pytest -q`: **482 passed** (trước: 459; thêm 23 test ở `tests/test_zones.py`).

| TC | Kết quả | Test |
|---|---|---|
| TC-BE16-01 | Đạt | `test_one_block_is_one_zone` (A, B, C, D, G, H), `test_zones_of_several_blocks_are_sorted_and_count_every_valid_pixel`, `test_nodata_pixels_get_no_polygon` (khối E → 422 `NO_VALID_PIXELS`, không có `zones`) |
| TC-BE16-02 | Đạt | `test_polygons_sit_where_the_pixels_are` (khung bao đúng góc khối, dung sai 2e-6°, ≤ 7 chữ số), lỗ → 2 vòng, hai mảng rời → `MultiPolygon` hai phần, hai khối kề cùng dải → một polygon |
| TC-BE16-03 | Đạt | `test_zone_of_puts_float32_edge_values_in_the_band_above`, `test_values_on_a_band_edge_go_to_the_band_above` (raster `float32`: 0,5 → 15; −0,2 → 8; 0,7 → 17; −0,6 → 4; 1 → 19; 0 → 10), `test_values_outside_the_range_go_to_the_first_and_last_band` |
| TC-BE16-04 | Đạt | `MAX_ZONE_PIXELS`, `MAX_ZONE_VERTICES` hạ thấp → `decimation ≥ 2`, `estimated`; `pixels`, `stats`, `histogram`, `classes`, `resolution`, `region`, `outOfRange` bằng bản không giới hạn; `decimation` tính so với file (2 × 2 = 4); lưới nhỏ nhất vẫn trả lời |
| TC-BE16-05 | Đạt | pytest toàn bộ (test BE-13, BE-15 không phải sửa) |
| TC-BE16-06 | Đạt | Đo bên dưới |

**Hiệu năng** (Docker, TestClient, raster uint16 4 band có tile 256, `MAX_ZONE_PIXELS` 1 000 000, `MAX_ZONE_VERTICES` 150 000; "zones" = thời gian riêng của `build_zones`):

| Vùng | Tổng | zones | Response | Hệ số thưa | Pixel lưới dải | Đỉnh |
|---|---|---|---|---|---|---|
| mượt 100 × 100 | 0,02 s | 0,00 s | 0,02 MB | 1 | 10 000 | 737 |
| mượt 1000 × 1000 (1 triệu pixel) | 0,08 s | 0,02 s | 0,36 MB | 1 | 1 000 000 | 14 338 |
| nhiễu ngẫu nhiên 1000 × 1000 (xấu nhất) | 0,19 s | 0,11 s | 1,70 MB | 8 | 15 625 | 66 271 |
| mượt 4000 × 4000 (16 triệu pixel) | 0,70 s | 0,03 s | 0,36 MB | 4 | 1 000 000 | 14 320 |
| nhiễu 4000 × 4000 | 0,92 s | 0,09 s | 1,70 MB | 32 | 15 625 | 66 443 |

Phát hiện khi đo: bản đầu lập polygon rồi mới đếm đỉnh, thử lại tối đa 3 lần với vùng nhiễu: 6 giây cho 1 triệu pixel. Đã thêm `_vertex_estimate` (đếm đỉnh bằng numpy trên lưới, không lập polygon, không bao giờ thấp hơn số đỉnh thật: có test): ca xấu nhất còn 0,19 s với cùng kết quả. Response lớn nhất khoảng 1,7 MB, dưới giới hạn vài MB của spec §4.3.

Mẫu mới: `geotiff_4band_ndvi_gradient.tif` (`scripts/make_samples.py`; đã chạy kiểm: 400 × 200, NDVI −0,3 đến 0,9, 1600 pixel NoData). Tài liệu: `docs/api-contract.md`, ghi chú ở spec CR-09 §6.1, README (mục mẫu).
