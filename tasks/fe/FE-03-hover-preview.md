# FE-03: Hover tile preview popover

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 50m |
| Phụ thuộc | FE-02, BE-04 |
| Spec | §3.2, §4.3 |

## Mô tả

As a user, I want to hover over a thumbnail and see a preview of the tile under my cursor with a View button, so that I can quickly find an area and open it in detail.

## Phạm vi

**Làm:**
- Lớp overlay highlight khung tile trên thumbnail trong `RasterCard.vue`.
- `src/components/TilePreviewPopover.vue`: ảnh preview 128 px, tọa độ tile, pixel window, link **View**.
- Logic hover (có thể tách thành composable `src/composables/useTileHover.ts`): delay, ghi nhớ tile hiện tại, huỷ request cũ, chờ trước khi đóng.

**Không làm:**
- Điều khiển bằng bàn phím, hỗ trợ cảm ứng (quyết định đã chốt: MVP chỉ dùng chuột).
- Zoom/pan, xem tile lân cận.

## Yêu cầu kỹ thuật

**Tính tile:** trong `mousemove` trên `<img>`: dùng `getBoundingClientRect()` → `offsetX = clientX - rect.left` (tương tự Y) → `pointerToPixel` → `pixelToTile` (FE-01), với `tileSize` lấy từ metadata.

**Highlight:** cập nhật ngay khi tile đổi, dùng `tileRectOnDisplay`. `pointer-events: none` để không chặn sự kiện chuột.

**Tải preview:**
- Key = `${id}:${x}:${y}`. Key không đổi → không làm gì (không gửi request mới).
- Key đổi → huỷ timer cũ, `abort()` request đang chạy, đặt timer `HOVER_DELAY_MS` (250 ms).
- Hết timer → `fetch(tileUrl(id, x, y, PREVIEW_SIZE), { signal })` → blob → object URL. Thu hồi (`revokeObjectURL`) URL cũ.
- Khi nhận kết quả, chỉ hiển thị nếu key vẫn là key hiện tại (không hiển thị kết quả cũ).
- Dùng cache mặc định của trình duyệt (backend gửi `Cache-Control` + `ETag`).

**Popover:**
- Đặt cạnh khung tile, không che con trỏ; không tràn khỏi viewport.
- Nội dung: ảnh preview (kích thước tự nhiên, tối đa 128 px), "Tile (x, y)", "Pixels: colOff, rowOff – width × height", link **View**.
- View: `<a :href="router.resolve({ name: 'tile-detail', params }).href" target="_blank" rel="noopener">View</a>`.
- Đóng: rời thumbnail → đặt timer `CLOSE_DELAY_MS` (200 ms). Di vào popover → huỷ timer. Rời popover (không quay lại thumbnail) → đóng. Khi đóng → huỷ request, xoá highlight.
- Khi con trỏ nằm trong popover, giữ nguyên tile đang preview.

**Trạng thái popover:**

| Trạng thái | Hiển thị |
|---|---|
| Loading (đang delay hoặc đang tải) | Khung 128 px placeholder + "Đang tải…", tọa độ tile đã hiện |
| Error | "Không tải được preview." (link View vẫn dùng được) |
| Success | Ảnh preview + thông tin + View |

## Acceptance Criteria

- [ ] AC1: Hover → sau khoảng 250 ms hiện popover với ảnh 128 px của đúng tile dưới con trỏ, kèm tọa độ.
- [ ] AC2: Di chuột trong cùng tile không phát sinh request mới.
- [ ] AC3: Di nhanh qua nhiều tile → request cũ bị huỷ hoặc không gửi; popover chỉ hiện tile cuối.
- [ ] AC4: Khung highlight khớp vị trí tile, kể cả tile biên.
- [ ] AC5: Di chuột từ thumbnail vào popover và click View được; View mở tab mới đúng route detail.
- [ ] AC6: Rời cả thumbnail lẫn popover → popover đóng sau khoảng 200 ms.
- [ ] AC7: Lỗi tải preview hiển thị trạng thái lỗi, không crash, không kẹt loading.

## Test cases

Dữ liệu: TIFF RGB 1000×700 (lưới 2×2) và một raster lớn hơn, ví dụ 4096×4096 (8×8).

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE03-01 | Manual | AC1 | Gallery có raster 4096×4096 | Hover vào vùng ứng với pixel khoảng (2100, 1100) | Sau khoảng 250 ms: popover "Tile (4, 2)", ảnh 128×128 đúng nội dung vùng đó |
| TC-FE03-02 | Manual | AC2 | Network tab mở | Di chuột vòng quanh bên trong tile (4, 2) khoảng 3 giây | Chỉ 1 request `/tiles/4/2.png?size=128` |
| TC-FE03-03 | Manual | AC3 | Network tab mở | Quét chuột nhanh ngang qua 6–8 tile rồi dừng | Gần như không có request cho các tile đi qua (hoặc bị `canceled`); popover hiện tile cuối, không nhấp nháy ảnh cũ |
| TC-FE03-04 | Manual | AC4 | Raster 1000×700 | Hover tile (1, 1) | Khung highlight nằm ở góc dưới phải, cắt đúng mép ảnh (khoảng 250×96 px trên thumbnail 512×358) |
| TC-FE03-05 | Manual | AC5 | Popover đang mở | Di chuột từ thumbnail vào popover, click View | Popover không đóng khi di chuyển; tab mới mở `/rasters/{id}/tiles/{x}/{y}` đúng tile |
| TC-FE03-06 | Manual | AC6 | Popover đang mở | Di chuột ra khoảng trống ngoài card | Popover đóng sau khoảng 200 ms; highlight biến mất |
| TC-FE03-07 | Manual | AC7 | Dừng backend sau khi gallery đã tải | Hover tile mới | Popover hiện "Không tải được preview."; console không có lỗi chưa được xử lý |
| TC-FE03-08 | Manual | AC1, AC4 | Raster 1000×700 | Hover sát mép phải và mép dưới thumbnail | Tile (1, y) / (x, 1); không có request trả 404 |
| TC-FE03-09 | Manual | AC1 | — | Kiểm tra popover gần mép phải màn hình ở 1366×768 | Popover không tràn khỏi viewport |

## Ghi chú / Rủi ro

- Raster rất lớn → tile trên thumbnail chỉ vài pixel; highlight tối thiểu 2 px (FE-01). Chấp nhận cho MVP.
- Chưa hỗ trợ bàn phím; ghi vào README (INT-01).

## Kết quả test

Ngày 2026-12-28. **Trạng thái: code xong, chờ người chạy checklist UI. Chưa tick `[x]` trong `PROGRESS.md`.**

Đã chạy (không cần trình duyệt):
- `npm run test` → 5 file, 36 test pass.
- `npm run build` (gồm `vue-tsc` kiểm tra kiểu cả template) → pass, không warning. Mọi class Tailwind dùng cho popover và highlight đều có trong CSS build.
- Logic hover được test bằng Vitest với fake timers và `fetchTile` giả (`composables/useTileHover.spec.ts`):

| Hành vi | AC liên quan | Test |
|---|---|---|
| Không request trước 250 ms; sau đó request đúng tile (4, 2), size 128 | AC1 | `requests the preview of the tile under the pointer only after the delay` |
| Di chuột 3 giây trong cùng tile → đúng 1 request | AC2 | `does not request again while the pointer stays in the same tile` |
| Quét qua 8 tile rồi dừng → chỉ request tile cuối | AC3 | `sweeping across many tiles only loads the last one` |
| Đổi tile khi request đang chạy → `abort()`, kết quả đến muộn bị bỏ qua | AC3 | `aborts the request in flight and ignores its late result` |
| Highlight tile biên (1, 1) của 1000×700 khớp ~250×96 px trên thumbnail 512×358; ở sát mép phải/dưới vẫn ra tile (1, 1) | AC4 | `highlights the cropped corner tile of a 1000x700 raster` |
| Rời thumbnail → đóng sau 200 ms; vào popover thì giữ mở; rời popover → đóng sau 200 ms; quay lại thumbnail huỷ việc đóng | AC5, AC6 | `closes 200 ms after leaving...`, `coming back to the thumbnail cancels the pending close` |
| Request lỗi → trạng thái `error`, không ném lỗi | AC7 | `shows an error state and does not throw...` |
| Rời trước khi hết delay → không có request nào; đóng giữa chừng → huỷ request | AC3 | `leaving before the delay...`, `closing while a request is in flight...` |
| Popover đặt bên phải khung tile, lật sang trái gần mép phải màn hình 1366 px, không ra ngoài viewport | TC-FE03-09 (logic) | `popoverPlacement.spec.ts` |

| ID | Kết quả |
|---|---|
| TC-FE03-01 | Chưa chạy (cần trình duyệt); logic đã test ở trên |
| TC-FE03-02 | Chưa chạy (cần Network tab); logic đã test |
| TC-FE03-03 | Chưa chạy (cần Network tab); logic đã test |
| TC-FE03-04 | Chưa chạy (cần nhìn vị trí khung); số liệu đã test |
| TC-FE03-05 | Chưa chạy (cần chuột thật, tab mới) |
| TC-FE03-06 | Chưa chạy; logic đã test |
| TC-FE03-07 | Chưa chạy (cần dừng backend); logic đã test |
| TC-FE03-08 | Chưa chạy; logic đã test |
| TC-FE03-09 | Chưa chạy (cần màn hình 1366×768); công thức đã test |

Ghi chú triển khai:
- Logic hover nằm trong `createTileHover` (không phụ thuộc lifecycle của component, để test được); `useTileHover` bọc thêm việc dọn dẹp khi unmount.
- `api.ts` có thêm `getTileBlob(id, x, y, size, signal)`, dùng chung phần xử lý lỗi với các hàm JSON.
- Popover render qua `Teleport` vào `body`, định vị `fixed` theo toạ độ viewport. Vì vậy popover **đóng khi trang cuộn** (nếu không, nó lệch khỏi tile). Chiều cao popover dùng giá trị ước lượng 250 px chỉ để giữ nó trong màn hình, không đo thực tế.
- Khi popover đang mở mà đổi tile, popover chuyển ngay sang toạ độ tile mới ở trạng thái "Đang tải…" (ảnh cũ bị thu hồi), request mới gửi sau 250 ms. Khi popover chưa mở, popover chỉ xuất hiện sau khi hết delay.
- Link View dùng `router.resolve({ name: 'tile-detail' })`, `target="_blank"`, `rel="noopener"`.
- Chưa hỗ trợ bàn phím và cảm ứng (đã chốt); sẽ ghi vào README ở INT-01.
