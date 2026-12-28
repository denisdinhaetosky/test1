# BE-04: Tile service + API tile + cache

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 45m |
| Phụ thuộc | BE-02 (BE-03 cho test end-to-end qua API) |
| Spec | §4.2, §4.3, §4.4, §6.1, §6.2, §7.2 |

## Mô tả

As a user hovering or opening a tile, I want the backend to return a PNG of exactly that tile area at the requested output size, so that the preview and the detail page show the same region.

## Phạm vi

**Làm:**
- `app/services/tile.py`: kiểm tra tọa độ, tính window, render tile, cache trên đĩa.
- Endpoint `GET /api/rasters/{id}/tiles/{x}/{y}.png?size=...` trong `app/api/rasters.py`.

**Không làm:**
- Nhiều zoom level, tile pyramid, tham số `z` (spec §9).
- Sinh trước tile.

## Yêu cầu kỹ thuật

**Kiểm tra request (theo thứ tự):**
1. ID hợp lệ và có metadata, nếu không → `RASTER_NOT_FOUND` 404.
2. `size` thuộc `outputSizes`, nếu không → `UNSUPPORTED_SIZE` 422. Thiếu `size` → 422 `INVALID_REQUEST`.
3. `0 <= x < tileColumns` và `0 <= y < tileRows`, nếu không → `TILE_OUT_OF_RANGE` 404. `x`, `y` khai báo kiểu `int`; giá trị không phải số → 422 `INVALID_REQUEST`.

**Window (spec §4.4):**

```python
col_off = x * tile_size
row_off = y * tile_size
width = min(tile_size, raster_width - col_off)
height = min(tile_size, raster_height - row_off)
```

**Render:** `out_shape = fit_size(width, height, size)` → `read_data(window, out_shape)` → `to_png` dùng `render` **lấy từ metadata** (không tính lại stretch).

**Cache (spec §6.1):**
- Path: `tile_path(id, render.version, x, y, size)`, với `render.version` đọc từ metadata của raster. Lý do có version trong path: xem [tasks/README.md §3.1](../README.md#31-render-version-trong-cache).
- Có file → trả luôn (cache hit). Không có → render, `write_bytes_atomic`, trả.
- Mỗi request tự `rasterio.open` (dataset GDAL không dùng chung giữa thread). Handler dùng `def`.

**Response:** `FileResponse` sau khi đã ghi cache, `image/png`, `Cache-Control: public, max-age=86400`, có `ETag`. Request có `If-None-Match` trùng ETag → 304 (nếu Starlette chưa tự xử lý thì kiểm tra thủ công).

## Acceptance Criteria

- [ ] AC1: Tile trả đúng vùng pixel: so với dữ liệu gốc của window tương ứng.
- [ ] AC2: `size=512` với tile đầy đủ → PNG 512×512 (1:1). `size=128` → 128×128.
- [ ] AC3: Tile biên của raster không chia hết cho 512 → kích thước đúng window thật, giữ tỷ lệ, không phóng to.
- [ ] AC4: Tooltip (128) và detail (512) của cùng (x, y) là cùng một vùng.
- [ ] AC5: Request lần 2 cùng (id, x, y, size) đọc từ cache, không render lại.
- [ ] AC6: Tọa độ ngoài lưới, size không hỗ trợ, ID không tồn tại → đúng code/HTTP theo contract.
- [ ] AC7: Header `Content-Type`, `Cache-Control`, `ETag` đúng; `If-None-Match` trùng → 304.

## Test cases

Dùng fixture `rgb_nocrs_tif` (1000×700, mỗi tile 512 một màu theo (x, y)): lưới 2×2, tile biên (1, 0) = 488×512, (0, 1) = 512×188, (1, 1) = 488×188.

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE04-01 | Auto | AC1, AC2, AC4 | Đã upload `rgb_nocrs_tif` | GET tile (0, 0) size 512 và size 128 | 512×512 và 128×128; màu toàn ảnh = màu của tile (0, 0) |
| TC-BE04-02 | Auto | AC3 | Như trên | GET (1, 0), (0, 1), (1, 1) với size 512 | `488×512`, `512×188`, `488×188`; màu đúng theo tile |
| TC-BE04-03 | Auto | AC3 | Như trên | GET (1, 1) với size 128 | `128×49` (488×188 thu nhỏ giữ tỷ lệ) |
| TC-BE04-04 | Auto | AC1 | `geotiff_rgb_tif` có overview | GET (1, 1) size 128 | 200, PNG 128×128, không lỗi |
| TC-BE04-05 | Auto | AC5 | Như TC-BE04-01 | GET (0, 0) size 128 hai lần; patch/spy hàm render | Lần 2 không gọi render; file cache tồn tại tại `cache/tiles/v1/0_0/128.png`; body hai lần bằng nhau |
| TC-BE04-06 | Auto | AC6 | Như trên | GET (2, 0), (0, 2), (-1, 0) | 404 `TILE_OUT_OF_RANGE` (giá trị âm cũng vậy) |
| TC-BE04-07 | Auto | AC6 | Như trên | GET (0, 0) với `size=256`; không có `size` | 422 `UNSUPPORTED_SIZE`; 422 `INVALID_REQUEST` |
| TC-BE04-08 | Auto | AC6 | — | GET tile với UUID không tồn tại | 404 `RASTER_NOT_FOUND` |
| TC-BE04-09 | Auto | AC7 | Như TC-BE04-01 | GET tile, sau đó GET lại với `If-None-Match: <etag>` | Lần 1: 200 + header đúng; lần 2: 304 |
| TC-BE04-10 | Auto | AC3 | `small_tif` (300×200) | GET (0, 0) size 512; GET (1, 0) | `300×200`; 404 `TILE_OUT_OF_RANGE` |

## Ghi chú / Rủi ro

- Hai request đồng thời cùng tile chưa có cache có thể cùng render; ghi atomic nên kết quả vẫn đúng. Chấp nhận cho MVP.
- Cache không có TTL (spec §6.1).

## Kết quả test

Ngày 2026-12-28. `docker compose run --rm backend pytest -q` → 90 passed, không warning. Test nằm trong `tests/test_tiles.py`.

| ID | Kết quả | Test |
|---|---|---|
| TC-BE04-01 | Pass | `test_full_tile_at_both_sizes` |
| TC-BE04-02 | Pass | `test_edge_tiles_keep_real_size` (488×512, 512×188, 488×188; màu đúng theo tile) |
| TC-BE04-03 | Pass | `test_edge_tile_downscaled_keeps_ratio` (128×49) |
| TC-BE04-04 | Pass | `test_tile_of_raster_with_overviews` |
| TC-BE04-05 | Pass | `test_second_request_uses_cache` (spy: render gọi 1 lần; file tại `cache/tiles/v1/0_0/128.png`) |
| TC-BE04-06 | Pass | `test_out_of_range_tile` (gồm giá trị âm) |
| TC-BE04-07 | Pass | `test_unsupported_and_missing_size` |
| TC-BE04-08 | Pass | `test_tile_of_unknown_raster` |
| TC-BE04-09 | Pass | `test_tile_headers_and_304` |
| TC-BE04-10 | Pass | `test_small_raster_has_a_single_tile` |

Test bổ sung: `tile_window` ở biên và ví dụ spec (tile (4, 2) của 4096×4096 → 2048, 1024); cache hit vẫn trả được khi file gốc bị xoá (chứng minh không render lại); size khác nhau là cache key khác nhau; `x`/`y`/`size` không phải số → `INVALID_REQUEST`; tile raster uint16 dùng stretch và mask lưu trong metadata; tile palette dùng đúng colormap.

Ghi chú triển khai:
- Tile dùng `tileSize`, `width`, `height` và `render` đọc từ metadata của raster, không đọc lại env, nên đổi `TILE_SIZE` sau này không làm hỏng raster đã upload.
- Thứ tự kiểm tra: FastAPI kiểm tra kiểu tham số (`x`, `y`, thiếu `size`) trước khi chạy handler, nên các lỗi `INVALID_REQUEST` này được trả trước cả `RASTER_NOT_FOUND`. Với tham số hợp lệ, thứ tự đúng như task: raster → size → tọa độ.
- `png_file_response` (BE-03) xử lý `If-None-Match` → 304 cho cả thumbnail và tile.
