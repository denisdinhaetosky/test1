# FE-06: Giới hạn upload 750 MB, nút View nổi bật, click tile để mở (CR-02)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 60m |
| Phụ thuộc | FE-02, FE-03, BE-01 |
| Spec | §3.2, §3.3, §6.2, §10 mục 5 (CR-02) |

## Mô tả

As a user, I want to know the upload size limit before I pick a file, get an instant error for a file that is too large, and open a tile's detail page with a clearly visible button or by clicking the tile, so that heavy uploads do not waste my time and the View action is easy to find.

Bối cảnh: đo ngày 2026-12-28, file 902 MB (20 000 × 20 000, không overview) upload và xử lý mất khoảng 33 s trên máy cục bộ. Với MVP, giới hạn dung lượng là cách đơn giản để luồng upload chạy ổn; không làm thanh tiến độ, xử lý nền hay upload chia phần.

## Phạm vi

**Làm:**
1. **Giới hạn 750 MB:** đổi mặc định `MAX_UPLOAD_BYTES` của backend từ 1 GB thành 750 MB. Frontend có hằng số cùng giá trị (ghi cứng, theo quyết định CR-02).
2. **Dòng ghi chú cho người dùng** ngay dưới ô chọn file.
3. **Kiểm tra trước khi gửi:** file lớn hơn 750 MB bị báo lỗi ngay, không gửi request.
4. **Nút View dạng button** nổi bật trong popover.
5. **Click tile để mở:** click vào tile trên thumbnail, hoặc vào ảnh preview trong popover, mở trang detail của tile đó ở tab mới, giống bấm View.

**Không làm:**
- Thanh tiến độ, nút huỷ, xử lý nền, upload chia phần, endpoint cấu hình (`GET /api/config`).
- Hỗ trợ bàn phím hoặc cảm ứng cho hover/click tile (vẫn chỉ chuột, theo quyết định đã chốt).
- Thay đổi API contract.

## Yêu cầu kỹ thuật

**Giới hạn upload:**
- 750 MB = `750 × 1024 × 1024` = 786 432 000 byte (cùng cách tính với mặc định 1 GB cũ).
- Backend: `backend/app/config.py` → `MAX_UPLOAD_BYTES` mặc định `750 * 1024 * 1024`. Vẫn cấu hình được qua env; vẫn kiểm tra khi ghi file (lớp bảo vệ cuối, trả 413 `FILE_TOO_LARGE`).
- Frontend: `src/lib/config.ts` → `MAX_UPLOAD_BYTES = 750 * 1024 * 1024`, kèm comment: phải khớp với mặc định backend; nếu đổi env `MAX_UPLOAD_BYTES` thì sửa cả hằng số này, nếu không backend vẫn chặn bằng 413.
- File đúng bằng giới hạn được chấp nhận (backend chỉ từ chối khi lớn hơn).
- Thứ tự kiểm tra trong `UploadForm.vue`: đuôi file → dung lượng → gửi.

**Thông báo:**
- Ghi chú dưới ô chọn file (luôn hiện): "Hỗ trợ file .tif/.tiff, tối đa 750 MB. File lớn có thể mất khoảng 30 giây để xử lý." Gắn với ô chọn file bằng `aria-describedby`.
- Lỗi khi file quá lớn: kiểm tra ở trình duyệt báo "File vượt quá giới hạn 750 MB."; 413 từ backend báo "File vượt quá giới hạn dung lượng." (giới hạn backend có thể đổi qua env nên không ghi con số).
- Chuỗi hiển thị con số lấy từ hằng số (không viết tay "750" ở nhiều nơi).

**Nút View (`TilePreviewPopover.vue`):**
- Giữ thẻ `<a href target="_blank" rel="noopener">` (mở tab mới, chuột giữa vẫn dùng được) nhưng style như button: nền xanh, chữ trắng, đậm, rộng hết popover, bo góc, có trạng thái hover và focus ring.
- Nhãn "View ↗" (mũi tên báo mở tab mới); `aria-label` "View tile (x, y), mở tab mới" (phải chứa chữ "View" đang hiện trên nút, theo WCAG 2.5.3).

**Click tile:**
- `RasterCard.vue`: click (nút trái) lên thumbnail → tính tile tại vị trí click (dùng lại `pointerToPixel` + `pixelToTile`, không dựa vào trạng thái hover) → mở `router.resolve({ name: 'tile-detail', ... }).href` bằng `window.open(href, '_blank', 'noopener')`, sau đó đóng popover.
- Ảnh preview trong popover: bọc bằng cùng link với nút View.
- Con trỏ `cursor-pointer` trên thumbnail và ảnh preview; `title` gợi ý "Click để mở tile ở tab mới".
- Tách hàm thuần tính tile từ vị trí con trỏ (dùng chung cho hover và click) để test bằng Vitest.

**Tài liệu:**
- README: bảng biến môi trường (`MAX_UPLOAD_BYTES` = 750 MB) và mục giới hạn đã biết (lưu ý: nếu đổi env thì sửa cả hằng số frontend). Lưu ý: README đang có thay đổi chưa commit của người dùng; chỉ sửa đúng các dòng này.
- `tasks/README.md` §3: cập nhật dòng "Giới hạn upload".

## Acceptance Criteria

- [x] AC1: Backend mặc định từ chối file lớn hơn 750 MB bằng 413 `FILE_TOO_LARGE`; file ≤ 750 MB vẫn upload được.
- [x] AC2: Dòng ghi chú về định dạng và giới hạn 750 MB luôn hiện dưới ô chọn file và được gắn với ô chọn file cho trình đọc màn hình.
- [x] AC3: Chọn file > 750 MB → hiện "File vượt quá giới hạn 750 MB." ngay lập tức, **không có request upload nào**; chọn lại file hợp lệ sau đó vẫn upload bình thường.
- [x] AC4: Nút View trong popover có dạng button nổi bật (nền màu, chữ trắng), có hover và focus ring, vẫn mở tab mới đúng tile.
- [x] AC5: Click vào một vị trí trên thumbnail mở tab mới với đúng tile tại vị trí đó (cùng tile với khung highlight).
- [x] AC6: Click vào ảnh preview trong popover mở tab mới đúng tile.
- [x] AC7: Hover preview, khung highlight và các hành vi FE-02/FE-03 khác không đổi; `npm run test`, `npm run build`, `pytest` pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE06-01 | Auto | AC1 | — | pytest: mặc định `max_upload_bytes` = 786 432 000 | Đúng giá trị |
| TC-FE06-02 | Auto | AC3 | — | Vitest: hàm kiểm tra dung lượng với 0, đúng giới hạn, giới hạn + 1 byte | Chỉ "giới hạn + 1" bị từ chối |
| TC-FE06-03 | Auto | AC5 | — | Vitest: hàm tính tile từ vị trí con trỏ (giữa, biên phải/dưới, ví dụ spec §4.3) | Đúng tile |
| TC-FE06-04 | Manual | AC2 | Gallery | Xem dưới ô chọn file; kiểm tra `aria-describedby` | Ghi chú hiện; ô chọn file trỏ tới ghi chú |
| TC-FE06-05 | Manual | AC3 | Có file thưa (sparse) 751 MB | Chọn file | Lỗi hiện ngay; Network không có `POST /api/rasters`; chọn tiếp file hợp lệ → upload thành công |
| TC-FE06-06 | Manual | AC4 | Raster 4096×4096 | Hover một tile, xem popover; Tab tới nút View | Nút nền xanh chữ trắng, có focus ring; bấm → tab mới đúng tile |
| TC-FE06-07 | Manual | AC5 | Raster 4096×4096 | Click vào vị trí tile (4, 2) trên thumbnail | Tab mới `/rasters/{id}/tiles/4/2`; popover ở gallery đóng |
| TC-FE06-08 | Manual | AC6 | Popover đang mở | Click ảnh preview | Tab mới đúng tile |
| TC-FE06-09 | Manual | AC7 | — | Chạy lại kiểm tra hover của FE-03 (1 request mỗi tile, không request lại khi cùng tile) | Như FE-03 |

Các test `Manual` chạy bằng script `playwright-core` điều khiển Chrome hệ thống, đặt trong thư mục tạm ngoài repo.

## Ghi chú / Rủi ro

- Giá trị ghi cứng ở frontend có thể lệch với backend nếu ai đó đổi env `MAX_UPLOAD_BYTES`. Khi đó backend vẫn chặn bằng 413 nhưng người dùng phải chờ upload xong mới thấy lỗi. Ghi rõ trong README.
- Giả định cho yêu cầu "ấn thẳng vào tile" (chưa được người dùng xác nhận chi tiết): click vào tile trên thumbnail **và** click ảnh preview trong popover đều mở tab mới.
- `window.open` trong handler click là thao tác của người dùng nên không bị chặn popup.

## Kết quả test

Ngày 2026-12-28. **Trạng thái: đạt.** Phần `Manual` chạy bằng script `playwright-core` điều khiển Chrome thật (headless, 1366×768) trên các container dev đang chạy của người dùng (`test-frontend-1`, `test-backend-1`, hot reload; không dừng chúng). Đây là kiểm tra bằng script, chưa phải người dùng thao tác trực tiếp. Script và thư mục tạm đã xoá.

Tự động:
- pytest **112 passed** (thêm: mặc định 750 MB; file đúng bằng giới hạn được nhận, nhỏ hơn 1 byte thì 413).
- Vitest **67 passed** (thêm: `isWithinUploadLimit`, hằng số 750 MB, ghi chú, `pointerToTile`); `npm run build` sạch.

| ID | Kết quả |
|---|---|
| TC-FE06-01..03 | Pass (pytest, Vitest) |
| TC-FE06-04 | Pass. Ghi chú "Hỗ trợ file .tif/.tiff, tối đa 750 MB. File lớn có thể mất khoảng 30 giây để xử lý." hiện dưới ô chọn file; ô chọn file có `aria-describedby` trỏ tới ghi chú |
| TC-FE06-05 | Pass. File 751 MB (tạo bằng script) → "File vượt quá giới hạn 750 MB." ngay lập tức, 0 request upload; sau đó chọn file hợp lệ → upload thành công, thông báo lỗi được xoá |
| TC-FE06-06 | Pass. Nút View nền xanh (blue-600), chữ trắng đậm, gần hết chiều rộng popover, `aria-label` có toạ độ tile, focus ring 2 px; bấm → tab mới `/tiles/4/2`. Đã xem ảnh chụp |
| TC-FE06-07 | Pass. Click thumbnail 4096²: vị trí tile (4, 2), góc (0, 0), (7, 7), (7, 0) và biên phải/dưới của raster 1000×700 (tile (1, 1)) → mở đúng tile ở tab mới; popover ở gallery đóng lại |
| TC-FE06-08 | Pass. Click ảnh preview trong popover → tab mới đúng tile |
| TC-FE06-09 | Pass. Hover vẫn gửi đúng 1 request 128 px cho tile, không gửi lại khi di chuyển trong cùng tile |
| Console | Không có lỗi hay warning |

Ghi chú:
- Backend nhận đúng file bằng giới hạn và từ chối file lớn hơn 1 byte (pytest); **chưa** upload thật một file 750 MB qua HTTP trong lần này (lần đo trước: file 902 MB, 33 giây). Mặc định mới của backend được kiểm tra bằng pytest.
- Hover và click dùng chung `pointerToTile` (`useTileHover` được đổi sang hàm này, hành vi không đổi).
- Mũi tên "↗" của nút View được thêm `U+FE0E` để trình duyệt vẽ dạng chữ; nếu không nó hiện thành ô icon màu.
- Click tile mở bằng `window.open(..., '_blank', 'noopener')` trong handler click nên không bị chặn popup. Gallery lúc kiểm tra có thêm 1 raster `rgb_1000x700.tif` (2 MB) do bước kiểm tra upload.


## Sửa sau nghiệm thu (2026-12-28)

| # | Lỗi | Sửa |
|---|---|---|
| 1 | `aria-label` của nút View không chứa chữ "View" đang hiện (WCAG 2.5.3) | Đổi thành "View tile (x, y), mở tab mới" |
| 2 | Truy vết §10 mục 5 chưa nhắc CR-02/FE-06 | Cập nhật `tasks/README.md` §5 và `tasks/integration/PROGRESS.md` |
| 3 | Lỗi 413 từ backend luôn báo "750 MB" kể cả khi env `MAX_UPLOAD_BYTES` khác | 413 báo "File vượt quá giới hạn dung lượng."; câu có con số chỉ dùng khi chặn ở trình duyệt |
