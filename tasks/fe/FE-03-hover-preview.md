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
- Đặt **ngoài thumbnail**, sát mép ảnh (bên phải; bên trái nếu hết chỗ; dưới hoặc trên ảnh nếu màn hình hẹp), canh giữa theo hàng của con trỏ. Không che tile nào của ảnh đang hover, không che con trỏ; không tràn khỏi viewport.
- Nội dung: ảnh preview (kích thước tự nhiên, tối đa 128 px), "Tile (x, y)", "Pixels: colOff, rowOff – width × height", link **View**.
- View: `<a :href="router.resolve({ name: 'tile-detail', params }).href" target="_blank" rel="noopener">View</a>`.
- Đóng: rời thumbnail → đặt timer `CLOSE_DELAY_MS` (200 ms). Di vào popover → huỷ timer. Rời popover (không quay lại thumbnail) → đóng. Khi đóng → huỷ request, xoá highlight.
- Khi con trỏ nằm trong popover, giữ nguyên tile đang preview.
- Khi popover đang mở và con trỏ đang di chuyển về phía popover, chưa đổi tile: chỉ đổi khi con trỏ dừng `POPOVER_INTENT_MS` (150 ms) hoặc đổi hướng, để đi qua các tile trên đường tới popover không làm đổi preview. Rời thumbnail thì bỏ việc đổi tile đang chờ.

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

Ngày 2026-12-28. **Trạng thái: đạt (sau khi sửa lỗi nghiệm thu bên dưới).** Chạy ngày 2026-12-28 bằng script điều khiển Chrome thật (headless, viewport 1366×768, chuột mô phỏng bằng tọa độ), backend thật trong Docker. Đây là kiểm tra bằng script, chưa phải người dùng thao tác trực tiếp.

Đã chạy (không cần trình duyệt):
- `npm run test` → 5 file, 36 test pass (lúc làm task). Sau sửa lỗi nghiệm thu lần 2: 5 file đó có 90 test (các task sau đã mở rộng `tileMath`, `api`), cả dự án 359 test, đều pass.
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
| Popover đặt ngoài thumbnail: bên phải; lật trái khi hết chỗ; dưới hoặc trên ảnh khi màn hình hẹp; không ra ngoài viewport; canh giữa theo hàng con trỏ kể cả tile cao hơn popover | TC-FE03-09 (logic) | `popoverPlacement.spec.ts` |
| Đi từ hàng trên, giữa, dưới của tile vào popover (phải, trái, dưới ảnh) mà tile không đổi; tile cao hơn popover thì popover căn lại theo con trỏ; đi dọc thumbnail (ra xa popover) thì đổi tile ngay; dừng giữa đường thì đổi tile sau 150 ms; rời thumbnail thì bỏ việc đổi tile đang chờ | AC5 | `popover beside the image` trong `useTileHover.spec.ts` (tắt logic giữ tile thì 7 test fail) |

| ID | Kết quả |
|---|---|
| TC-FE03-01 | Pass | Popover "Tile (4, 2)", ảnh 128×128, "Pixels: 2048, 1024 – 512 × 512"; khung highlight khớp vị trí tile (sai số ≤ 1,5 px). Thấy ảnh sau ~330 ms kể từ lúc chuột dừng (gồm 250 ms delay + thời gian tải) |
| TC-FE03-02 | Pass | Di chuột trong tile 3 giây → đúng 1 request (`4/2.png?size=128`) |
| TC-FE03-03 | Pass | Quét qua 8 tile rồi dừng → chỉ 1 request (`7/5.png`), popover hiện "Tile (7, 5)" |
| TC-FE03-04 | Pass | Tile (1, 1) của 1000×700: khung 133,7×51,4 px trên thumbnail 274 px, bằng đúng 488/1000 và 188/700; sát mép phải và mép dưới |
| TC-FE03-05 | Pass | Chuột đi từ tile vào popover (60 bước): popover luôn là "Tile (4, 2)", không đóng sau 600 ms; click View mở tab mới `/rasters/{id}/tiles/4/2` |
| TC-FE03-06 | Pass | Đóng sau ~317 ms đo từ lúc chuột rời (gồm timer 200 ms, vẽ lại và chu kỳ kiểm tra của script); highlight biến mất |
| TC-FE03-07 | Pass | Tắt backend, hover tile chưa có trong cache → "Không tải được preview."; link View vẫn dùng được; 0 lỗi uncaught |
| TC-FE03-08 | Pass | Chuột sát mép phải/dưới → Tile (1, 1); 0 response 4xx |
| TC-FE03-09 | Pass | Tile ở cột phải nhất: popover lật sang trái, nằm trọn trong 1366×768, không che con trỏ |

**Nghiệm thu lần 2 (2026-12-30) và sửa.** Review độc lập tìm ra 3 vấn đề về vị trí popover: (1) popover dính sát tile nên che các tile bên phải (raster 4096² có tile ~34 px, popover che ~5 cột), chuột đi sang đó thì lọt vào popover; (2) chuột chỉ tới được popover khi hàng của nó nằm trong chiều cao popover, sai với tile cao hơn ~210 px hoặc gần đáy màn hình; (3) màn hình dưới 640 px không còn chỗ hai bên nên popover đè lên tile và con trỏ. Test đường đi cũ chỉ kiểm tra theo chiều ngang, một độ cao cố định, và chạy khi popover chưa che gì. Đã sửa theo phương án A (người dùng chọn): popover nằm ngoài ảnh, canh giữa theo hàng con trỏ, căn lại khi con trỏ trượt tới mép popover; trên màn hình hẹp nằm dưới (hoặc trên) ảnh; thêm cơ chế giữ tile khi con trỏ đang đi về phía popover (debounce 150 ms). Click vào tile trên thumbnail để mở tab chi tiết (thêm sau) không đổi.

Kiểm tra lại trên Chrome thật (headless, chuột mô phỏng bằng tọa độ, 5 px mỗi 5 ms, backend tách riêng cổng 18000, Vite 15173; script tạm ngoài repo, đã xoá). 11/11 mục hover đạt (cộng 2 mục gallery ghi ở FE-02 và 1 mục kiểm tra lỗi JavaScript, tổng 14/14):
- raster 4096² (tile ~34 px, card cột cuối, popover lật trái) và 2048² (card cột đầu, popover bên phải): với mỗi raster, 3 hàng của tile (trên, giữa, dưới) đều đi vào được popover, tile không đổi trên đường đi, popover không đè lên ảnh, click View mở đúng `/tiles/{x}/{y}`; đi dọc xuống thumbnail thì đổi sang tile bên dưới ngay;
- raster 300×300 một tile cao 274 px: vào từ hàng trên, trượt xuống hàng dưới, popover căn lại (khoảng y 306–528 quanh hàng 471), vào được popover và View mở đúng tile (0, 0);
- màn hình 600×1000: popover nằm ngoài ảnh (trên hoặc dưới tuỳ chỗ trống, đã gặp cả hai), trong viewport, vào được và View mở đúng tile;
- 0 lỗi JavaScript chưa xử lý, 0 lỗi console trong cả lượt chạy.
Ảnh chụp cho thấy popover không che tile nào của ảnh đang hover. Trên màn hình hẹp popover đặt dưới ảnh nên che tên file của chính card đó khi đang mở (chấp nhận).

Chưa kiểm tra: người thật thao tác chuột (tốc độ và cách di chuyển thực tế khác script; 150 ms là giá trị ước lượng), màn hình cảm ứng (chưa hỗ trợ).

**Lỗi tìm thấy khi nghiệm thu và đã sửa (commit "Fix acceptance review findings"):** ban đầu popover đặt cách khung tile 8 px. Khoảng 8 px đó là ảnh của tile bên cạnh, nên khi chuột đi từ tile sang popover thì preview đổi sang tile bị đi qua và popover dịch ra xa; không click được View (trừ tile ở cột cuối). Test cũ gọi thẳng `onEnterPopover()` nên không phát hiện được (kết quả AC5 ở bản ghi trước là ghi nhận quá mức). Đã sửa: popover dính sát tile (khoảng cách 0), thêm test mô phỏng đường đi của chuột (popover bên phải và popover lật trái; test fail trước khi sửa), và popover đóng khi đổi cỡ cửa sổ.

Ghi chú triển khai:
- Logic hover nằm trong `createTileHover` (không phụ thuộc lifecycle của component, để test được); `useTileHover` bọc thêm việc dọn dẹp khi unmount.
- `api.ts` có thêm `getTileBlob(id, x, y, size, signal)`, dùng chung phần xử lý lỗi với các hàm JSON.
- Popover render qua `Teleport` vào `body`, định vị `fixed` theo toạ độ viewport. Vì vậy popover **đóng khi trang cuộn hoặc đổi cỡ cửa sổ** (nếu không, nó lệch khỏi ảnh). Chiều cao popover dùng giá trị ước lượng 250 px (`POPOVER_SIZE`) để đặt và căn lại, không đo thực tế. Vị trí do `createTileHover` tính (`placement`), `TilePreviewPopover` nhận `position` làm prop.
- Đánh đổi của cơ chế giữ tile: khi popover đang mở mà quét chuột liên tục về phía popover, tile chỉ đổi khi chuột dừng 150 ms hoặc đổi hướng.
- Khi popover đang mở mà đổi tile, popover chuyển ngay sang toạ độ tile mới ở trạng thái "Đang tải…" (ảnh cũ bị thu hồi), request mới gửi sau 250 ms. Khi popover chưa mở, popover chỉ xuất hiện sau khi hết delay.
- Link View dùng `router.resolve({ name: 'tile-detail' })`, `target="_blank"`, `rel="noopener"`.
- Chưa hỗ trợ bàn phím và cảm ứng (đã chốt); sẽ ghi vào README ở INT-01.
