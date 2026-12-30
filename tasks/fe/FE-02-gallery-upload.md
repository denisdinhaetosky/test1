# FE-02: Gallery + upload

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 40m |
| Phụ thuộc | FE-01, BE-03 |
| Spec | §3.1 |

## Mô tả

As a user, I want to upload TIFF files and see all uploaded rasters as thumbnails with basic info, so that I can pick one to explore.

## Phạm vi

**Làm:**
- `src/views/GalleryView.vue`: khu vực upload + danh sách raster.
- `src/components/UploadForm.vue`: chọn file và upload.
- `src/components/RasterCard.vue`: thumbnail, tên file, kích thước `W × H`, số band. FE-03 sẽ gắn hover vào thumbnail của component này.

**Không làm:**
- Hover preview → FE-03.
- Xoá raster, phân trang, tìm kiếm, kéo-thả (drag & drop).

## Yêu cầu kỹ thuật

- Input `type="file"`, `accept=".tif,.tiff"`, có `<label>`. Upload từng file một.
- Kiểm tra đuôi file phía client trước khi gửi (backend vẫn kiểm tra lại).
- Thông báo lỗi theo `ApiError.code`:

| Code | Thông báo |
|---|---|
| `INVALID_FILE_TYPE` | Chỉ hỗ trợ file .tif hoặc .tiff. |
| `INVALID_RASTER` | File không phải TIFF/GeoTIFF hợp lệ. |
| `FILE_TOO_LARGE` | File vượt quá giới hạn dung lượng. |
| `RASTER_TOO_LARGE` | Kích thước ảnh vượt quá giới hạn cho phép. |
| `UNSUPPORTED_RASTER` | Định dạng dữ liệu raster chưa được hỗ trợ. |
| Khác | Upload thất bại. Vui lòng thử lại. |

- Thumbnail: `<img :src="thumbnailUrl" :width="thumbnailWidth" :height="thumbnailHeight" :alt="filename">`, class `max-w-full h-auto`. Không dùng `object-fit` để tránh letterbox (FE-03 cần kích thước hiển thị đúng của ảnh).
- Không gọi API tile khi mở gallery (spec §3.1).
- Bố cục grid responsive bằng utility class Tailwind, ví dụ `grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`. Giao diện giữ đơn giản, không đầu tư style vượt mức cần thiết.

**Trạng thái:**

| Khu vực | Loading | Empty | Error | Success |
|---|---|---|---|---|
| Danh sách | "Đang tải…" | "Chưa có raster nào. Hãy upload file .tif/.tiff." | Thông báo lỗi + nút "Thử lại" | Grid các `RasterCard` |
| Upload | Nút bị disable, hiện "Đang upload và xử lý…" | — | Thông báo theo bảng trên | Item mới thêm vào đầu danh sách, xoá lỗi cũ |

## Acceptance Criteria

- [ ] AC1: Upload file hợp lệ → item mới xuất hiện đầu danh sách mà không cần reload trang.
- [ ] AC2: Mỗi item hiển thị thumbnail đúng tỷ lệ, tên file, `W × H`, số band.
- [ ] AC3: Mở gallery không phát sinh request tới `/tiles/`.
- [ ] AC4: File không hợp lệ hiển thị thông báo lỗi rõ ràng; UI không bị kẹt ở trạng thái loading.
- [ ] AC5: Có đủ trạng thái loading/empty/error/success cho danh sách và upload.
- [ ] AC6: Danh sách vẫn còn sau khi reload trang.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE02-01 | Manual | AC5 | Storage rỗng | Mở `/` | Thấy "Đang tải…" rồi thông báo empty |
| TC-FE02-02 | Manual | AC1, AC2 | — | Upload TIFF RGB 1000×700 | Item mới ở đầu; thumbnail 512×358 không méo; hiện `1000 × 700`, `3 bands` |
| TC-FE02-03 | Manual | AC3 | Có ≥ 2 raster | Mở DevTools Network, reload `/` | Chỉ có request `/api/rasters` và thumbnail; không có `/tiles/` |
| TC-FE02-04 | Manual | AC4 | — | Upload `a.png` (đổi accept sang All files), một file `.tif` hỏng | Thông báo "Chỉ hỗ trợ…" và "File không phải TIFF/GeoTIFF hợp lệ."; nút upload dùng lại được |
| TC-FE02-05 | Manual | AC5 | — | Upload file khoảng 100 MB | Nút disable + "Đang upload và xử lý…" trong khi chờ |
| TC-FE02-06 | Manual | AC5 | Dừng backend | Reload `/` | Thông báo lỗi + nút "Thử lại"; bật lại backend, bấm "Thử lại" → danh sách hiện ra |
| TC-FE02-07 | Manual | AC6 | Đã upload | Reload trang | Danh sách giữ nguyên |
| TC-FE02-08 | Manual | AC2 | Có raster | Kiểm tra ở viewport 1366×768 và 1920×1080 | Grid không vỡ, thumbnail không tràn khung |

## Ghi chú / Rủi ro

- Không có thanh tiến trình % upload (`fetch` không hỗ trợ upload progress). Chấp nhận cho MVP.

## Kết quả test

Ngày 2026-12-28. **Trạng thái: đạt.** Chạy ngày 2026-12-28 bằng script điều khiển Chrome thật (headless, viewport 1366×768, chuột mô phỏng bằng tọa độ), backend thật trong Docker. Đây là kiểm tra bằng script, chưa phải người dùng thao tác trực tiếp.

Đã chạy (không cần trình duyệt):
- `npm run test` → 3 file, 22 test pass (`uploadMessages.spec.ts` kiểm tra bảng thông báo lỗi và kiểm tra đuôi file).
- `npm run build` (gồm `vue-tsc` kiểm tra kiểu cả template) → pass, không warning.
- Gọi API qua proxy Vite (`localhost:5173/api/...`) với backend thật trong Docker: danh sách rỗng → `{"items":[]}`; upload TIFF RGB 1000×700 → 201, `bandCount=3`, thumbnail 512×358 (PNG đúng kích thước); upload `.png` → 400 `INVALID_FILE_TYPE`; file `.tif` hỏng → 400 `INVALID_RASTER`; danh sách giữ nguyên sau đó. Đã xoá dữ liệu test.
- `grep` trong `components/` và `views/`: không có chỗ nào gọi `tileUrl` hay `/tiles/` (bằng chứng cho AC3 ở mức code).

| ID | Kết quả |
|---|---|
| TC-FE02-01 | Pass | "Đang tải…" hiện trước (làm chậm API 1,2 s), sau đó là dòng "Chưa có raster nào…" |
| TC-FE02-02 | Pass | Item mới ở đầu; thumbnail 512×358 hiển thị 274×191,6 (đúng tỷ lệ); "1000 × 700", "3 bands" |
| TC-FE02-03 | Pass | Reload: 4 item, 0 request tới `/tiles/` |
| TC-FE02-04 | Pass | `corrupt.tif` → "File không phải TIFF/GeoTIFF hợp lệ."; `.png` → "Chỉ hỗ trợ file .tif hoặc .tiff." (chặn phía client, không gửi upload); nút chọn file dùng lại được |
| TC-FE02-05 | Pass | File 108 MB: input bị khóa và hiện "Đang upload và xử lý…", sau khi xong trạng thái mất, không có lỗi |
| TC-FE02-06 | Pass | Tắt backend, reload → "Không tải được danh sách raster." + nút "Thử lại"; bật lại và bấm → danh sách hiện đủ 5 item |
| TC-FE02-07 | Pass | Danh sách giữ nguyên sau reload (cùng lần chạy TC-FE02-03) |
| TC-FE02-08 | Pass | 1366×768 và 1920×1080: không tràn ngang, ảnh không vượt khung thẻ, 4 cột |

Ghi chú triển khai:
- Thông báo lỗi nằm ở `src/lib/uploadMessages.ts` (tách riêng để test được bằng Vitest). Mọi lỗi không có trong bảng (kể cả `NETWORK_ERROR`) hiện "Upload thất bại. Vui lòng thử lại."
- Trạng thái upload dùng `role="status"`, lỗi dùng `role="alert"`; input có `<label for>`; input bị `disabled` khi đang upload và được reset sau mỗi lần để chọn lại được cùng một file.
- `RasterCard` bọc `<img>` trong `div.relative.inline-block` để FE-03 gắn lớp highlight; ảnh không dùng `object-fit`.

Cập nhật sau nghiệm thu lần 2 (2026-12-30): raster vừa upload có thể không hiện trong gallery khi danh sách đang báo lỗi (khối lỗi thay cho lưới) hoặc khi lần tải danh sách đầu trả về sau lúc upload xong (kết quả cũ ghi đè). Đã sửa trong `GalleryView.vue`: chỉ phản hồi của lần tải danh sách mới nhất được áp dụng, và nếu upload xong khi danh sách đang tải hoặc đang lỗi thì tải lại danh sách (upload đã lưu nên có trong kết quả); ngược lại raster mới vẫn được thêm lên đầu như trước. Kiểm tra trên Chrome thật bằng cách chặn request `GET /api/rasters`: (E1) request đầu bị huỷ → khối lỗi hiện, upload một file → card hiện và khối lỗi biến mất; (E2) request đầu bị giữ, upload xong, rồi trả về danh sách cũ rỗng → gallery vẫn hiện đủ raster. Cả hai pass; với `GalleryView.vue` bản cũ cả hai fail (khối lỗi còn nguyên; gallery rỗng). Không có test Vitest vì môi trường test không có DOM.
