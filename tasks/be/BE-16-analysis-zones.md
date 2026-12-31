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

- [ ] AC1: Mẫu NDVI biết trước (`geotiff_4band_ndvi_known.tif`): vùng một khối cho đúng một feature đúng dải (A 0,5 → `zone` 15, B 0 → 10, C −0,2 → 8, D 0,8 → 18; giá trị `float32` đúng biên không rơi xuống dải dưới); vùng nhiều khối cho nhiều feature, `pixels` đúng; khối NoData không có polygon.
- [ ] AC2: Polygon đúng hình: lỗ của vùng không có polygon; dải có hai mảng rời là một `MultiPolygon` hai phần; toạ độ là WGS84 trùng vị trí khối (so với `region.geometry` trong dung sai nửa pixel).
- [ ] AC3: Biên dải: giá trị đúng 0,5 vào dải 15; −0,2, 0,7, −0,6 (lưu `float32`) vào dải 8, 17, 4; giá trị 1 vào dải 19; ngoài khoảng (override scale sai) dồn vào dải đầu/cuối.
- [ ] AC4: Giới hạn: vượt `MAX_ZONE_PIXELS` hoặc `MAX_ZONE_VERTICES` thì `decimation ≥ 2`, `estimated = true`, response vẫn hợp lệ; số liệu `stats`/`pixels` bằng kết quả khi không giới hạn.
- [ ] AC5: Lỗi không đổi; các trường cũ không đổi; API contract và README mẫu cập nhật; pytest pass; số đo hiệu năng đã ghi.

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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
