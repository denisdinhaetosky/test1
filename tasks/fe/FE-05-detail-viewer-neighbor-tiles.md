# FE-05: Detail viewer — tile lân cận, cuộn và kéo (CR-01)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 100m |
| Phụ thuộc | FE-04, BE-04 |
| Spec | §3.3, §10 mục 6 (CR-01) |

## Mô tả

As a user, I want the View page to show the selected tile inside the full raster at original resolution and let me scroll or drag to the surrounding area, so that I can inspect the context around a tile without loading the whole image.

Thay phần hiển thị 1 ảnh tile của FE-04 bằng một khung nhìn (viewport) trên toàn bộ raster ở tỷ lệ 1:1. Chỉ tải tile trong khung nhìn cộng 1 vòng xung quanh, tải tiếp khi cuộn/kéo. Backend và API không đổi: dùng lại `GET /api/rasters/{id}/tiles/{x}/{y}.png?size=512`.

## Phạm vi

**Làm:**
- Khung nhìn cuộn được trên toàn raster trong `TileDetailView.vue`: ghép tile đúng vị trí, căn giữa và viền tile đã chọn.
- Ảo hoá: chỉ render `<img>` cho tile trong khung nhìn + 1 vòng; gỡ tile ra khỏi DOM khi ra ngoài vùng này.
- Di chuyển bằng cuộn chuột, trackpad, thanh cuộn, bàn phím (khi khung nhìn có focus) và kéo chuột để pan.
- Trạng thái tải/lỗi cho từng tile.
- Hàm thuần mới trong `src/lib/tileMath.ts` + Vitest.

**Không làm:**
- Zoom (bất kỳ mức nào), hiển thị 1 pixel gốc = 1 điểm ảnh thiết bị trên màn hình HiDPI.
- Cập nhật URL theo vị trí cuộn; minimap/overview trong trang detail.
- Thay đổi Backend, API contract, cache.
- Cử chỉ cảm ứng (ngoài phạm vi; cuộn cảm ứng native có thể hoạt động nhưng không kiểm tra).

## Yêu cầu kỹ thuật

**File dự kiến:**
- `src/views/TileDetailView.vue`: giữ phần tải metadata, kiểm tra tham số, các trạng thái lỗi, tiêu đề tab, phần thông tin. Thay khối `<img>` đơn bằng component viewer. Xoá code không còn dùng (`imageFailed`).
- `src/components/TileViewport.vue` (mới): khung nhìn, ảo hoá, kéo chuột, trạng thái từng tile.
- `src/lib/tileMath.ts`: thêm hàm thuần (tên dự kiến) `visibleTileRange`, `centeredScroll`, `sortByDistance`.
- `src/lib/config.ts`: thêm `PRELOAD_RING = 1`, `TILE_LOAD_DELAY_MS = 100`.

**Hình học (tỷ lệ luôn lấy từ metadata, không hard-code 512):**
- `scale = DETAIL_SIZE / tileSize` (mặc định 1, tức 1:1). `tileDisplay = tileSize × scale`.
- Khối nội dung: `round(width × scale) × round(height × scale)` px.
- Tile (i, j): `left = i × tileDisplay`, `top = j × tileDisplay`, `width/height = tileWindow(i, j).width/height × scale`. Đặt `width`/`height` rõ ràng trên `<img>` để tile luôn khớp lưới; không kéo giãn khi scale = 1.

**Khung nhìn:**
- Phần tử `overflow: auto`, rộng 100%, cao bằng phần còn lại của cửa sổ dưới header (trang dùng `h-dvh flex flex-col`, khung nhìn `flex-1 min-h-0`).
- Raster nhỏ hơn khung nhìn: hiện toàn bộ, không có thanh cuộn.
- `tabindex="0"`, `aria-label` mô tả raster và tile đã chọn, focus ring hiển thị → phím mũi tên, PageUp/PageDown, Home/End cuộn native.

**Vị trí ban đầu:**
- Sau khi có metadata và đo được khung nhìn (`nextTick`): `scrollLeft = left + tileW/2 − viewW/2`, `scrollTop` tương tự, kẹp trong `[0, contentSize − viewSize]`.
- Tile đã chọn có viền (ví dụ `outline` vàng, cùng màu với highlight ở gallery), giữ trong lúc cuộn.

**Ảo hoá và thứ tự tải:**
- `visibleTileRange(scrollLeft, scrollTop, viewW, viewH, tileDisplay, tileColumns, tileRows, PRELOAD_RING)` → dải cột/hàng, kẹp trong lưới.
- Tính lại khi `scroll` (gộp theo `requestAnimationFrame`) và khi khung nhìn đổi kích thước (`ResizeObserver`).
- `v-for` theo tile trong dải, key `${x}_${y}`. Thứ tự DOM theo khoảng cách tới tile đã chọn (lần đầu) để tile đã chọn được request trước.
- Lần render đầu: gán `src` ngay. Tile lọt vào dải sau đó: gán `src` sau `TILE_LOAD_DELAY_MS` nếu vẫn còn trong dải → cuộn/kéo nhanh không request các tile chỉ lướt qua. Huỷ timer khi tile rời dải và khi unmount.
- Không có cache phía client: quay lại vùng cũ dùng HTTP cache của trình duyệt (`Cache-Control: max-age=86400`, ETag từ BE-04).

**Kéo chuột để pan:**
- `pointerdown` nút trái, `pointerType === 'mouse'` trên khối nội dung → `setPointerCapture`; `pointermove` → `scrollLeft/Top = start − delta`; `pointerup`/`pointercancel` → kết thúc.
- Con trỏ `grab` / `grabbing`; `select-none`; `<img draggable="false">`. Không chặn thanh cuộn native.

**Trạng thái:**

| Trạng thái | Hiển thị |
|---|---|
| Loading metadata / raster không tồn tại / tile không hợp lệ / metadata lỗi | Như FE-04, không đổi |
| Tile đang tải | Nền xám nhạt ở vị trí tile |
| Tile tải xong | Bỏ nền xám; vùng NoData trong suốt hiện nền trang |
| Tile lỗi | Nhãn nhỏ "Lỗi tải tile" ở vị trí tile; tile khác không bị ảnh hưởng. Tải lại khi tile rời dải rồi quay lại |

**Accessibility:** tile đã chọn có `alt="{filename} — Tile (x, y)"`; tile khác `alt=""` (trang trí). Khung nhìn có tên qua `aria-label`.

## Acceptance Criteria

- [x] AC1: Mở từ View → trang hiển thị raster ở tỷ lệ 1:1, tile đã chọn ở giữa khung nhìn (hoặc sát nhất có thể khi ở biên raster) và có viền; phần thông tin (tên file, Tile (x, y), Pixels) và tiêu đề tab như FE-04.
- [x] AC2: Lúc mở chỉ request các tile giao với khung nhìn + 1 vòng; request ảnh tile đầu tiên là tile đã chọn.
- [x] AC3: Cuộn chuột/trackpad/thanh cuộn, kéo chuột và bàn phím (khi khung nhìn có focus) đều di chuyển được; tile mới lọt vào khung nhìn được tải; tile chỉ lướt qua dưới 100 ms không bị request.
- [x] AC4: Quay lại vùng đã tải không tạo request mạng mới (trình duyệt dùng cache); số `<img>` trong DOM luôn ≤ số tile của dải hiện tại.
- [x] AC5: Tile biên đúng vị trí và kích thước thật, không kéo giãn; raster nhỏ hơn khung nhìn hiện toàn bộ, không thanh cuộn; không có khe hở giữa các tile.
- [x] AC6: Mỗi tile có trạng thái đang tải / lỗi riêng; vùng NoData trong suốt sau khi tải.
- [x] AC7: Đổi kích thước cửa sổ → tile mới được tải để lấp khung nhìn.
- [x] AC8: Các trạng thái lỗi và mở URL trực tiếp của FE-04 vẫn hoạt động.
- [x] AC9: `npm run test` và `npm run build` pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE05-01 | Auto | AC2, AC5 | — | Vitest `visibleTileRange`: giữa raster, sát 4 biên, vòng tải sẵn bị kẹp ở biên, raster nhỏ hơn khung nhìn, khung nhìn đúng ranh giới tile | Dải cột/hàng đúng, không vượt lưới |
| TC-FE05-02 | Auto | AC1 | — | Vitest `centeredScroll`: tile giữa, tile góc trên trái, tile biên phải/dưới, raster nhỏ hơn khung nhìn, scale ≠ 1 | Vị trí cuộn căn giữa, kẹp trong `[0, max]` |
| TC-FE05-03 | Auto | AC2 | — | Vitest `sortByDistance` | Tile đã chọn đứng đầu, sau đó theo khoảng cách tăng dần |
| TC-FE05-04 | Manual | AC1, AC2 | Raster 4096×4096, viewport 1366×768 | Hover tile (4, 2), bấm View | Tab mới; tile (4, 2) ở giữa, có viền; Network: request đầu là `tiles/4/2.png?size=512`, tập request đúng bằng tile giao khung nhìn + 1 vòng |
| TC-FE05-05 | Manual | AC3 | Như TC-FE05-04 | Cuộn sang phải 2 tile; sau đó kéo thanh cuộn thật nhanh từ trái sang phải | Cột mới được tải; các tile chỉ lướt qua không có request |
| TC-FE05-06 | Manual | AC3 | Như TC-FE05-04 | Kéo chuột để pan; Tab vào khung nhìn rồi dùng phím mũi tên, PageDown | Khung nhìn di chuyển; focus ring hiển thị; tile mới được tải |
| TC-FE05-07 | Manual | AC4 | Đã cuộn qua vài vùng | Cuộn về vùng ban đầu; đếm `<img>` trong khung nhìn | Không có request mạng mới (từ cache); số `<img>` ≤ số tile của dải |
| TC-FE05-08 | Manual | AC5 | Raster 1000×700, viewport 1920×1080 | Mở tile (1, 1) | Hiện toàn bộ raster, không thanh cuộn; tile (1, 1) đặt tại (512, 512), kích thước 488×188, có viền |
| TC-FE05-09 | Manual | AC6 | Raster uint16 có NoData | Mở một tile có NoData; chặn URL của 1 tile lân cận trong DevTools rồi mở lại | Vùng NoData trong suốt; chỉ tile bị chặn hiện "Lỗi tải tile" |
| TC-FE05-10 | Manual | AC7 | Như TC-FE05-04 | Đổi viewport 1366×768 → 1920×1080 | Tile mới được tải, không khe hở |
| TC-FE05-11 | Manual | AC8 | — | Chạy lại TC-FE04-03, TC-FE04-04, TC-FE04-05 | Kết quả như FE-04 |
| TC-FE05-12 | Auto | AC9 | — | `npm run test`, `npm run build` | Pass, không warning mới |

Các test `Manual` chạy bằng script `playwright-core` điều khiển Chrome hệ thống, đặt trong thư mục tạm ngoài repo (cách đã duyệt ngày 2026-12-28), viewport 1366×768 và 1920×1080.

## Ghi chú / Rủi ro

- Lần đầu mở trang, backend render khoảng 20–30 tile chưa có cache cùng lúc; HTTP/1.1 giới hạn khoảng 6 kết nối mỗi origin. TIFF dạng strip lớn sẽ chậm (giới hạn đã biết). Tải tile đã chọn trước để giảm thời gian thấy vùng cần xem.
- Màn hình HiDPI: tile 512 px hiển thị trên 512 CSS px nên hơi mềm; dữ liệu không mất. Hiển thị theo điểm ảnh thiết bị là một mức zoom, ngoài phạm vi.
- Chỉ đạt 1:1 khi `TILE_SIZE` = `DETAIL_SIZE` (mặc định 512). Nếu cấu hình `TILE_SIZE` lớn hơn, tile bị thu nhỏ nhưng vẫn khớp lưới nhờ `scale`. Ghi vào README (INT-01).
- Raster 50 000 px tạo khối nội dung 50 000 px; trong giới hạn kích thước phần tử của Chrome.
- Xoá phần tử `<img>` khỏi DOM không chắc huỷ được request đang chạy; độ trễ `TILE_LOAD_DELAY_MS` hạn chế số request thừa khi cuộn nhanh.

## Kết quả test

Ngày 2026-12-28. **Trạng thái: đạt.** Phần `Manual` được kiểm tra bằng script `playwright-core` điều khiển Chrome thật (headless; viewport 1366×768 và 1920×1080) với backend thật trong Docker và Vite dev server. Đây là kiểm tra bằng script, chưa phải người dùng thao tác trực tiếp. Script và thư mục tạm đã xoá, không thêm vào repo.

Tự động:
- `npm run test` → 5 file, 58 test pass (thêm 17 test cho `tileDisplayRect`, `visibleTileRange`, `tilesInRange`, `centeredScroll`, `sortByDistance`).
- `npm run build` (gồm `vue-tsc`) → pass, không warning.

| ID | Kết quả |
|---|---|
| TC-FE05-01..03 | Pass (Vitest) |
| TC-FE05-04 | Pass. Raster 4096×4096, viewport 1366×768 (khung nhìn 1332×618). Tile (4, 2) lệch tâm 0 px, có viền vàng, nội dung 4096×4096. Request đầu tiên là `tiles/4/2.png`; tập request = đúng 25 tile của (khung nhìn + 1 vòng), không trùng; tiêu đề tab và "Pixels: 2048, 1024 – 512 × 512" đúng |
| TC-FE05-05 | Pass. Cuộn sang phải 1024 px → chỉ tải thêm cột 7 (5 tile), DOM = đúng dải mới. Nhảy tới góc dưới phải rồi quay lại sau 40 ms → 0 request cho các tile chỉ lướt qua; ở lại góc đó → tải đủ các tile |
| TC-FE05-06 | Pass. Kéo chuột (-100, -70) → cuộn đúng (+100, +70). Bàn phím ArrowRight/PageDown cuộn được; focus ring hiển thị (`:focus-visible`, outline solid 2 px) |
| TC-FE05-07 | Pass. Rời khỏi vùng đã tải rồi quay lại → log backend không tăng (57 → 57 dòng `/tiles/`), không còn nền xám; số `<img>` (20–25) không vượt số tile của dải |
| TC-FE05-08 | Pass. Raster 1000×700, viewport 1920×1080, tile (1, 1): không thanh cuộn, 4 tile, tile (1, 1) tại (512, 512) kích thước 488×188 và viền khớp đúng khung đó |
| TC-FE05-09 | Pass. Raster uint16 có NoData: tile có NoData tải xong, bỏ nền xám, vùng trong suốt hiện nền trang (đã xem ảnh chụp). Chặn một tile lân cận → chỉ tile đó hiện "Lỗi tải tile", các tile khác bình thường |
| TC-FE05-10 | Pass. Đổi 1366×768 → 1920×1080: DOM = đúng dải mới (30 tile), không tile nào xám hoặc lỗi |
| TC-FE05-11 | Pass. Reload hoạt động; raster không tồn tại → "Không tìm thấy raster."; `/tiles/5/5` và `/tiles/a/0` → "Tile không hợp lệ cho raster này.", 0 request ảnh tile |
| TC-FE05-12 | Pass (xem phần Tự động) |

Console: trang gallery và trang detail không có lỗi hoặc warning. Hai thông báo còn lại đến từ chính thao tác kiểm tra: 404 khi cố ý mở raster không tồn tại, và `ERR_FAILED` khi cố ý chặn một tile. Log Vite và log backend không có warning hay traceback mới. (Backend có `NotGeoreferencedWarning` của rasterio khi upload TIFF không có CRS; backend không bị sửa trong task này.)

Chưa kiểm tra: cuộn bằng con lăn chuột thật và kéo thanh cuộn (script dùng `scrollLeft`/`scrollTop` và kéo chuột, cùng cơ chế cuộn native), màn hình HiDPI, cử chỉ cảm ứng (ngoài phạm vi), raster lớn (6000×6000 trở lên).

Ghi chú triển khai:
- Thứ tự tải: bắt đầu từ **tile đã chọn** khi nó còn trong vùng tải, sau đó lan ra ngoài; khi người dùng cuộn xa khỏi tile đó thì bắt đầu từ tile ở tâm khung nhìn (`loadOrderCenter`). Bản đầu tiên chỉ dùng tâm khung nhìn nên tile đã chọn ở biên/góc raster là request #2–#4 (xem "Sửa sau nghiệm thu").
- Tile đã từng tải xong khi quay lại vùng thì gán `src` ngay (không chờ 100 ms) vì trình duyệt có sẵn trong cache; nhờ đó không bị nháy nền xám.
- Tile lỗi được thử lại khi nó rời dải rồi vào lại.
- Viền tile đã chọn là một phần tử riêng luôn nằm trên các tile, không phụ thuộc ảo hoá.
- Ảnh mẫu `make_samples.py` vẽ viền tối 3 px ở cạnh trên/trái mỗi tile: các đường kẻ đen trong ảnh chụp là dữ liệu mẫu, không phải khe hở.
- TC-FE04-06 ("Không tải được ảnh tile") được thay bằng trạng thái lỗi riêng cho từng tile.

### Sửa sau nghiệm thu (2026-12-28)

Review nghiệm thu phát hiện AC2 chỉ đạt khi tile đã chọn nằm giữa raster: ở biên/góc, khung nhìn bị kẹp nên tâm khung nhìn là tile bên cạnh, tile đã chọn là request #2–#4 (TC-FE05-04 chỉ thử tile giữa). Đã sửa bằng `loadOrderCenter` trong `tileMath.ts` (+3 test Vitest, tổng 61).

Kiểm tra lại trên Chrome thật (script, bản demo Docker, cache trình duyệt trống mỗi lần): raster 4096² tile (0,0), (7,7), (4,2), (0,4) ở 1366×768 và raster 1000×700 tile (1,1), (0,0) ở 1920×1080 → tile đã chọn luôn là request #1, không request trùng, không lỗi console. Vitest 61 pass và build pass trên bản sao riêng cài bằng `npm ci` (`node_modules` trên máy đang được cài lại bằng pnpm ngoài phiên làm việc này nên không dùng).
