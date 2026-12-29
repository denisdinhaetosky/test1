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

- [ ] AC1: Không có tham số style → PNG, header, đường dẫn cache giống hệt trước BE-10 (so byte với tile render từ commit trước).
- [ ] AC2: Mỗi mode cho pixel đúng trên fixture biết trước giá trị (rgb chung min/max, gray, gray đảo, ramp đầu/cuối dải, palette).
- [ ] AC3: Mode bất kỳ chạy trên raster bất kỳ: RGB trên raster 1 band (`bands=1,1,1`), ramp trên RGB (`bands=2`), gray trên palette.
- [ ] AC4: Không có `min`/`max` → stretch mặc định đúng spec §6.3.
- [ ] AC5: Tham số sai → 422 `INVALID_RENDER_PARAMS`, không lộ path/stack trace; palette trên file không colormap → 422.
- [ ] AC6: Tile có style không tạo file trong `cache/map-tiles/`; tile mặc định vẫn cache; header đúng theo `v`.
- [ ] AC7: NoData/mask trong suốt ở mọi mode; tile ngoài raster trả `EMPTY_PNG`.
- [ ] AC8: API contract cập nhật; pytest pass.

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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
