# FE-09: Upload raster và GeoJSON có thanh tiến độ và nút Hủy (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 90m |
| Phụ thuộc | FE-08, BE-05, BE-08 |
| Spec | `map-viewer-upgrade-spec.md` §5.2, §8, §13 mục 9, 14, §16 #2, #3, #13 |

## Mô tả

As a user uploading a large GeoTIFF or a GeoJSON from the Map Viewer, I want to see how much of the file has been sent, know when the server is processing it, and be able to cancel, so that I am not left waiting without feedback on a 5 GB upload.

Bối cảnh:
- Giới hạn mới: raster 5 GB (BE-05), GeoJSON 50 MB (BE-08). CR-02 chỉ có giới hạn 750 MB và không có thanh tiến độ.
- `uploadRaster` hiện dùng `fetch` (`frontend/src/lib/api.ts`). `fetch` không báo được tiến độ gửi, nên cần `XMLHttpRequest` với `upload.onprogress`.
- Server không báo tiến độ xử lý (tạo overview, thumbnail, metadata) và spec không cho background job, nên giai đoạn 2 chỉ hiện trạng thái không có % (spec §16 #3).
- Legacy (`UploadForm.vue` trong gallery) giữ cách upload cũ; chỉ hằng số giới hạn dùng chung thay đổi.

## Phạm vi

**Làm:**
1. `frontend/src/lib/config.ts`: `MAX_UPLOAD_BYTES = 5 * 1024 ** 3` (khớp BE-05), `MAX_VECTOR_UPLOAD_BYTES = 50 * 1024 ** 2` (khớp BE-08). Comment giữ quy tắc cũ: phải khớp mặc định backend.
2. `frontend/src/lib/uploadMessages.ts`:
   - Hiển thị dung lượng theo đơn vị phù hợp (`5 GB`, `50 MB`) thay vì luôn MB, nên ghi chú legacy cũng thành "tối đa 5 GB".
   - Thêm thông báo tiếng Việt cho mã lỗi vector (`INVALID_GEOJSON`, `UNSUPPORTED_GEOJSON`, `EMPTY_GEOJSON`, `GEOJSON_TOO_COMPLEX`) và `NETWORK_ERROR`.
   - Hàm nhận dạng loại file theo đuôi: `.tif`/`.tiff` → raster, `.geojson`/`.json` → vector, còn lại → không hỗ trợ.
3. Module mới `frontend/src/lib/uploadRequest.ts`: `uploadWithProgress<T>(url, file, { onProgress, signal })` dùng XHR.
4. Module thuần `frontend/src/lib/uploadProgress.ts`: tính %, định dạng byte, xác định giai đoạn.
5. Component mới `frontend/src/components/MapUploadPanel.vue` (gồm thanh tiến độ, có thể tách `UploadProgressBar.vue`): một ô chọn file nhận cả raster và GeoJSON, phát sự kiện `uploaded` với `{ kind: 'raster' | 'vector', metadata }`.
6. API client: `uploadRasterWithProgress`, `uploadVectorWithProgress`, kiểu `VectorMetadata` và các field mới của `RasterMetadata` (`mapDisplayable`, `mapReason`, `map`, `geographicBounds`...).
7. Gắn `MapUploadPanel` vào vùng "Upload" của `MapView` (FE-08). Việc thêm lên map sau khi upload thuộc FE-11.
8. Kiểm tra giới hạn timeout của Vite dev proxy với upload lớn, sửa `vite.config.ts` nếu cần.

**Không làm:**
- % cho giai đoạn xử lý ở server, background job, upload chia phần, upload nhiều file cùng lúc, kéo thả.
- Đổi `UploadForm.vue` legacy sang XHR.
- Endpoint cấu hình giới hạn (giữ quyết định CR-02: ghi cứng ở frontend).

## Yêu cầu kỹ thuật

**`uploadWithProgress`:**
- `FormData` field `file`, `POST`.
- `xhr.upload.onprogress` → `onProgress({ loaded, total })`. `xhr.upload.onload` (đã gửi xong byte) → `onProgress` với giai đoạn `processing`.
- `xhr.onload`: status 2xx → `JSON.parse(responseText)`; status ≥ 400 → `ApiError(status, code, detail)`, đọc `code`/`detail` giống hàm `send` hiện có (body không phải JSON → `INTERNAL_ERROR` và câu mặc định).
- `xhr.onerror` → `ApiError(0, 'NETWORK_ERROR', ...)`.
- `signal` abort → `xhr.abort()` → reject `DOMException('Aborted', 'AbortError')`.
- Cho phép inject factory XHR để test bằng Vitest (Node không có XHR).

**Giai đoạn và trạng thái hiển thị:**

| Trạng thái | Hiển thị |
|---|---|
| `idle` | Ô chọn file + ghi chú: "GeoTIFF (.tif, .tiff) tối đa 5 GB, GeoJSON (.geojson, .json) tối đa 50 MB. File lớn cần thêm thời gian xử lý." |
| `uploading` | Tên file, thanh % thật, chữ "Đang tải lên 1,2 GB / 5,0 GB (24%)", nút "Hủy" |
| `processing` | Thanh chạy liên tục không có %, chữ "Đang xử lý trên máy chủ…", nút "Hủy" |
| `success` | "Đã tải lên {tên file}" (FE-11 thêm phần "đã thêm vào bản đồ" hoặc lý do không thêm được) |
| `error` | Thông báo theo mã lỗi (tiếng Việt), ô chọn file dùng lại được |
| `canceled` | "Đã hủy tải lên" |

- Kiểm tra trước khi gửi, theo thứ tự: loại file → dung lượng theo loại. File đúng bằng giới hạn được chấp nhận.
- Trong lúc upload: ô chọn file bị tắt; chỉ một upload tại một thời điểm.
- Hủy ở giai đoạn `processing`: trình duyệt ngắt kết nối nhưng server vẫn có thể xử lý xong và lưu dataset. Thông báo: "Đã hủy. Nếu máy chủ đã nhận đủ file, dataset vẫn có thể xuất hiện trong danh sách."
- Unmount component khi đang upload → abort.
- % làm tròn xuống số nguyên; `total = 0` hoặc không biết → hiện byte đã gửi, không hiện %.
- Định dạng số theo kiểu Việt Nam (dấu phẩy thập phân), dùng `Intl.NumberFormat('vi-VN')`.

**Truy cập:**
- Thanh tiến độ: `role="progressbar"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-valuenow` khi biết %; giai đoạn `processing` bỏ `aria-valuenow` (indeterminate) và có `aria-valuetext`.
- Dòng trạng thái trong vùng `aria-live="polite"`; lỗi dùng `role="alert"`.
- Ô chọn file có `<label>` và `aria-describedby` trỏ tới ghi chú. Nút Hủy dùng được bằng bàn phím.

**Timeout khi chạy qua Vite dev:** CR-02 đã ghi nhận Node có giới hạn thời gian nhận request 5 phút (`server.requestTimeout`). Upload chậm qua Vite dev có thể bị ngắt.
- Đo bằng file lớn (TC-FE09-08).
- Nếu bị ngắt: tắt giới hạn này cho dev server bằng plugin nhỏ trong `vite.config.ts` (`configureServer(server) { server.httpServer && (server.httpServer.requestTimeout = 0) }`) và đặt `proxy['/api']` dạng object có `timeout: 0` và `proxyTimeout: 0`. Ghi lại cách đã làm.
- Bản demo gọi thẳng FastAPI nên không bị ảnh hưởng.

## Acceptance Criteria

- [x] AC1: Chọn GeoTIFF → thanh % tăng dần trong lúc gửi, chuyển sang "Đang xử lý…" khi gửi xong, kết thúc ở `success` với metadata raster.
- [x] AC2: Chọn GeoJSON → upload tới `/api/vectors`, kết thúc ở `success` với metadata vector.
- [x] AC3: Đuôi file không hỗ trợ hoặc vượt giới hạn theo loại → báo lỗi ngay, không gửi request.
- [x] AC4: Lỗi từ server (ví dụ `INVALID_GEOJSON`, `UNSUPPORTED_GEOJSON`, `EMPTY_GEOJSON`, `INVALID_RASTER`, `FILE_TOO_LARGE`) → thông báo tiếng Việt đúng mã; lỗi mạng → thông báo riêng.
- [x] AC5: Bấm Hủy khi đang gửi → request bị hủy, trạng thái `canceled`, chọn file mới được ngay.
- [x] AC6: Ghi chú legacy trong gallery hiện "tối đa 5 GB"; upload legacy vẫn hoạt động.
- [x] AC7: Thanh tiến độ và trạng thái đọc được bằng trình đọc màn hình (role và aria đúng); thao tác được bằng bàn phím.
- [x] AC8: Upload khoảng 2 GB qua Vite dev không bị ngắt sau 5 phút (hoặc đã cấu hình để không bị ngắt).
- [x] AC9: Vitest có test cho `uploadProgress`, nhận dạng loại file, giới hạn theo loại, thông báo theo mã, và `uploadWithProgress` (XHR giả: progress, thành công, lỗi 4xx có JSON, lỗi body không phải JSON, lỗi mạng, abort).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE09-01 | Auto | AC9 | — | Vitest `uploadProgress`: `(0, 100)`, `(50, 100)`, `(100, 100)`, `(10, 0)`; định dạng `5 * 1024**3` và `1536` byte | `0`, `50`, `100`, không có %; "5 GB", "1,5 KB" |
| TC-FE09-02 | Auto | AC3, AC9 | — | Vitest: loại file `a.TIF`, `b.geojson`, `c.JSON`, `d.png`; giới hạn: raster đúng 5 GB, 5 GB + 1, vector 50 MB + 1 | raster, vector, vector, không hỗ trợ; chấp nhận, từ chối, từ chối |
| TC-FE09-03 | Auto | AC4, AC9 | — | Vitest: thông báo cho mỗi mã lỗi mới và mã lạ | Đúng câu tiếng Việt; mã lạ → câu mặc định |
| TC-FE09-04 | Auto | AC1, AC4, AC5, AC9 | XHR giả | Vitest `uploadWithProgress`: phát progress, xong 201; 422 có JSON; 500 body HTML; `onerror`; abort qua `AbortController` | `onProgress` được gọi đúng; resolve metadata; `ApiError` đúng code; `INTERNAL_ERROR`; `NETWORK_ERROR`; reject `AbortError` |
| TC-FE09-05 | Manual | AC1, AC7 | Dev server; mẫu `geotiff_rgb_3857_1024.tif` và raster khoảng 500 MB | Upload từ Map Viewer; trong DevTools giới hạn mạng (Network throttling) để thấy % tăng | % tăng dần → "Đang xử lý…" → thành công; aria đúng (kiểm tra trong cây Accessibility) |
| TC-FE09-06 | Manual | AC2, AC4 | Các file GeoJSON mẫu của SH-02 | Upload từng file | Hợp lệ → thành công; mỗi file lỗi có thông báo đúng |
| TC-FE09-07 | Manual | AC3, AC5 | — | Chọn file `.png`; chọn file 60 MB đổi tên `.geojson`; bắt đầu upload raster lớn rồi bấm Hủy | Hai lỗi đầu hiện ngay, tab Network không có request; Hủy → request bị hủy, trạng thái `canceled` |
| TC-FE09-08 | Manual | AC8 | Raster khoảng 2 GB; DevTools throttle sao cho gửi lâu hơn 5 phút (hoặc tính từ tốc độ đo được) | Upload qua Vite dev (`localhost:5173`) | Không bị ngắt; nếu bị ngắt, sửa `vite.config.ts` rồi chạy lại và ghi kết quả |
| TC-FE09-09 | Manual | AC6 | — | Mở `/raster-viewer`, xem ghi chú và upload một TIFF nhỏ | Ghi chú "tối đa 5 GB"; upload thành công như trước |
| TC-FE09-10 | Manual | AC7 | — | Chỉ dùng bàn phím: Tab tới ô chọn file, mở, chọn file, Tab tới nút Hủy, Enter | Thao tác được; focus nhìn thấy rõ |
| TC-FE09-11 | Auto | AC9 | — | `npm run test && npm run build` | Pass |

## Ghi chú / Rủi ro

- Hủy ở giai đoạn xử lý không dừng được server (xem Yêu cầu kỹ thuật). FE-11 làm mới danh sách dataset sau khi hủy để thấy dataset nếu có.
- File gần 5 GB: trình duyệt đọc file dạng stream nên không nạp hết vào RAM, nhưng backend tạm chiếm khoảng 2 lần dung lượng trên đĩa (BE-05).
- Khi chạy frontend trong Docker, `node_modules` nằm trong anonymous volume: sau SH-02 cần build lại image frontend.

## Kết quả test

Ngày 2026-12-29. Tất cả đạt.

- `npm run test`: **94 passed** (trước FE-09: 74; thêm `uploadProgress.spec.ts`, `uploadRequest.spec.ts` và các test mới trong `uploadMessages.spec.ts`; cập nhật test cũ sang 5 GB và `NETWORK_ERROR` có thông báo riêng). `npm run build` pass, không có warning. TC-FE09-01..04 và TC-FE09-11 pass.
- Mã nguồn: `lib/uploadProgress.ts` (định dạng byte kiểu vi-VN, % làm tròn xuống), `lib/uploadRequest.ts` (XHR, nhận `createXhr` giả để test), `lib/uploadMessages.ts` (nhận dạng loại file, giới hạn theo loại, thông báo vector và lỗi mạng), `components/MapUploadPanel.vue` (gắn vào vùng Upload của `MapView`), kiểu `VectorMetadata` và các field map của `RasterMetadata` trong `lib/api.ts`. `UploadForm.vue` legacy không đổi, chỉ ghi chú giới hạn thành "tối đa 5 GB" qua hằng số dùng chung.
- **Kiểm tra bằng Chrome thật** (script `playwright-core` trong thư mục tạm ngoài repo, đã xóa; dev server + backend Docker): **23/23 đạt**:
  - Upload GeoTIFF và GeoJSON thành công (đúng endpoint `/api/rasters` và `/api/vectors`).
  - Thông báo đúng cho `INVALID_GEOJSON`, `UNSUPPORTED_GEOJSON` (CRS 3857, tọa độ UTM, GeometryCollection), `EMPTY_GEOJSON`, `INVALID_RASTER`.
  - File `.png` và file `.geojson` 60 MB bị chặn ngay, không có request nào gửi đi.
  - Mạng giới hạn 6 MB/s với file 108 MB: `aria-valuenow` tăng đều từ 0 đến 99 (116 mẫu), nhãn "Đang tải lên … / … (n%)", sau đó chuyển sang giai đoạn xử lý (không có `aria-valuenow`, có `aria-valuetext`), rồi thành công.
  - Hủy khi đang gửi (focus nút Hủy bằng bàn phím + Enter): thanh biến mất, thông báo "Đã hủy tải lên.", chọn file mới được ngay; ô chọn file bị tắt trong lúc upload.
  - Ô chọn file có `<label>` và `aria-describedby`; dòng trạng thái nằm trong `aria-live="polite"`, lỗi dùng `role="alert"`.
  - Gallery legacy: ghi chú "tối đa 5 GB", upload TIFF vẫn hoạt động. Không có lỗi console.
- **TC-FE09-08 / AC8 (đo thật, upload chậm qua Vite dev):** file 363 MB gửi bằng `curl --limit-rate 1m` (~6 phút) qua hai dev server cùng lúc:
  - Cấu hình cũ (không có plugin): **bị ngắt sau 330 s, HTTP 408** (Node `server.requestTimeout` = 300 s).
  - Cấu hình mới: **201 sau 350 s**.
  - Cách sửa trong `vite.config.ts`: plugin `no-request-timeout` đặt `httpServer.requestTimeout = 0`. (Ban đầu có thêm `timeout: 0` và `proxyTimeout: 0` cho proxy; nghiệm thu thấy http-proxy của Vite bỏ qua giá trị 0 nên đã bỏ.) Chưa thử đủ file 2 GB; cơ chế timeout không phụ thuộc dung lượng.
- **Chưa kiểm bằng trình duyệt:** hủy ở giai đoạn xử lý (thông báo "Nếu máy chủ đã nhận đủ file…"). Giai đoạn này quá ngắn với file nhỏ để bấm kịp. Logic có trong `MapUploadPanel.vue` (nhánh `AbortError` khi `progress.phase === 'processing'`).
- Việc thêm dataset lên map sau upload thuộc FE-11; panel chỉ phát sự kiện `uploaded` với `{ kind, metadata }`.
- Đã xóa mọi raster, vector và file mẫu 363 MB do mình tạo khi test; `storage/` về đúng như trước.
