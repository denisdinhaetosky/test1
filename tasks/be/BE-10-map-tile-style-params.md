# BE-10: Tham số style trên URL map tile (CR-07)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 120m |
| Phụ thuộc | BE-09 |
| Spec | `raster-style-control-spec.md` §4.1, §4.2, §6.3, §7, §9 |

## Mô tả

As a map user, I want map tiles rendered with the mode, bands, stretch and colour ramp I picked, so that I can inspect a raster in different ways without changing how anyone else sees it.

Bối cảnh: `render_map_tile_png` (`map_tile.py`) luôn dùng `metadata.render` và cache đĩa theo `map.renderVersion`. CR-07 thêm tham số tuỳ chọn; khi không có tham số, mọi thứ phải giữ nguyên từng byte.

## Phạm vi

**Làm:**
1. Kiểu style đã kiểm tra (ví dụ dataclass `TileStyle`: `mode`, `bands`, `min`, `max`, `ramp`) và hàm parse/kiểm tra tham số query theo bảng spec §6.3, lỗi → 422 `INVALID_RENDER_PARAMS` với `detail` nêu tham số.
2. `render.py`: đường render theo style:
   - `rgb`: 3 band, cùng một (min, max) → RGBA.
   - `gray` / `gray-inverted`: 1 band → LA (đảo: `255 − giá trị`).
   - `ramp`: 1 band → chỉ số 0–255 qua stretch → `ramp_lut` → RGBA.
   - `palette`: dùng lại đường palette hiện có (band 1, colormap). File không có colormap → 422.
   - Không có `min`/`max`: stretch mặc định theo spec §6.3 (stored khi mode/band trùng lúc upload, ngược lại P2–98 từ `stats.py`).
   - Đường render mặc định (`to_png` với `metadata.render`) **không đổi**; `RENDER_VERSION` giữ 1.
3. `map_tile.py`: resampling theo mode của style (`palette` → nearest; khác → như `RESAMPLING` hiện tại, giữ `MAX_AVERAGED_LEVELS`); tile có style **không** gọi `cached_file`, render trực tiếp; tile ngoài raster vẫn trả `EMPTY_PNG`.
4. `api/rasters.py`: nhận tham số, `Cache-Control` theo spec §6.3 (đúng `v` → immutable, ngược lại `no-cache`), ETag theo nội dung cho tile có style.
5. Cập nhật `docs/api-contract.md`.
6. pytest, kể cả test regression byte của tile mặc định.

**Không làm:**
- Đổi thumbnail, tile legacy, upload, `metadata.render`.
- Cache đĩa có giới hạn cho tile có style (spec §6.3: không cache đĩa).

## Yêu cầu kỹ thuật

- Kiểm tra tại endpoint (trust boundary): `bands` trong `1..bandCount`, số hữu hạn, `min < max`, `ramp` trong danh sách, tổ hợp tham số đúng mode. Tham số lạ không thuộc style bị bỏ qua (như hiện tại).
- Thứ tự kiểm tra giữ như hiện tại: raster tồn tại (404) → map displayable (422 `RASTER_NOT_MAP_DISPLAYABLE`) → z/x/y (404) → style (422).
- Dùng lại `_to_uint8`/`_palette_to_rgba` khi được; không nhân đôi logic mask/alpha.

## Acceptance Criteria

- [x] AC1: Không có tham số style → PNG, header, đường dẫn cache giống hệt trước BE-10 (so byte với tile render từ commit trước).
- [x] AC2: Mỗi mode cho pixel đúng trên fixture biết trước giá trị (rgb chung min/max, gray, gray đảo, ramp đầu/cuối dải, palette).
- [x] AC3: Mode bất kỳ chạy trên raster bất kỳ: RGB trên raster 1 band (`bands=1,1,1`), ramp trên RGB (`bands=2`), gray trên palette.
- [x] AC4: Không có `min`/`max` → stretch mặc định đúng spec §6.3.
- [x] AC5: Tham số sai → 422 `INVALID_RENDER_PARAMS`, không lộ path/stack trace; palette trên file không colormap → 422.
- [x] AC6: Tile có style không tạo file trong `cache/map-tiles/`; tile mặc định vẫn cache; header đúng theo `v`.
- [x] AC7: NoData/mask trong suốt ở mọi mode; tile ngoài raster trả `EMPTY_PNG`.
- [x] AC8: API contract cập nhật; pytest pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE10-01 | Auto | AC1 | Fixture RGB, gray, palette | Tile không tham số; so với ảnh tham chiếu render bằng `to_png` + `metadata.render` | Giống byte; header như cũ |
| TC-BE10-02 | Auto | AC2 | Raster gray 0..1000 | `mode=gray&bands=1&min=0&max=1000`; `gray-inverted` | Pixel giá trị 0 → 0 / 255; 1000 → 255 / 0 |
| TC-BE10-03 | Auto | AC2 | Raster 3 band | `mode=rgb&bands=1,2,3&min=..&max=..` | 3 kênh dùng cùng khoảng |
| TC-BE10-04 | Auto | AC2 | — | `mode=ramp&ramp=viridis` | Pixel min → màu stop đầu, max → stop cuối |
| TC-BE10-05 | Auto | AC3 | Raster 1 band; RGB; palette | `rgb&bands=1,1,1`; `ramp&bands=2`; `gray&bands=1` trên palette | 200, ảnh đúng |
| TC-BE10-06 | Auto | AC4 | — | `mode=gray&bands=1` không min/max trên raster gray (trùng upload) và `bands=2` trên RGB | Dùng stored stretch; dùng P2–98 của band 2 |
| TC-BE10-07 | Auto | AC5 | — | `mode=xyz`; `bands=9`; `bands=1,2` với rgb; `min=5&max=5`; `min=nan`; `ramp=foo`; thiếu `max`; palette trên gray | 422 `INVALID_RENDER_PARAMS` |
| TC-BE10-08 | Auto | AC6 | Cache trống | Gọi tile có style và không style; đọc header | Chỉ tile mặc định có file cache; `v` đúng → immutable, lệch → no-cache |
| TC-BE10-09 | Auto | AC7 | Raster có NoData | Mọi mode | Alpha 0 ở NoData; tile ngoài raster = `EMPTY_PNG` |
| TC-BE10-10 | Auto | AC8 | — | `docker compose run --rm backend pytest -q` | Pass |

## Ghi chú / Rủi ro

- Đo thời gian render 1 tile có style (zoom gốc và zoom thấp) trên mẫu lớn, ghi vào "Kết quả test"; INT-04 dùng số này để đánh giá tải khi kéo slider.

## Kết quả test

**2026-12-29 — xong.**

- `docker compose run --rm --no-deps backend pytest -q`: **298 passed** (toàn bộ suite; 45 test mới ở `backend/tests/test_map_tile_style.py`: TC-BE10-01..09). `git status` sau khi chạy chỉ có file của task.
- **Regression byte của tile mặc định (AC1):** ngoài test so sánh với ảnh tham chiếu dựng độc lập bằng `rio-tiler` + `to_png` (4 fixture: gray uint16 có NoData, palette, RGBA, 3 band), đã chạy `render_map_tile_png` trên **mọi raster hiển thị được trong `storage/` (16 raster) × zoom 3, 6, 9, 12 = 64 tile**, lưu SHA-256 trước và sau khi sửa code: **giống hệt cả 64**.
- Module mới: `services/tile_style.py` (`TileStyle`, `parse_tile_style`, `resolve_stretch`). Sửa: `render.py` (`to_png` thêm `gray-inverted`, `ramp` qua tham số `ramp_lut`; các mode cũ không đổi), `map_tile.py` (tách `_read_tile` dùng chung cho tile mặc định và tile có style, thêm `get_styled_map_tile`, thêm hai mode vào `RESAMPLING`), `stats.py` (`load_stats`), `api/rasters.py` (5 tham số query, `_map_tile_cache_control`).
- **Lỗi tự gây ra và đã sửa trong lúc làm:** lần đầu tôi tính `Cache-Control` (đọc `metadata["map"]["renderVersion"]`) trước khi kiểm tra raster có hiển thị được không, nên raster không CRS trả 500 thay vì 422 `RASTER_NOT_MAP_DISPLAYABLE` (cả tile mặc định). Test thứ tự kiểm tra (`test_checks_run_in_the_order_of_the_default_path`) bắt được; đã trả về đúng thứ tự cũ.
- Quyết định nhỏ (đã ghi ở API contract): `palette` không nhận `bands`/`min`/`max`/`ramp` (luôn band 1); `ramp` chỉ đi với `mode=ramp`; `bands` lặp được ở mọi mode (R=G=B); chuỗi số chặt (`nan`, `inf`, `0x1`, `1_0` đều 422); mặc định không `min`/`max` chỉ dùng stretch đã lưu khi mode **và** band trùng lúc upload (`gray-inverted`/`ramp` cùng band vẫn dùng P2–98, đúng lời văn spec §6.3); ETag của tile có style là SHA-256 rút gọn của PNG.
- **Thời gian render 1 tile có style** (trong container, `min`/`max` đã cho nên không tính thống kê; ba mode gray, ramp, rgb): raster 10012 × 10012 float32 EPSG:26911 (293 MB): 29–80 ms ở zoom 3, 8, 17. Raster 11516 × 8268 3 band uint8 EPSG:32632 (286 MB): 18–34 ms ở zoom 3 và 5; 235–415 ms (lần đầu) và 124–142 ms (lần sau) ở zoom tối đa 11. Tile đầu tiên không có `min`/`max` còn tốn một lần tính thống kê (BE-09: 0,02–1,5 s, rồi cache). Con số này dành cho INT-04 đánh giá tải khi kéo slider (frontend chỉ gửi khi thả hoặc sau 300 ms).
- Chưa kiểm tra bằng trình duyệt vì task chỉ có API; kiểm tra qua `TestClient`. Ảnh hiển thị thật sẽ kiểm ở FE-21/FE-22 và INT-04.

