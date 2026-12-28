# BE-03: Thumbnail + API upload/list/get

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 45m |
| Phụ thuộc | BE-02 |
| Spec | §3.1, §5, §6.1, §6.2, §7.1 |

## Mô tả

As a user, I want to upload a TIFF/GeoTIFF and immediately get its metadata and thumbnail, so that it appears in the gallery.

## Phạm vi

**Làm:**
- `app/services/thumbnail.py`: tạo thumbnail PNG + render settings từ raster.
- `app/services/upload.py`: luồng upload (lưu file → kiểm tra → metadata → thumbnail → lưu metadata), dọn dẹp khi lỗi.
- `app/api/rasters.py`: `POST /api/rasters`, `GET /api/rasters`, `GET /api/rasters/{id}`, `GET /api/rasters/{id}/thumbnail.png`.
- Exception handlers trong `app/main.py`: `AppError` → JSON `{detail, code}`; `RequestValidationError` → `INVALID_REQUEST` 422; lỗi khác → `INTERNAL_ERROR` 500 (log server-side, không trả stack trace).

**Không làm:**
- Tile endpoint → BE-04.
- API xoá raster (ngoài phạm vi; ghi vào README ở INT-01).

## Yêu cầu kỹ thuật

**Luồng upload (`POST /api/rasters`, multipart field `file`):**
1. Kiểm tra đuôi tên file (không phân biệt hoa thường) là `.tif`/`.tiff`, nếu không → `INVALID_FILE_TYPE`.
2. Tạo ID mới. Copy `UploadFile.file` theo chunk 1 MiB vào `original.tif.part`, đếm byte. Vượt `MAX_UPLOAD_BYTES` → dừng, `FILE_TOO_LARGE`.
3. Đổi tên thành `original.tif` (nội dung giữ nguyên byte-by-byte).
4. `open_raster` → `extract_metadata` → `choose_render`.
5. Đọc mảng toàn ảnh với `fit_size(width, height, THUMBNAIL_MAX_SIZE)` → `compute_stretch` → `to_png` → ghi `thumbnail.png` (atomic).
6. Ghép `RasterMetadata` đầy đủ (SH-01): thêm `id`, `filename` (chỉ basename), `sizeBytes`, `createdAt` (UTC ISO 8601), `tileSize`, `tileColumns = ceil(width / tileSize)`, `tileRows`, `outputSizes`, `render` (`version`, `mode`, `bands`, `stretch`), `thumbnailUrl`, `thumbnailWidth`, `thumbnailHeight`. Ghi `metadata.json` (atomic) **sau cùng**.
7. Trả 201 + metadata.
- Bất kỳ lỗi nào ở bước 2–6 → `delete_raster(id)` rồi trả lỗi. Không để lại thư mục dở.
- Handler dùng `def` (sync) để FastAPI chạy trong threadpool, không block event loop.
- Ghi chú: `UploadFile` của Starlette đã spool file lớn xuống đĩa tạm, nên RAM không bị chiếm hết; giới hạn dung lượng được kiểm tra trong lúc copy.

**`GET /api/rasters`:** `{"items": list_metadata()}`.

**`GET /api/rasters/{id}`:** ID sai định dạng hoặc không có metadata → `RASTER_NOT_FOUND` 404.

**`GET /api/rasters/{id}/thumbnail.png`:** `FileResponse`, `media_type="image/png"`, header `Cache-Control: public, max-age=86400`, có `ETag`. Không có → 404.

## Acceptance Criteria

- [ ] AC1: Upload TIFF RGB không CRS và GeoTIFF có CRS đều trả 201 + metadata đúng contract.
- [ ] AC2: `original.tif` giống hệt file upload (so SHA-256); `metadata.json`, `thumbnail.png` tồn tại.
- [ ] AC3: Thumbnail có cạnh dài nhất ≤ 512 px, đúng tỷ lệ, không phóng to ảnh nhỏ.
- [ ] AC4: Các lỗi upload trả đúng code/HTTP theo contract và **không để lại thư mục** trong storage.
- [ ] AC5: `GET /api/rasters` trả danh sách mới nhất trước; `GET /api/rasters/{id}` trả metadata hoặc 404.
- [ ] AC6: Thumbnail endpoint trả `image/png`, có `Cache-Control` và `ETag`.
- [ ] AC7: Response lỗi luôn có dạng `{detail, code}`, không chứa stack trace hoặc đường dẫn nội bộ.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE03-01 | Auto | AC1 | `rgb_nocrs_tif` | POST upload | 201; `crs=null`, `tileColumns=2`, `tileRows=2`, `render.mode=rgb` |
| TC-BE03-02 | Auto | AC1 | `geotiff_rgb_tif` | POST upload | 201; `crs="EPSG:4326"`, `tileColumns=2`, `tileRows=2` |
| TC-BE03-03 | Auto | AC2 | Sau TC-BE03-01 | So SHA-256 `original.tif` với file nguồn; kiểm tra file tồn tại | Hash bằng nhau; có `metadata.json`, `thumbnail.png` |
| TC-BE03-04 | Auto | AC4 | File `a.png` | POST upload | 400 `INVALID_FILE_TYPE`; storage rỗng |
| TC-BE03-05 | Auto | AC4 | `corrupt_tif`, `png_as_tif` | POST upload | 400 `INVALID_RASTER`; storage rỗng |
| TC-BE03-06 | Auto | AC4 | `MAX_UPLOAD_BYTES=1000`, `rgb_nocrs_tif` | POST upload | 413 `FILE_TOO_LARGE`; storage rỗng |
| TC-BE03-07 | Auto | AC4, AC7 | `complex_tif`; request không có field `file` | POST upload | 422 `UNSUPPORTED_RASTER`; 422 `INVALID_REQUEST`; storage rỗng; body chỉ có `detail`, `code` |
| TC-BE03-08 | Auto | AC3 | `rgb_nocrs_tif` (1000×700), `small_tif` (300×200) | Upload, mở thumbnail bằng Pillow | `512×358`; `300×200` |
| TC-BE03-09 | Auto | AC5 | Upload 2 file lần lượt | `GET /api/rasters` | 2 item, file sau đứng đầu |
| TC-BE03-10 | Auto | AC5 | — | `GET /api/rasters/<uuid không tồn tại>`, `GET /api/rasters/abc` | 404 `RASTER_NOT_FOUND` cả hai |
| TC-BE03-11 | Auto | AC6 | Sau upload | `GET thumbnailUrl` | 200, `content-type: image/png`, có `cache-control`, `etag` |
| TC-BE03-12 | Manual | AC1 | Backend chạy trong Docker | `curl -F file=@sample.tif localhost:8000/api/rasters` với một GeoTIFF thật | 201, thumbnail mở được trong trình duyệt |

## Ghi chú / Rủi ro

- Upload chạy đồng bộ gồm cả tạo thumbnail: file lớn không có overview sẽ chậm. Ghi vào README (INT-01).

## Kết quả test

Ngày 2026-12-28. `docker compose run --rm backend pytest -q` → 69 passed, không warning. Test của BE-03 nằm trong `tests/test_api_rasters.py`.

| ID | Kết quả | Test |
|---|---|---|
| TC-BE03-01 | Pass | `test_upload_rgb_without_crs` (kiểm tra đủ 22 key theo contract) |
| TC-BE03-02 | Pass | `test_upload_geotiff` |
| TC-BE03-03 | Pass | `test_original_is_kept_byte_for_byte` |
| TC-BE03-04 | Pass | `test_wrong_extension_rejected` |
| TC-BE03-05 | Pass | `test_invalid_raster_rejected` (corrupt, png đổi đuôi) |
| TC-BE03-06 | Pass | `test_file_too_large` |
| TC-BE03-07 | Pass | `test_unsupported_raster_and_missing_field` |
| TC-BE03-08 | Pass | `test_thumbnail_size_keeps_ratio_and_never_upscales` (512×358; 300×200) |
| TC-BE03-09 | Pass | `test_list_newest_first` |
| TC-BE03-10 | Pass | `test_unknown_raster_is_404` |
| TC-BE03-11 | Pass | `test_thumbnail_headers_and_304` |
| TC-BE03-12 | Pass (manual) | Xem bên dưới |

Test bổ sung: `RASTER_TOO_LARGE` qua API, lỗi render khi upload → xoá thư mục + `UNSUPPORTED_RASTER`, tên file chỉ lấy basename và chấp nhận `.TIF`, 404 `NOT_FOUND` cho đường dẫn lạ, 405 `METHOD_NOT_ALLOWED`, lỗi 500 không lộ chi tiết nội bộ, path traversal không khớp route nào.

**TC-BE03-12 (manual, backend chạy trong Docker):** GeoTIFF sinh bằng script, 3 band uint16, 2048×1536, EPSG:32648, 18,9 MB.
- `curl -F file=@... localhost:8000/api/rasters` → 201; `tileColumns=4`, `tileRows=3`, `render.mode=rgb`, stretch tính theo từng band.
- `GET thumbnailUrl` → 200 `image/png` 512×384, có `cache-control` và `etag`.
- Upload `.txt` → 400 `INVALID_FILE_TYPE`; file `.tif` giả → 400 `INVALID_RASTER`; body chỉ có `detail`, `code`.
- `docker compose restart backend` → danh sách và thumbnail vẫn còn. Đã xoá dữ liệu test sau đó.

Ghi chú triển khai:
- `createdAt` có độ chính xác mili giây (không phải giây) để thứ tự "mới nhất trước" ổn định khi upload liên tiếp. Đã cập nhật `docs/api-contract.md`.
- `FileResponse` của Starlette chỉ gửi `ETag`, không tự trả 304. `app/api/responses.py::png_file_response` xử lý `If-None-Match` (304) và dùng chung cho BE-04.
- Handler lỗi trong `app/main.py`: `AppError`, `RequestValidationError` → `INVALID_REQUEST`, 404 → `NOT_FOUND`, 405 → `METHOD_NOT_ALLOWED`, 4xx khác → `INVALID_REQUEST`, còn lại → `INTERNAL_ERROR` (log phía server).
- Starlette nhận toàn bộ multipart vào file tạm trước khi handler chạy, nên file vượt giới hạn vẫn được nhận hết rồi mới trả 413. Đã ghi vào danh sách giới hạn cho README (INT-01).
