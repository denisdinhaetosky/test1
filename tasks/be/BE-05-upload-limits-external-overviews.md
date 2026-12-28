# BE-05: Giới hạn upload 5 GB, bỏ giới hạn pixel, tạo overview ngoài (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 75m |
| Phụ thuộc | SH-02 |
| Spec | `map-viewer-upgrade-spec.md` §6.1, §6.2, §11, §16 #2, #5 |

## Mô tả

As a user uploading large satellite images, I want files up to 5 GB of any pixel size to be accepted and to get overviews built automatically, so that big rasters can be uploaded and later shown on the map at low zoom without reading the whole file for every tile.

Bối cảnh:
- CR-02 đặt giới hạn 750 MB và 50 000 px mỗi chiều. CR-04 nâng lên 5 GB và bỏ giới hạn pixel (spec §16 #2).
- Map Viewer dùng `minZoom = 0` (spec §16 #5). Ở zoom thấp, mỗi tile phủ cả raster. Nếu file không có overview, GDAL phải đọc gần hết file cho mỗi tile. Mẫu `large_rgb_6000x6000_about_100MB.tif` không có overview. Overview ngoài (`.ovr`) giải quyết việc này mà không sửa file gốc.
- Thumbnail cũng đọc cả raster ở độ phân giải thấp, nên tạo overview **trước** thumbnail giúp bù lại một phần thời gian upload.

## Phạm vi

**Làm:**
1. `backend/app/config.py`: `MAX_UPLOAD_BYTES` mặc định `5 * 1024**3`; `MAX_RASTER_DIMENSION` mặc định `0` (= không giới hạn).
2. `backend/app/services/raster.py` (`open_raster`): chỉ kiểm tra kích thước khi `max_raster_dimension > 0`.
3. Module mới `backend/app/services/overview.py`: tạo overview ngoài khi cần.
4. `backend/app/services/upload.py`: gọi bước tạo overview sau khi kiểm tra file và trước khi trích metadata và tạo thumbnail; ghi `overviewsExternal` vào metadata.
5. Cập nhật test liên quan và `docs/api-contract.md` (`RASTER_TOO_LARGE` chỉ xảy ra khi bật env).

**Không làm:**
- Frontend: hằng số giới hạn, thông báo, thanh tiến độ (FE-09).
- Chuyển file sang COG, tạo overview bên trong file gốc, sửa file gốc.
- Tạo overview cho raster đã upload trước đó. Raster cũ dùng như hiện tại (spec §16 #10). Nếu cần, có thể upload lại.
- Background job, upload chia phần.
- README (INT-02).

## Yêu cầu kỹ thuật

**Config:**
- `max_upload_bytes`: `_int_env("MAX_UPLOAD_BYTES", 5 * 1024 * 1024 * 1024)`.
- `max_raster_dimension`: `_int_env("MAX_RASTER_DIMENSION", 0)`. Comment: `0` nghĩa là không giới hạn.
- File đúng bằng giới hạn vẫn được chấp nhận, như hiện tại.

**Overview (`overview.py`):**

```python
OVERVIEW_MIN_SIDE = 1024   # chỉ tạo khi cạnh dài hơn giá trị này
OVERVIEW_TARGET_SIDE = 256 # dừng khi cạnh dài của mức nhỏ nhất < 256 (1 tile bản đồ)

def overview_factors(width: int, height: int) -> list[int]:
    """[2, 4, 8, ...]: nhân đôi và thêm vào danh sách, dừng sau factor đầu tiên làm max(width, height) / factor < 256.
    Rỗng nếu max(width, height) <= OVERVIEW_MIN_SIDE."""

def ensure_external_overviews(path: Path, render_mode: str) -> bool:
    """Tạo path.ovr nếu file chưa có overview và đủ lớn. Trả True nếu đã tạo."""
```

- Điều kiện tạo: `src.overviews(1)` rỗng và `max(width, height) > OVERVIEW_MIN_SIDE`.
- Resampling: `Resampling.nearest` cho `palette`, `Resampling.average` cho các mode còn lại (cùng quy tắc với `read_data`).
- Mở file ở chế độ chỉ đọc rồi gọi `build_overviews`: GDAL ghi overview ra file ngoài `original.tif.ovr`, file gốc không đổi. **Phải xác minh** bằng test (sha256 của file gốc không đổi và có file `.ovr`). Nếu rasterio không tạo `.ovr` ở chế độ chỉ đọc, dùng cách tương đương (ví dụ `GDAL` `BuildOverviews` qua `rasterio.Env`) và ghi lại cách đã dùng.
- Tùy chọn GDAL trong `rasterio.Env`: `COMPRESS_OVERVIEW=DEFLATE`, `BIGTIFF_OVERVIEW=IF_SAFER` (overview của file 5 GB có thể > 4 GB), `GDAL_TIFF_OVR_BLOCKSIZE=512`.
- Lỗi khi tạo overview: log warning (không kèm đường dẫn nội bộ trong response), xóa file `.ovr` dở dang, và **tiếp tục** upload không có overview. Không làm hỏng cả lần upload chỉ vì overview.
- Raster bị xóa khi upload lỗi: `storage.delete_raster` xóa cả thư mục, nên `.ovr` cũng bị xóa.

**Thứ tự trong `process_upload`:**
1. Kiểm tra đuôi file → lưu file gốc (giới hạn byte).
2. `open_raster` (kiểm tra driver, dtype, kích thước nếu bật) → `choose_render` để biết mode → đóng dataset.
3. `ensure_external_overviews(original, spec.mode)`.
4. Mở lại → `extract_metadata` (giờ `overviews` có giá trị) → `build_thumbnail`.
5. Metadata thêm `"overviewsExternal": bool`. Ghi metadata **cuối cùng**, như hiện tại.

**Đĩa tạm khi upload:** Starlette ghi file upload vào thư mục tạm của hệ thống (`/tmp` trong container), rồi `_save_original` copy sang `storage/`. Một file 5 GB vì vậy tạm chiếm khoảng 10 GB, cộng thêm `.ovr` (khoảng 1/3 dung lượng không nén nếu dữ liệu nén kém). Ghi việc này vào "Ghi chú / Rủi ro" để INT-02 đưa vào README. Không đổi `TMPDIR` mặc định trong task này.

**Giới hạn 413:** file lớn hơn giới hạn vẫn bị nhận hết rồi mới trả 413 (hành vi cũ). Frontend chặn trước (FE-09).

## Acceptance Criteria

- [ ] AC1: Mặc định `MAX_UPLOAD_BYTES` = 5 368 709 120 byte; vẫn cấu hình được bằng env.
- [ ] AC2: Mặc định không giới hạn pixel; đặt `MAX_RASTER_DIMENSION` > 0 thì vẫn trả 413 `RASTER_TOO_LARGE` như trước.
- [ ] AC3: Raster không có overview và cạnh dài > 1024 px → sau upload có `original.tif.ovr`, `overviews` trong metadata không rỗng, `overviewsExternal = true`, file gốc giữ nguyên byte.
- [ ] AC4: Raster đã có overview bên trong, hoặc cạnh dài ≤ 1024 px → không tạo `.ovr`, `overviewsExternal = false`.
- [ ] AC5: Raster palette dùng `nearest` khi tạo overview (giá trị overview vẫn nằm trong bảng màu).
- [ ] AC6: Lỗi khi tạo overview không làm hỏng upload: upload vẫn 201, không có `.ovr` dở dang, có log warning.
- [ ] AC7: Upload lỗi ở bước sau (ví dụ thumbnail) → cả thư mục raster bị xóa, kể cả `.ovr`.
- [ ] AC8: Thumbnail và tile legacy của raster có `.ovr` vẫn đúng như trước (test cũ pass).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE05-01 | Auto | AC1 | Không đặt env | `get_settings()` | `max_upload_bytes == 5 * 1024**3`, `max_raster_dimension == 0` |
| TC-BE05-02 | Auto | AC2 | Env `MAX_RASTER_DIMENSION=500`, file 1000×700 | Upload | 413 `RASTER_TOO_LARGE` |
| TC-BE05-03 | Auto | AC2 | Không đặt env, fixture 1000×700 | Upload | 201 (không còn giới hạn 50 000 mặc định) |
| TC-BE05-04 | Auto | AC3 | Fixture mới 2048×2048 RGB striped, không overview | Upload; đọc thư mục raster | Có `original.tif.ovr`; `overviews` = `[2, 4, 8, 16]`; `overviewsExternal: true`; sha256 file gốc bằng file nguồn |
| TC-BE05-05 | Auto | AC4 | `geotiff_rgb_tif` (đã có overview) và `small_tif` (300×200) | Upload từng file | Không có `.ovr`; `overviewsExternal: false` |
| TC-BE05-06 | Auto | AC5 | Fixture palette > 1024 px | Upload; đọc overview mức 1 | Mọi giá trị thuộc bảng màu |
| TC-BE05-07 | Auto | AC6 | Patch `build_overviews` ném lỗi | Upload | 201; không có `.ovr`; caplog có warning |
| TC-BE05-08 | Auto | AC7 | Patch `build_thumbnail` ném lỗi sau khi đã tạo `.ovr` | Upload | 422 `UNSUPPORTED_RASTER`; thư mục raster không còn |
| TC-BE05-09 | Auto | — | — | `overview_factors(6000, 6000)`, `(1024, 1024)`, `(1025, 300)`, `(2048, 2048)` | `[2, 4, 8, 16, 32]`, `[]`, `[2, 4, 8]`, `[2, 4, 8, 16]` (mức nhỏ nhất < 256) |
| TC-BE05-10 | Auto | AC8 | — | `docker compose run --rm backend pytest -q` | Toàn bộ test cũ pass |
| TC-BE05-11 | Manual | AC1, AC3 | Sinh file ≥ 2 GB trong container (ví dụ 30 000 × 30 000 RGB không nén, không overview) | Upload bằng `curl` tới backend; đo thời gian, dung lượng `/tmp` và `storage` lúc cao nhất | 201; có `.ovr`; ghi thời gian upload, tạo overview, thumbnail và dung lượng đĩa vào "Kết quả test". Nếu máy không đủ đĩa, ghi lại và thử với file nhỏ hơn |

## Ghi chú / Rủi ro

- Tạo overview làm upload lâu hơn. Đo ở TC-BE05-11. Frontend hiện trạng thái "Đang xử lý…" trong lúc này (FE-09).
- Bỏ giới hạn pixel: một TIFF nén mạnh có thể khai báo kích thước rất lớn, khiến tạo overview và thumbnail mất nhiều phút CPU. Người dùng đã chấp nhận cho demo; bật lại bằng `MAX_RASTER_DIMENSION` khi cần.
- Đĩa tạm gấp khoảng 2 lần file, cộng `.ovr` (xem Yêu cầu kỹ thuật).
- Nếu sau này cho phép thay file cùng ID thì phải tạo lại `.ovr`. Hiện tại dataset immutable (spec §11).

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
