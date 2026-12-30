# BE-02: Metadata + render pipeline

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 75m |
| Phụ thuộc | BE-01 |
| Spec | §4.1, §4.5, §5 (metadata), §10 tiêu chí 8 |

## Mô tả

As a user viewing rasters, I want thumbnails and tiles rendered with one consistent band selection and color scale per raster, so that tiles from different areas match each other and the thumbnail.

Đây là phần lõi dùng chung cho thumbnail (BE-03) và tile (BE-04).

## Phạm vi

**Làm:**
- `app/services/raster.py`: mở và kiểm tra raster, trích metadata, chọn chế độ render.
- `app/services/render.py`: đọc mảng (toàn ảnh thu nhỏ hoặc window), tính stretch, chuyển sang PNG.
- `app/errors.py`: exception nghiệp vụ `AppError(code, http_status, detail)` dùng chung; API layer (BE-03) map sang response.

**Không làm:**
- Lưu file, endpoint → BE-03, BE-04.
- Giao diện chọn band, colormap tùy chỉnh, reprojection (ngoài phạm vi spec §9).

## Yêu cầu kỹ thuật

**Mở và kiểm tra (`open_raster(path, settings)`):**
- `rasterio.open` lỗi → `INVALID_RASTER`.
- `src.driver != "GTiff"` → `INVALID_RASTER` (chặn PNG đổi đuôi, v.v.).
- `width` hoặc `height` > `MAX_RASTER_DIMENSION` → `RASTER_TOO_LARGE`.
- Dtype complex (`complex64`, `complex128`, `complex_int16`) → `UNSUPPORTED_RASTER`.

**Trích metadata (`extract_metadata(src)`):** các trường raster trong `RasterMetadata` (SH-01): `width`, `height`, `bandCount`, `dtypes`, `crs` (`src.crs.to_string()` hoặc `null`), `transform` (6 số hoặc `null` nếu không có georeference), `nodata`, `colorInterp` (tên viết thường), `blockShapes`, `overviews` (của band 1).

**Chọn render (`choose_render(src) -> RenderSpec`):** theo thứ tự ưu tiên

| Điều kiện | `mode` | `bands` |
|---|---|---|
| Có đủ band `red`, `green`, `blue` và có band `alpha` | `rgba` | [R, G, B] (alpha xử lý qua mask) |
| Có đủ band `red`, `green`, `blue` | `rgb` | [R, G, B] |
| 1 band, colorinterp `palette`, có colormap, dtype uint8/uint16 | `palette` | [1] |
| 1 band | `gray` | [1] |
| Còn lại | `fallback-gray` | [1] |

**Đọc mảng (`read_data(src, spec, window=None, out_shape)`):**
- Dùng `src.read(indexes=bands, window=window, out_shape=..., resampling=...)` để GDAL tận dụng overview.
- Resampling dữ liệu: `average` cho dữ liệu liên tục; `nearest` cho `palette`.
- Mask: `src.dataset_mask(window=..., out_shape=..., resampling=nearest)` (đã gộp NoData, internal mask, alpha band). Với float: thêm `NaN` vào mask.

**Stretch (`compute_stretch(data, mask)`):**
- Không stretch (`null`) khi dtype `uint8` (mode rgb/rgba/gray/fallback-gray) hoặc mode `palette`.
- Còn lại: mỗi band lấy `np.percentile(valid, [2, 98])` trên pixel hợp lệ.
- Không có pixel hợp lệ → `{min: 0, max: 1}`. `max <= min` → `max = min + 1`.
- Hàm này được gọi **một lần** lúc upload, trên mảng thumbnail. Kết quả lưu trong `metadata.render.stretch`; tile chỉ đọc lại, không tính lại.

**Chuyển thành PNG (`to_png(data, mask, render) -> bytes`):**
- Áp stretch: `clip((v - min) / (max - min) * 255, 0, 255)` → uint8.
- `palette`: tra bảng màu từ `src.colormap(1)` (truyền vào qua render spec hoặc đọc lại); màu không có trong colormap → trong suốt.
- Đầu ra: `rgb`/`rgba`/`palette` → PNG `RGBA`; `gray`/`fallback-gray` → PNG `LA`. Alpha = 0 tại pixel bị mask.
- Không sửa file TIFF gốc.

**Render version:** hằng số `RENDER_VERSION = 1` trong `render.py`. Tăng giá trị khi đổi bất kỳ quy tắc nào ở trên (chọn band, stretch, mask, palette). BE-03 ghi giá trị này vào `metadata.render.version`; BE-04 dùng nó trong đường dẫn cache. Xem [tasks/README.md §3.1](../README.md#31-render-version-trong-cache).

**Kích thước đầu ra giữ tỷ lệ (`fit_size(w, h, max_size)`):** `scale = min(1, max_size / max(w, h))`; trả `(max(1, round(w*scale)), max(1, round(h*scale)))`. Không bao giờ phóng to.

## Acceptance Criteria

- [ ] AC1: Metadata đúng cho TIFF không CRS (`crs = null`, `transform = null`) và GeoTIFF (`crs = "EPSG:4326"`, có transform, overview `[2, 4]`).
- [ ] AC2: Chọn đúng `mode`/`bands` cho tất cả trường hợp trong bảng.
- [ ] AC3: Ảnh uint16 được stretch theo P2–P98, loại NoData khỏi phép tính.
- [ ] AC4: Pixel NoData / alpha = 0 / mask → trong suốt trong PNG.
- [ ] AC5: Hai window khác nhau của cùng raster, cùng giá trị pixel gốc → cùng màu đầu ra (không normalize theo từng tile).
- [ ] AC6: Ảnh uint8 RGB giữ nguyên giá trị pixel (không stretch).
- [ ] AC7: File không hợp lệ hoặc không hỗ trợ trả đúng `AppError` code; không crash.
- [ ] AC8: `fit_size` giữ tỷ lệ và không phóng to.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE02-01 | Auto | AC1 | `rgb_nocrs_tif` | `extract_metadata` | `width=1000, height=700, bandCount=3, crs=None, transform=None` |
| TC-BE02-02 | Auto | AC1 | `geotiff_rgb_tif` | `extract_metadata` | `crs="EPSG:4326"`, `transform` 6 số, `overviews=[2,4]`, `blockShapes=[[256,256]]*3` |
| TC-BE02-03 | Auto | AC2, AC3 | `gray_uint16_nodata_tif` | `choose_render` + `compute_stretch` trên mảng thumbnail | `mode=gray`; `stretch[0].min ≈ P2`, `max ≈ P98` của giá trị ≠ 0 (sai số nhỏ do resample); `min > 0` |
| TC-BE02-04 | Auto | AC4 | `gray_uint16_nodata_tif` | Render window chứa vùng 0 → PNG → mở bằng Pillow | Mode `LA`; pixel vùng NoData có alpha 0; pixel khác alpha 255 |
| TC-BE02-05 | Auto | AC2 | `multiband_undefined_tif` | `choose_render` | `mode=fallback-gray`, `bands=[1]` |
| TC-BE02-06 | Auto | AC2 | `palette_tif` | `choose_render` + render | `mode=palette`, `stretch=None`; màu pixel PNG trùng màu trong colormap |
| TC-BE02-07 | Auto | AC2, AC4 | `rgba_tif` | `choose_render` + render toàn ảnh | `mode=rgba`, `bands=[1,2,3]`; nửa trái alpha 0, nửa phải alpha 255 |
| TC-BE02-08 | Auto | AC7 | `complex_tif` | `open_raster` | `AppError` code `UNSUPPORTED_RASTER`, HTTP 422 |
| TC-BE02-09 | Auto | AC7 | `corrupt_tif`, `png_as_tif` | `open_raster` | `AppError` code `INVALID_RASTER`, HTTP 400 |
| TC-BE02-10 | Auto | AC7 | `MAX_RASTER_DIMENSION=500`, `rgb_nocrs_tif` | `open_raster` | `RASTER_TOO_LARGE`, HTTP 413 |
| TC-BE02-11 | Auto | AC5 | `gray_uint16_nodata_tif`, cùng một stretch | Render 2 window khác nhau có cùng giá trị gốc tại một điểm | Hai pixel đầu ra bằng nhau |
| TC-BE02-12 | Auto | AC6 | `rgb_nocrs_tif` | Render window 1:1 | Giá trị RGB trong PNG = giá trị trong TIFF; `stretch=None` |
| TC-BE02-13 | Auto | AC8 | — | `fit_size(1000,700,512)`, `fit_size(512,100,128)`, `fit_size(300,200,512)` | `(512,358)`, `(128,25)`, `(300,200)` |

## Ghi chú / Rủi ro

- Percentile trên mảng thumbnail là xấp xỉ, chấp nhận cho MVP. Đổi cách tính → tăng `render.version`.
- Ảnh uint8 nhiều band không có RGB → `fallback-gray`, không stretch.
- TIFF dùng strip lớn: đọc window có thể chậm (spec §4.4). Không tối ưu trong MVP.

## Kết quả test

Ngày 2026-12-28. `docker compose run --rm backend pytest -q` → 47 passed, không warning.

| ID | Kết quả | Test |
|---|---|---|
| TC-BE02-01 | Pass | `test_raster.py::test_metadata_plain_tiff` |
| TC-BE02-02 | Pass | `test_raster.py::test_metadata_geotiff` |
| TC-BE02-03 | Pass | `test_raster.py::test_choose_render`, `test_render.py::test_uint16_stretch_excludes_nodata` |
| TC-BE02-04 | Pass | `test_render.py::test_nodata_is_transparent_in_png` |
| TC-BE02-05 | Pass | `test_raster.py::test_choose_render[multiband_undefined_tif]` |
| TC-BE02-06 | Pass | `test_choose_render[palette_tif]`, `test_palette_colors_match_colormap` |
| TC-BE02-07 | Pass | `test_choose_render[rgba_tif]`, `test_alpha_band_makes_left_half_transparent` |
| TC-BE02-08 | Pass | `test_raster.py::test_complex_is_unsupported` |
| TC-BE02-09 | Pass | `test_raster.py::test_invalid_files` |
| TC-BE02-10 | Pass | `test_raster.py::test_raster_too_large` |
| TC-BE02-11 | Pass | `test_render.py::test_same_source_value_gives_same_color_in_different_windows` |
| TC-BE02-12 | Pass | `test_render.py::test_uint8_rgb_keeps_pixel_values` |
| TC-BE02-13 | Pass | `test_render.py::test_fit_size` |

Chữ ký hàm thực tế (BE-03, BE-04 dùng):
- `open_raster(path, settings)`, `extract_metadata(src)`, `choose_render(src) -> RenderSpec(mode, bands)` trong `app/services/raster.py`.
- `read_data(src, spec, out_size, window=None) -> (data, valid)`: `out_size = (width, height)` (cùng thứ tự với `fit_size`), `valid` là mảng bool đã gộp NoData/alpha/mask/NaN.
- `compute_stretch(data, valid, mode)`, `to_png(data, valid, mode, stretch, colormap=None)`, `fit_size`, `RENDER_VERSION` trong `app/services/render.py`.
- Với mode `palette`, truyền `src.colormap(1)` vào `to_png`.

Cập nhật sau nghiệm thu (2026-12-28): NoData không hữu hạn (NaN/inf) được lưu dưới dạng chuỗi `"nan"`/`"inf"`/`"-inf"` vì JSON không có các giá trị này (trước đó `metadata.json` chứa `NaN`, không hợp lệ). `save_metadata` dùng `allow_nan=False`. Đã có fixture TIFF float32 `nodata=nan` (`float_nan_nodata_tif`) và test qua API: upload 201, `nodata == "nan"`, `metadata.json` parse được ở chế độ nghiêm ngặt, pixel NaN trong suốt ở tile.

Cập nhật sau nghiệm thu lần 2 (2026-12-30): `_to_uint8` trong `render.py` đổi từ float32 sang float64 và bọc `np.errstate(over="ignore", invalid="ignore")`. Trước đó dữ liệu float64 có giá trị rất lớn (ví dụ 1e308) sinh `RuntimeWarning` ("overflow encountered in cast", "invalid value encountered in subtract") và ra ảnh đen, còn int32 mất độ chính xác khi trừ (2^24+3 − (2^24+1) ra 4 thay vì 2). Giá trị vượt phạm vi float64 vẫn tràn thành ±inf rồi bị cắt về 0 hoặc 255 (không còn warning). Thêm 3 test trong `test_render.py` (`filterwarnings("error")`): int32 giữ độ chính xác, float64 ngoài phạm vi float32, và khoảng `max − min` vượt phạm vi float64; cả 3 fail với code cũ, pass với code mới. `RENDER_VERSION` giữ nguyên 1: kết quả chỉ khác với int32/float64 có giá trị rất lớn (trước đó sai hoặc đen) và lệch tối đa một mức xám ở vài pixel biên; tile đã cache của loại dữ liệu đó (nếu có) vẫn là bản cũ cho đến khi xoá thư mục `cache/` của raster.
