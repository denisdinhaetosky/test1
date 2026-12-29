# BE-07: Web Map Tile Service: endpoint XYZ, rio-tiler, PNG alpha, cache (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 150m |
| Phụ thuộc | BE-06 (BE-05 để có overview khi đo hiệu năng) |
| Spec | `map-viewer-upgrade-spec.md` §3, §6.3, §7.1, §7.2, §10, §11, §13 mục 5, 6, 8, 13, 14, §16 #6, #7, #11 |

## Mô tả

As a map user, I want the backend to return 256 × 256 PNG tiles of a raster on the Web Mercator XYZ grid, transparent outside the data and with the same colours as the thumbnail, so that MapLibre can overlay the raster at the right place on the basemap.

Bối cảnh:
- Tile legacy (`/tiles/{x}/{y}.png?size=`) dùng lưới pixel 512 riêng của mỗi ảnh. Tile bản đồ dùng lưới WebMercatorQuad. **Hai loại tile độc lập**: không sửa API legacy, không dùng chung cache. Cùng x/y không cùng vùng dữ liệu (spec §3).
- rio-tiler chỉ dùng để đọc và reproject vùng tile. Tô màu dùng lại `render.to_png` với `metadata.render` (band, stretch P2–P98 đã lưu, palette, mask), để không có seam giữa các tile và màu khớp thumbnail (spec §16 #6).
- MapLibre gửi nhiều request song song khi pan/zoom. Mỗi request tự mở và đóng reader (dataset GDAL không dùng chung giữa thread).

## Phạm vi

**Làm:**
1. Module mới `backend/app/services/map_tile.py`: kiểm tra request, đọc tile bằng rio-tiler, tô màu, cache.
2. Endpoint `GET /api/rasters/{raster_id}/map-tiles/{z}/{x}/{y}.png` trong `backend/app/api/rasters.py` (hoặc router riêng cùng prefix).
3. `Storage.map_tile_path(raster_id, map_render_version, z, x, y)`.
4. Mở rộng `png_file_response` để nhận `Cache-Control` theo tham số (legacy giữ nguyên giá trị cũ).
5. PNG trong suốt 256 × 256 dùng chung cho tile không giao raster.
6. Đo thời gian cache miss/hit trên ít nhất một raster lớn, có và không có overview.

**Không làm:**
- Sửa API hoặc cache tile legacy.
- TileJSON endpoint, TiTiler, MVT (spec §7.3, §2).
- Sinh trước tile pyramid, TTL/eviction cache (spec §10).
- Band picker, colormap editor, đổi render profile qua API (spec §11).
- Coalesce request đồng thời (ghi atomic là đủ cho MVP).

## Yêu cầu kỹ thuật

**Kiểm tra request (theo thứ tự):**
1. ID hợp lệ và có metadata, nếu không → 404 `RASTER_NOT_FOUND`. Chạy `ensure_map_metadata` (BE-06) trước khi đọc `map`.
2. `mapDisplayable` false → 422 `RASTER_NOT_MAP_DISPLAYABLE` (detail kèm `mapReason.code`).
3. `0 <= z <= MAP_MAX_ZOOM` và `0 <= x, y < 2**z`, nếu không → 404 `TILE_OUT_OF_RANGE`. `z`, `x`, `y` khai báo `int`; không phải số → 422 `INVALID_REQUEST` (FastAPI kiểm tra trước handler, như legacy).
4. `z` lớn hơn `map.maxZoom` nhưng ≤ `MAP_MAX_ZOOM` vẫn hợp lệ (render phóng to). MapLibre sẽ không request mức này vì `source.maxzoom`.

Không nhận đường dẫn file hay URL từ client. Đường dẫn file luôn lấy từ `Storage` theo ID UUID.

**Tile không giao raster:**
- Tính bounds của tile bằng `morecantile` (`tms.bounds(x, y, z)`, cùng TMS WebMercatorQuad với rio-tiler), so với `map.bounds`. Không giao → trả PNG trong suốt, HTTP 200, **không mở file raster, không ghi cache trên đĩa**.
- PNG trong suốt: tạo một lần (module-level, RGBA 256 × 256 toàn 0), ETag cố định (ví dụ `"empty-256"`).
- `TileOutsideBounds` của rio-tiler (trường hợp biên) → cũng trả PNG trong suốt.

**Đọc tile (cache miss):**

```python
from rio_tiler.io import Reader

with Reader(original_path) as src:  # mỗi request mở riêng
    img = src.tile(
        x, y, z,
        tilesize=256,
        indexes=render["bands"],
        resampling_method=resampling,   # khi đọc overview/thu nhỏ
        reproject_method=reproject,     # khi chiếu sang EPSG:3857
    )
data = img.data        # (bands, 256, 256)
valid = img.mask > 0   # 255 = có dữ liệu
```

| Render mode | `resampling_method` | `reproject_method` |
|---|---|---|
| `palette` | `nearest` | `nearest` |
| `rgb`, `rgba`, `gray`, `fallback-gray` | `average` (giống thumbnail và tile legacy) | `bilinear` |

- Đặt bảng trên thành hằng số trong `map_tile.py`.
- `valid` phải loại: vùng ngoài footprint raster, NoData (kể cả NaN của float), mask nội bộ và alpha band. Kiểm tra bằng test với các fixture có sẵn (`gray_uint16_nodata_tif`, `float_nan_nodata_tif`, `rgba_tif`). Nếu `img.mask` của rio-tiler không phản ánh alpha band khi `indexes` không gồm band alpha, phải kết hợp thêm (ví dụ đọc band alpha) và ghi lại cách làm.
- Float có NaN: `valid &= ~np.isnan(data).any(axis=0)`, cùng quy tắc với `read_data`.
- Tô màu: `to_png(data, valid, render["mode"], render["stretch"], colormap)`. `colormap = src.dataset.colormap(1)` khi mode là `palette`. **Không** tính lại stretch theo từng tile.
- Kết quả luôn 256 × 256: PNG RGBA (rgb/rgba/palette) hoặc LA (gray). Không crop tile biên.
- Dataset đã ở EPSG:3857 vẫn đi qua `Reader.tile` để căn đúng lưới và resample.
- File gốc không bao giờ bị sửa.

**Cache:**
- Path: `storage/{id}/cache/map-tiles/{mapRenderVersion}/{z}/{x}/{y}.png`. `mapRenderVersion` = `map.renderVersion` (ví dụ `r1-m1`). Thư mục `cache/tiles/` của legacy giữ nguyên.
- Có file → trả luôn, không mở raster. Không có → render → `write_bytes_atomic` (đã xử lý Windows) → trả.
- `MAP_RENDER_VERSION` (BE-06) tăng khi đổi bảng resampling, cách đọc mask, kích thước hay định dạng output của tile bản đồ. `render.version` tăng khi đổi quy tắc màu dùng chung với legacy. Cả hai đều nằm trong path và URL.

**HTTP cache:**
- `v` trong query trùng `map.renderVersion` hiện tại → `Cache-Control: public, max-age=31536000, immutable`.
- Thiếu `v` hoặc `v` lệch → `Cache-Control: no-cache` (trình duyệt luôn hỏi lại, dùng ETag). Vẫn trả tile của version hiện tại.
- Có `ETag` (giống helper hiện tại); `If-None-Match` trùng → 304.
- Header legacy (`public, max-age=86400`) không đổi.

**Lỗi:** lỗi GDAL/rio-tiler khi đọc → để handler chung log và trả 500 `INTERNAL_ERROR`, không lộ đường dẫn. Không ghi cache khi lỗi.

**Hiệu năng (spec §11, §13):** đo và ghi vào "Kết quả test":
- `large_rgb_6000x6000_about_100MB.tif` (không CRS) không dùng được cho map. Tạo bản có CRS bằng script tạm (6000 × 6000, có CRS, striped, không overview). Upload qua API (BE-05 tạo `.ovr`), và một bản copy chưa có `.ovr` để so sánh (đọc trực tiếp bằng hàm render).
- Đo: tile z thấp phủ cả raster (cache miss) có và không có overview, tile z = `maxZoom` (cache miss), cache hit.
- Không có ngưỡng bắt buộc. Nếu tile z thấp không có overview mất hơn vài giây, ghi lại; đó là lý do BE-05 tạo overview.

## Acceptance Criteria

- [x] AC1: Tile hợp lệ → 200, `image/png`, đúng 256 × 256, cả tile ở biên raster.
- [x] AC2: Tile đúng vị trí địa lý: với fixture có màu theo vùng và bounds đã biết, pixel có dữ liệu nằm đúng phần tile giao raster, phần còn lại trong suốt. Kiểm tra với EPSG:4326, EPSG:3857 và UTM.
- [x] AC3: Ngoài footprint, NoData, NaN, mask, alpha → alpha = 0.
- [x] AC4: Tile không giao raster → PNG trong suốt 256 × 256, 200, không mở file raster, không tạo file cache.
- [x] AC5: Màu nhất quán: raster uint16 dùng stretch trong metadata; hai tile cạnh nhau cùng giá trị nguồn cho cùng màu; palette dùng đúng colormap; ảnh 1 band ra LA; `fallback-gray` dùng band 1.
- [x] AC6: Cache hit không mở raster (chứng minh bằng spy hoặc xóa file gốc sau lần đầu); file cache nằm trong `cache/map-tiles/r1-m1/...`, tách khỏi `cache/tiles/`.
- [x] AC7: Lỗi đúng contract: ID không tồn tại 404 `RASTER_NOT_FOUND`; raster không CRS 422 `RASTER_NOT_MAP_DISPLAYABLE`; z/x/y ngoài lưới hoặc z > `MAP_MAX_ZOOM` 404 `TILE_OUT_OF_RANGE`; tham số không phải số 422 `INVALID_REQUEST`.
- [x] AC8: Header: `?v=` đúng → `immutable`; thiếu/lệch → `no-cache`; ETag + 304 hoạt động.
- [x] AC9: Nhiều request đồng thời cùng tile không tạo file hỏng (PNG đọc được, đúng nội dung).
- [x] AC10: Có số đo thời gian cache miss/hit.
- [x] AC11: Test legacy (tile, thumbnail) vẫn pass.

## Test cases

Fixture: dùng các fixture CRS của BE-06. Tính tile cần test bằng `morecantile` trong test (ví dụ tile chứa góc tây bắc của raster ở `z = map.maxZoom`, tile chứa toàn raster ở z thấp), không ghi cứng chỉ số.

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE07-01 | Auto | AC1 | Upload `geotiff_4326_tif` | GET tile chứa cả raster ở z thấp | 200; PNG 256 × 256 |
| TC-BE07-02 | Auto | AC1, AC2, AC3 | Như trên | GET tile chứa góc tây bắc ở `maxZoom` | 256 × 256; góc phía ngoài raster alpha 0; phía trong alpha 255 và đúng màu ô |
| TC-BE07-03 | Auto | AC2 | `geotiff_3857_tif`, `geotiff_utm_tif` | Như TC-BE07-02 | Đúng như trên với từng CRS |
| TC-BE07-04 | Auto | AC3 | `gray_uint16_nodata_tif`, `float_nan_nodata_tif`, `rgba_tif` (cần có CRS; tạo biến thể nếu fixture không có) | GET tile phủ vùng NoData/NaN/alpha 0 | Alpha 0 đúng vùng đó |
| TC-BE07-05 | Auto | AC4 | Upload `geotiff_4326_tif` (Singapore) | GET tile ở phía bên kia địa cầu; spy `Reader` | 200; 256 × 256 toàn trong suốt; `Reader` không được gọi; không có file trong `cache/map-tiles` |
| TC-BE07-06 | Auto | AC5 | Raster uint16 có CRS, gradient ngang | GET hai tile kề nhau; so giá trị pixel ở cạnh chung | Chênh lệch nhỏ (≤ 2 mức xám); không bị kéo giãn riêng từng tile |
| TC-BE07-07 | Auto | AC5 | Palette có CRS | GET tile | Mọi màu có alpha > 0 thuộc colormap |
| TC-BE07-08 | Auto | AC5 | Ảnh 1 band có CRS | GET tile | PNG mode `LA` |
| TC-BE07-09 | Auto | AC6 | Như TC-BE07-01 | GET hai lần; spy render; xóa file gốc rồi GET lần ba | Render gọi 1 lần; lần ba vẫn 200 cùng nội dung; file tại `cache/map-tiles/r1-m1/{z}/{x}/{y}.png`; `cache/tiles/` không có gì mới |
| TC-BE07-10 | Auto | AC7 | — | GET với UUID không tồn tại; raster không CRS; `z=23`; `z=2, x=4`; `x=-1`; `z=abc` | 404 `RASTER_NOT_FOUND`; 422 `RASTER_NOT_MAP_DISPLAYABLE`; 404 `TILE_OUT_OF_RANGE` (ba trường hợp); 422 `INVALID_REQUEST` |
| TC-BE07-11 | Auto | AC8 | Như TC-BE07-01 | GET với `?v=r1-m1`; không có `v`; `?v=r0-m0`; GET lại với `If-None-Match` | `immutable`; `no-cache`; `no-cache`; 304 |
| TC-BE07-12 | Auto | AC9 | Như TC-BE07-01, cache trống | 8 thread cùng GET một tile | Mọi response 200 cùng nội dung; file cache là PNG hợp lệ; không còn file `.tmp` |
| TC-BE07-13 | Auto | AC2 | Raster có CRS, `z` = `maxZoom + 2` | GET | 200, 256 × 256 (phóng to), không lỗi |
| TC-BE07-14 | Manual | AC10 | Raster 6000 × 6000 có CRS, có và không có `.ovr` | Đo theo mục Hiệu năng | Ghi bảng thời gian vào "Kết quả test" |
| TC-BE07-15 | Auto | AC11 | — | `docker compose run --rm backend pytest -q` | Toàn bộ test cũ pass |

## Ghi chú / Rủi ro

- Khi MapLibre gửi nhiều tile cache miss cùng lúc, threadpool (mặc định 40 thread) có thể bận và legacy chậm theo. Người dùng đã chấp nhận (spec §16 #4).
- Hai request cùng tile chưa có cache có thể cùng render; ghi atomic nên kết quả đúng.
- Cache tăng dần theo số tile đã xem, không tự dọn. Dọn thủ công bằng cách xóa `storage/{id}/cache/map-tiles/` (INT-02 ghi vào README).
- Khi viết code, kiểm tra tên tham số của rio-tiler 9.x (`resampling_method`, `reproject_method`, `img.mask`, `img.data`) theo tài liệu rio-tiler, vì API có thể khác bản cũ.

## Kết quả test

Ngày 2026-12-28. Tất cả đạt.

- `docker compose run --rm backend pytest -q`: **158 passed** (trước BE-07: 140; thêm `tests/test_map_tile.py` 18 test và 5 fixture `geo_*` EPSG:4326 trong `conftest.py`). TC-BE07-01..13 và TC-BE07-15 pass.
- **API rio-tiler 9.6.1:** `Reader.tile(x, y, z, tilesize=256, indexes=(...), resampling_method=..., reproject_method=...)` đúng tên tham số như task. `img.data` giữ nguyên dtype (uint16/float32), `img.mask` là mảng 2D (> 0 = hợp lệ). Mask đã phản ánh alpha band khi `indexes` chỉ gồm R, G, B (test `test_alpha_band_is_transparent` pass), nên không cần đọc thêm band alpha. NaN của float được loại thêm bằng `~isnan` như `read_data`.
- **Phân biệt tile rỗng:** so bounds tile (`tms.bounds`, lon/lat) với `map.bounds` bằng `morecantile` trước khi mở raster. `TileOutsideBounds` của rio-tiler cũng trả tile rỗng (PNG 256 × 256 trong suốt, ETag `"empty-256"`, không ghi cache).
- Thay đổi chung: `png_file_response` nhận thêm tham số `cache_control` (mặc định giữ giá trị legacy); thêm `png_bytes_response` cho tile rỗng. Test xác nhận header legacy vẫn `public, max-age=86400`.
- **TC-BE07-14 (hiệu năng, Manual)** — raster 6000 × 6000 RGB uint8 EPSG:3857 (10 m/px, quanh Hà Nội), striped, không nén, `maxZoom = 14`; gọi thẳng `render_map_tile_png` (cache miss, không qua HTTP), tile chứa tâm raster:

  | Tile | Không có overview | Có `original.tif.ovr` (BE-05, tạo 0,2 s) |
  |---|---|---|
  | z = 5 (tile phủ cả raster) | **39 620 ms** | **7 ms** |
  | z = 9 | 425 ms | 9 ms |
  | z = 14 (`maxZoom`) | 8 ms | 6 ms |

  Kết luận: không có overview thì tile z thấp phải đọc gần hết file (gần 40 s), có `.ovr` thì chỉ vài ms. Đúng lý do BE-05 tạo overview ngoài khi upload.
- **Kiểm tra qua HTTP trên backend dev**, raster `sentinel2_small.tif` có sẵn (EPSG:32633, 10 m/px): tile 10/550/354 miss 353 ms, hit 12 ms; tile 13/4401/2839 miss 86 ms, hit 16 ms; tile ngoài raster 5 ms (200, 334 byte, không tạo file cache). File cache nằm tại `cache/map-tiles/r1-m1/{z}/{x}/{y}.png`. Mở ảnh tile 13: đúng nội dung (ruộng, đường), 256 × 256, nền ngoài ảnh trong suốt.
- Chưa đo: nhiều tile cache miss đồng thời trên raster lớn (threadpool) và ảnh hưởng tới API legacy (người dùng đã chấp nhận, spec §16 #4).
