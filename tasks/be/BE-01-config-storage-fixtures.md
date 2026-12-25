# BE-01: Config, storage service, test fixtures

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Backend |
| Ước lượng | 30m |
| Phụ thuộc | SH-01 |
| Spec | §4.2, §6.1, §6.2 |

## Mô tả

As a backend developer, I want central configuration, a storage service that owns all filesystem paths and safe writes, and reusable synthetic TIFF fixtures, so that later services do not hard-code paths or values and can be tested reliably.

## Phạm vi

**Làm:**
- `app/config.py`: đọc settings từ env, có giá trị mặc định.
- `app/services/storage.py`: quản lý đường dẫn theo raster ID, ghi file atomic, đọc/ghi `metadata.json`, liệt kê raster, xoá thư mục raster.
- `tests/conftest.py`: fixture sinh TIFF tổng hợp + fixture `settings`/`storage` dùng `tmp_path`.

**Không làm:**
- Đọc raster, render → BE-02.
- Endpoint → BE-03, BE-04.

## Yêu cầu kỹ thuật

**Config (env → mặc định):**

| Env | Mặc định |
|---|---|
| `STORAGE_DIR` | `./storage` |
| `TILE_SIZE` | `512` |
| `THUMBNAIL_MAX_SIZE` | `512` |
| `TILE_OUTPUT_SIZES` | `128,512` |
| `MAX_UPLOAD_BYTES` | `1073741824` (1 GB) |
| `MAX_RASTER_DIMENSION` | `50000` |
| `FRONTEND_DIST_DIR` | rỗng (INT-01 dùng) |

- Dùng `dataclass` + `os.environ` (không thêm dependency `pydantic-settings`). Cung cấp `get_settings()` để override trong test.

**Storage service:**
- `new_id() -> str`: UUID4.
- `is_valid_id(id) -> bool`: đúng định dạng UUID. Mọi hàm nhận ID phải kiểm tra trước khi ghép path (chống path traversal).
- `raster_dir(id)`, `original_path(id)`, `metadata_path(id)`, `thumbnail_path(id)`, `tile_path(id, render_version, x, y, size)` → `storage/{id}/cache/tiles/v{ver}/{x}_{y}/{size}.png`.
- `write_bytes_atomic(path, data)`: ghi vào file tạm cùng thư mục rồi `os.replace`. Nếu `os.replace` lỗi `PermissionError` (Windows) và file đích đã tồn tại → bỏ qua, coi như thành công.
- `save_metadata(id, dict)` (atomic), `load_metadata(id) -> dict | None`.
- `list_metadata() -> list[dict]`: duyệt thư mục con có `metadata.json` hợp lệ, sắp xếp `createdAt` giảm dần. Bỏ qua thư mục thiếu hoặc hỏng metadata.
- `delete_raster(id)`: xoá cả thư mục (dùng khi upload lỗi).

**Fixtures (`tests/conftest.py`)** — sinh bằng rasterio vào `tmp_path`, không commit file nhị phân. Pattern phải xác định được để test so pixel:

| Fixture | Mô tả |
|---|---|
| `rgb_nocrs_tif` | 3 band uint8, 1000×700, colorinterp RGB, không CRS. Mỗi tile 512 tô một màu riêng theo (x, y) |
| `geotiff_rgb_tif` | 3 band uint8, 1024×1024, EPSG:4326 + transform, tiled 256, có overview [2, 4] |
| `gray_uint16_nodata_tif` | 1 band uint16, 1000×700, `nodata=0`; dải giá trị 1000–5000 dạng gradient, một vùng 100×100 = 0 |
| `multiband_undefined_tif` | 4 band uint16, colorinterp undefined |
| `rgba_tif` | 4 band uint8, colorinterp RGBA, nửa trái alpha = 0 |
| `palette_tif` | 1 band uint8 có colormap 4 màu |
| `small_tif` | 1 band uint8, 300×200 |
| `complex_tif` | 1 band complex64 |
| `corrupt_tif` | bytes ngẫu nhiên, đuôi `.tif` |
| `png_as_tif` | ảnh PNG hợp lệ đổi tên thành `.tif` |

## Acceptance Criteria

- [ ] AC1: Settings đọc được từ env, có mặc định đúng bảng trên; `TILE_OUTPUT_SIZES` parse thành `[128, 512]`.
- [ ] AC2: Hàm storage từ chối ID không phải UUID (ví dụ `../etc`) — không tạo hay đọc file ngoài `STORAGE_DIR`.
- [ ] AC3: `write_bytes_atomic` không để lại file tạm sau khi ghi; file đích có nội dung đầy đủ.
- [ ] AC4: `list_metadata` trả đúng thứ tự `createdAt` giảm dần, bỏ qua thư mục có metadata hỏng.
- [ ] AC5: Tất cả fixture sinh được và mở lại được bằng rasterio (trừ `corrupt_tif`, `png_as_tif` dùng cho test lỗi).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE01-01 | Auto | AC1 | Set env `TILE_OUTPUT_SIZES=64,256` | `get_settings()` | `tile_output_sizes == [64, 256]`; không set → `[128, 512]` |
| TC-BE01-02 | Auto | AC2 | — | `is_valid_id("../etc")`, `load_metadata("../etc")` | `False`; `load_metadata` trả `None` hoặc raise lỗi validation, không đọc file |
| TC-BE01-03 | Auto | AC3 | — | `write_bytes_atomic(p, b"abc")` | File `p` = `b"abc"`; thư mục không còn file tạm |
| TC-BE01-04 | Auto | AC4 | 3 thư mục metadata với `createdAt` khác nhau + 1 thư mục metadata JSON hỏng | `list_metadata()` | Trả 3 item, mới nhất trước |
| TC-BE01-05 | Auto | AC5 | — | Mở từng fixture hợp lệ bằng `rasterio.open` | Đúng width/height/count/dtype/colorinterp như bảng |
| TC-BE01-06 | Auto | AC2 | ID hợp lệ | `tile_path(id, 1, 3, 2, 128)` | `storage/{id}/cache/tiles/v1/3_2/128.png` |

## Ghi chú / Rủi ro

- Fixture tile màu theo (x, y) là nền cho test window ở BE-04; giữ hàm tính màu trong conftest để test dùng lại.

## Kết quả test

Ngày 2026-12-25. `docker compose run --rm backend pytest -q` → 17 passed, không warning.

| ID | Kết quả | Test |
|---|---|---|
| TC-BE01-01 | Pass | `test_settings_defaults_and_env_override` |
| TC-BE01-02 | Pass | `test_invalid_id_is_rejected` |
| TC-BE01-03 | Pass | `test_write_bytes_atomic_leaves_no_temp_file` |
| TC-BE01-04 | Pass | `test_list_metadata_sorted_and_skips_broken` |
| TC-BE01-05 | Pass | `test_fixtures_open_with_expected_properties`, `test_fixture_details` |
| TC-BE01-06 | Pass | `test_tile_path_layout` |

Ghi chú triển khai:
- Các hàm đường dẫn và metadata nằm trong class `Storage(root)` (`app/services/storage.py`); `new_id`, `is_valid_id`, `write_bytes_atomic` là hàm cấp module.
- `multiband_undefined_tif`: GDAL luôn trả colorinterp `gray` cho band 1 của GTiff MINISBLACK, band 2–4 là `undefined`. Fixture vẫn đúng mục đích (nhiều band, không có R/G/B → `fallback-gray` ở BE-02).
- Fixture TIFF dùng scope `session` để sinh một lần cho cả bộ test.
