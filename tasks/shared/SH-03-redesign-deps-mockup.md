# SH-03: Dependency và HTML mockup để duyệt thiết kế (CR-06, CR-07)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 105m (CR-06 90m + CR-07 15m) |
| Phụ thuộc | — |
| Spec | `map-viewer-redesign-spec.md` §3, §4, §5, §7, §8; `raster-style-control-spec.md` §4.3, §8.2, §8.3 |

## Mô tả

As the project owner, I want to see and approve the new Map Viewer look in both themes before any production code changes, so that we do not rebuild the UI twice after another "design too ugly" round.

Bối cảnh: phản hồi về giao diện là phản hồi về hình thức, nên duyệt trên trình duyệt trước khi code (spec §3 #9). Task này cũng thêm hai dependency đã duyệt để các task sau dùng ngay.

## Phạm vi

**Làm:**
1. Thêm `lucide-vue-next` vào `dependencies` và `@fontsource-variable/inter` vào `dependencies` bằng **npm** (lockfile là `package-lock.json`). Ghi phiên bản đã cài vào mục "Kết quả test".
2. Kiểm tra `npm ci`, `npm run test`, `npm run build` vẫn pass sau khi thêm (chưa import ở đâu).
3. HTML mockup tự chứa `docs/design/map-viewer-mockup.html`:
   - CSS và JS inline, **không** tải gì từ CDN hay mạng ngoài (mở offline được). Font: `Inter` nếu máy có, fallback `system-ui`.
   - Nền map: ảnh chụp Map Viewer hiện tại (Positron và Dark) lưu cạnh mockup (`docs/design/mockup-bg-light.webp`, `mockup-bg-dark.webp`, mỗi file ≤ 150 KB).
   - Nút chuyển theme và các nút chuyển trạng thái để xem từng màn sau:
     a. Tab Layer có 3 layer: 1 vector, 1 raster đang mở rộng (Opacity), 1 layer ẩn, 1 layer có lỗi; dòng Basemap cố định cuối.
     b. Tab Layer trống.
     c. Tab Dataset: danh sách có đủ "Thêm", "Đã thêm", "Không lên map được" (có lý do); trạng thái đang tải (skeleton); lỗi + Thử lại; trống.
     d. Lớp phủ kéo-thả.
     e. Toast: tiến độ (đang gửi %, đang xử lý), thành công, cảnh báo, lỗi.
     f. Basemap popover mở, đang tải một nền.
     g. Banner lỗi basemap.
     h. Panel thu gọn.
     i. Menu "⋯" của một layer đang mở.
     j. (CR-07) Khối Style trong dòng raster mở rộng, 4 biến thể: RGB (R/G/B + Stretch P2–98 + histogram), Color ramp (dải xem trước), Palette (không có stretch), Palette trên file không có bảng màu (thông báo `warning`).
     k. (CR-07) Khối Style đang tải thống kê, lỗi thống kê + "Thử lại", đang cập nhật hiển thị.
   - (CR-07) Một bảng nhỏ hiện 5 color ramp đề xuất (spec CR-07 §4.3) với tên và dải màu để người dùng duyệt danh sách.
   - Hai khung kích thước để xem: 1366 × 768 và 1024 × 768 (nút đổi khung hoặc hướng dẫn resize).
4. Dùng đúng token màu spec §5.2 làm CSS variables trong mockup; nếu chỉnh giá trị để đẹp hơn hoặc đạt tương phản, ghi bảng giá trị cuối trong mục "Kết quả test" để FE-15 cập nhật spec.
5. Chụp ảnh mockup (2 theme × các màn a–k ở 1366 × 768) bằng script `playwright-core` + Chrome trong thư mục tạm ngoài repo, xem lại, rồi gửi người dùng đường dẫn file mockup để duyệt.
6. **Dừng chờ người dùng duyệt.** Ghi ý kiến và các chỉnh sửa vào mục "Kết quả test"; sửa mockup đến khi được duyệt.

**Không làm:**
- Sửa code trong `frontend/src/`.
- Mockup tương tác thật với map (chỉ ảnh nền tĩnh).
- Ảnh xem trước basemap thật (làm ở FE-20; mockup dùng ảnh cắt từ ảnh nền hoặc ô màu).

## Yêu cầu kỹ thuật

- Ảnh nền chụp từ app đang chạy theo cách đã dùng (backend Docker cổng 18000, Vite 15173, không dùng 8000/5173), dữ liệu mẫu có sẵn trong `storage/`. Xoá container/network do task tạo sau khi chụp.
- Mockup chỉ là tài liệu; không được import từ `frontend/`.
- Câu chữ trong mockup theo spec §8.

## Acceptance Criteria

- [ ] AC1: Hai dependency có trong `package.json` và `package-lock.json`; test và build pass.
- [ ] AC2: Mockup mở offline, không có request mạng ngoài (kiểm bằng script: chặn mọi request không phải `file://`).
- [ ] AC3: Mockup có đủ màn a–k ở cả 2 theme, kèm bảng color ramp.
- [ ] AC4: Token cuối được ghi lại; mọi cặp chữ/nền chính đạt tương phản spec §5.2 (đo và ghi tỷ lệ).
- [ ] AC5: Người dùng đã duyệt mockup và danh sách color ramp (ghi ngày và ý kiến).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH03-01 | Auto | AC1 | Sau khi cài | `npm ci`, `npm run test`, `npm run build` | Pass, không warning mới |
| TC-SH03-02 | Manual | AC2 | Script chặn mạng | Mở mockup qua `file://` | 0 request ngoài `file://`; trang hiển thị đủ |
| TC-SH03-03 | Manual | AC3 | — | Chụp 2 theme × màn a–k | Đủ ảnh, không vỡ bố cục ở 1366 và 1024 |
| TC-SH03-04 | Manual | AC4 | — | Tính tương phản các cặp token (script) | Đạt ngưỡng spec §5.2 |
| TC-SH03-05 | Manual | AC5 | Mockup gửi người dùng | Người dùng xem và phản hồi | Được duyệt |

## Ghi chú / Rủi ro

- Phản hồi của người dùng có thể đổi bố cục hoặc câu chữ: cập nhật spec trước khi làm FE-15.
- FE-15 làm được trong lúc chờ duyệt nếu chỉ khác giá trị màu; FE-16 trở đi phải chờ duyệt (spec §3 #9).
- Trong lúc chờ duyệt, làm BE-09, BE-10, FE-21 của CR-07 (không phụ thuộc giao diện). Nếu người dùng đổi danh sách ramp, cập nhật spec CR-07 §4.3 và `ramps.py`.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
