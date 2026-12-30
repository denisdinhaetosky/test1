# FE-19: Tab Dataset, nút Upload, kéo-thả vào map, toast tiến độ (CR-06)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 150m |
| Phụ thuộc | FE-17 |
| Spec | `map-viewer-redesign-spec.md` §7.4, §7.7, §8, §9 |

## Mô tả

As a map user, I want to upload by clicking one clear button or by dropping a file onto the map, and to follow progress in a notification, so that adding data feels direct and I can keep working while it uploads.

Bối cảnh: `MapUploadPanel.vue` dùng `<input type=file>` gốc, thanh tiến độ và nút Hủy nằm trong sidebar; `DatasetList.vue` dùng nút chữ "Thêm vào bản đồ"/"Đã thêm"/"Không thêm được". Luồng upload hai giai đoạn, Hủy và thông báo lỗi (FE-09) phải giữ nguyên.

## Phạm vi

**Làm:**
1. Tách phần điều phối upload khỏi giao diện: composable `frontend/src/composables/useUpload.ts` chứa state (`idle/uploading/processing/success/error/canceled`), `start(file, { source: 'button' | 'drop' })`, `cancel()`, tiến độ, lỗi — chuyển nguyên logic từ `MapUploadPanel.vue`. Dùng chung cho nút và kéo-thả; chỉ một upload tại một thời điểm.
2. Module thuần `frontend/src/lib/fileDrop.ts`: `isFileDrag(types)`, `pickDroppedFile(files, busy)` → `{ file } | { error: 'multiple' | 'busy' | 'none' }`, kèm câu lỗi (`MULTIPLE_FILES_MESSAGE`, `UPLOAD_BUSY_MESSAGE`) trong `uploadMessages.ts`.
3. Tab Dataset (spec §7.4): `UiButton` primary "Upload GeoTIFF / GeoJSON" mở input ẩn (input giữ `id="map-upload-file"`, nhãn "Tải GeoTIFF hoặc GeoJSON", `accept` như cũ); ghi chú `MAP_UPLOAD_NOTE`; dòng "hoặc kéo-thả file vào bản đồ".
4. Lớp phủ kéo-thả trên toàn `.mv-root`: hiện khi `dragenter` có `Files`, ẩn khi `dragleave` khỏi cửa sổ, `drop`, Esc; `drop` gọi `pickDroppedFile` → `start` hoặc toast lỗi.
5. Toast `progress` (thay khối tiến độ trong sidebar): tên file, `role="progressbar"` nhãn "Tiến độ upload" (giữ cách đặt `aria-valuenow`/`aria-valuetext` của FE-09), chữ trạng thái, nút "Hủy". Kết quả đổi toast thành `success`/`warning`/`error`/`info` theo spec §7.4.
6. Focus: bắt đầu bằng nút → focus "Hủy"; bằng kéo-thả → không đổi focus; kết thúc → focus về nút Upload nếu focus đang ở "Hủy" hoặc `body`.
7. `DatasetList.vue` theo spec §7.4: badge loại, tên, thông tin; `UiIconButton` thêm (nhãn hiện có), đã thêm (`aria-disabled`, nhãn hiện có), không lên map được (disabled + lý do màu `warning`); skeleton khi tải; lỗi + "Thử lại"; trống + nút Upload.
8. Câu chữ spec §8: "Đã upload và thêm vào bản đồ.", "Tiến độ upload". Cập nhật Vitest của module câu chữ.
9. Vitest cho `fileDrop.ts` và câu chữ mới.

**Không làm:**
- Upload nhiều file, hàng đợi upload.
- Đổi `uploadRequest.ts`, `uploadProgress.ts`, giới hạn file.

## Yêu cầu kỹ thuật

- `dragenter`/`dragleave` bắn cho cả phần tử con: dùng bộ đếm hoặc kiểm `relatedTarget === null` để lớp phủ không nhấp nháy.
- `preventDefault` trên `dragover`/`drop` chỉ khi là file, để trình duyệt không mở file trong tab.
- Rời trang khi đang upload: giữ `abort` khi unmount như hiện tại.
- Lỗi chọn file sai định dạng/quá giới hạn đi qua `checkFileBeforeUpload` như cũ, hiện bằng toast `error`.
- Toast tiến độ không tự tắt và không có nút đóng; chỉ "Hủy".

## Acceptance Criteria

- [x] AC1: Upload bằng nút: chọn file → toast tiến độ (%), rồi "Đang xử lý trên máy chủ", rồi toast kết quả; dataset lên map và zoom tới như CR-04.
- [x] AC2: Kéo-thả 1 file: lớp phủ hiện khi kéo file, không hiện khi kéo chữ/ảnh trong trang; thả → upload như AC1; Esc/kéo ra ngoài → lớp phủ ẩn.
- [x] AC3: Thả nhiều file / thả khi đang upload / file sai định dạng hoặc quá giới hạn → toast lỗi đúng câu, không gửi request.
- [x] AC4: Hủy khi đang gửi và khi đang xử lý: toast `info` đúng câu FE-09; danh sách làm mới khi hủy lúc xử lý.
- [x] AC5: Focus theo mục 6; toast được trình đọc màn hình đọc (live region / `role="alert"`).
- [x] AC6: Dataset list đủ trạng thái (thêm, đã thêm, không lên map được, tải, lỗi, trống) ở 2 theme; nút thêm giữ hành vi focus của FE-11.
- [x] AC7: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE19-01 | Auto | AC2, AC3 | — | `isFileDrag(['Files'])`, `(['text/plain'])`; `pickDroppedFile` với 0, 1, 2 file, `busy` | `true`, `false`; `none`, `{file}`, `multiple`, `busy` |
| TC-FE19-02 | Auto | AC1 | — | Câu chữ mới trong `mapReasonMessages`/`uploadMessages` | Đúng spec §8 |
| TC-FE19-03 | Manual | AC1 | Dev 15173 + backend 18000, CDP làm chậm upload | Upload raster ~50 MB bằng nút | Toast % tăng, rồi xử lý, rồi `success`; layer lên map |
| TC-FE19-04 | Manual | AC2 | — | Giả lập kéo file (CDP `Input.dispatchDragEvent` hoặc `DataTransfer` trong trang); kéo chữ đã chọn | Lớp phủ chỉ với file; thả → upload |
| TC-FE19-05 | Manual | AC3 | — | Thả 2 file; thả khi đang upload; thả `.png`; thả GeoJSON > 50 MB | Toast lỗi đúng câu; 0 request upload |
| TC-FE19-06 | Manual | AC4 | — | Hủy lúc gửi; hủy lúc xử lý | Toast `info` đúng câu; danh sách làm mới ở ca 2 |
| TC-FE19-07 | Manual | AC5 | — | Bắt đầu bằng Enter trên nút → kiểm `activeElement`; kết thúc → kiểm lại; bắt đầu bằng thả | "Hủy" rồi nút Upload; thả không đổi focus |
| TC-FE19-08 | Manual | AC6 | Có raster không CRS; chặn `/api/rasters` để thử lỗi; storage rỗng (thư mục tạm) để thử trống | Chụp từng trạng thái, 2 theme | Đúng spec; "Thử lại" hoạt động |
| TC-FE19-09 | Auto | AC7 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- Giả lập kéo-thả file trong Chrome headless: dùng `DataTransfer` tạo trong trang (`new File(...)`) và `dispatchEvent` cho `dragenter`/`dragover`/`drop`; ghi cách làm để INT-04 dùng lại.
- Trạng thái "trống" cần storage rỗng: chạy backend với `STORAGE_DIR` tạm, không xoá dataset trong `storage/` của repo.

## Kết quả test

Ngày 2026-12-30. Auto: `npm run build` (gồm `vue-tsc -b`) pass; `npx vitest run` 319 pass / 30 file (mới: `fileDrop.spec` 7, `uploadToasts.spec` 5, `useUpload.spec` 11, thêm ca vào `uploadMessages.spec` và `mapReasonMessages.spec`).

Chrome thật (`playwright-core`, backend + Vite cổng 18000/15173, storage tạm `/tmp/fe19`), 61 kiểm tra, 0 fail, không lỗi console (trừ request bị chủ ý hủy). Kéo-thả giả lập bằng `DataTransfer` + `new File` và `dispatchEvent` (`dragenter`/`dragover`/`dragleave`/`drop`) trên canvas của map; throttle upload bằng CDP `Network.emulateNetworkConditions`.

| TC | Kết quả |
|---|---|
| TC-FE19-01, 02 | Pass (Vitest) |
| TC-FE19-03 | Pass: nút Upload bằng bàn phím + file 6,3 MB giới hạn 600 KB/s → toast tên file, thanh "Tiến độ upload", % tăng 14 → 39, chữ "x MB / y MB · n%" (aria-hidden), rồi toast "Đã upload và thêm vào bản đồ.", layer lên map, danh sách làm mới. Chưa thử file ~50 MB, dùng 6,3 MB chậm và 100 MB nhanh thay |
| TC-FE19-04 | Pass: kéo chữ → không có lớp phủ; kéo file → có; chuyển giữa phần tử con không nhấp nháy (bộ đếm); rời cửa sổ và Esc → ẩn; `dragover` chỉ bị `preventDefault` khi là file; thả → upload |
| TC-FE19-05 | Pass: thả 2 file → "Chỉ upload được 1 file mỗi lần."; `.png` → câu "Chỉ hỗ trợ file .tif/.tiff…"; GeoJSON 51 MB → "File vượt quá giới hạn 50 MB."; thả khi đang upload → "Đang có upload khác…"; 0 request upload ở cả 4 ca |
| TC-FE19-06 | Pass: hủy lúc gửi → toast info "Đã hủy tải lên."; hủy lúc xử lý (file 100 MB, bắt được `aria-valuetext` "Đang xử lý trên máy chủ", không có `aria-valuenow`) → toast info "Đã hủy. Nếu máy chủ đã nhận đủ file…" và danh sách làm mới |
| TC-FE19-07 | Pass: bắt đầu bằng Enter → focus ở "Hủy" (`data-toast-action`); kết thúc → focus về `#map-upload-button`; thả file không đổi focus (vẫn ở tab Layer) |
| TC-FE19-08 | Pass: 6 trạng thái × 2 theme (và 1366/1024): danh sách (Raster/Vector, thêm, đã thêm, không thêm được kèm lý do `warning`), skeleton + "Đang tải…" (`role=status`), lỗi 500 + "Thử lại" hoạt động, trống + nút Upload mở hộp thoại chọn file; không thanh cuộn ngang. Nút thêm → "đã thêm" tại chỗ, focus giữ, `aria-disabled`, Enter lần hai không thêm layer |
| TC-FE19-09 | Pass (xem Auto) |

Thay đổi so với kế hoạch ban đầu:
- `UiIconButton` thêm `ariaDisabled` (cần để nút "+" thành dấu tích tại chỗ mà vẫn giữ focus, spec §7.4).
- `UiToast`: tiêu đề không phải `progress` được xuống dòng thay vì cắt `...` (câu lỗi/cảnh báo dài bị cắt ở bản đầu); `progress.detail` mới (chữ chỉ để nhìn, không đọc ra); nút action có `data-toast-action`.
- Chữ trạng thái trong toast tiến độ chỉ đổi khi đổi giai đoạn, để trình đọc màn hình không đọc từng phần trăm; số byte và % chỉ ở `detail` và `aria-valuetext` của thanh.
- Câu thành công đổi thành "Đã upload và thêm vào bản đồ." (spec §8); sự kiện `started` của `MapUploadPanel` bỏ vì kết quả cũ giờ là toast.
- Ô chọn file ẩn bằng `sr-only` + `tabindex=-1`, giữ `id="map-upload-file"` và nhãn; nút Upload có `id="map-upload-button"`.

Selector cho INT-04: `#map-upload-button` (nút), `#map-upload-file` (input, nhãn "Tải GeoTIFF hoặc GeoJSON", dùng `setInputFiles`), toast tiến độ: `role=progressbar` tên "Tiến độ upload" và nút "Hủy" (`[data-toast-action]`); nút thêm dataset "Thêm {tên} vào bản đồ" / "{tên}: đã thêm vào bản đồ"; lớp phủ kéo-thả có chữ "Thả file để upload" (aria-hidden). Giả lập kéo-thả: xem cách làm ở trên.

Chưa kiểm tra: kéo-thả file thật từ hệ điều hành (headless không có), lớp phủ ở theme light (cùng token với dark, đã xem ảnh dark). Dọn dẹp: dừng `fe19-backend`, Vite, xoá thư mục tạm.
