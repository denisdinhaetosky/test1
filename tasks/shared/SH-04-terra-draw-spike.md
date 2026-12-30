# SH-04: Chạy thử terra-draw với MapLibre 6, dependency (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 90m |
| Phụ thuộc | Nhánh `sprint4` đã mở (INT-04 tạm dừng, không chặn: quyết định 30/12/2026) |
| Spec | `region-index-analysis-spec.md` §3 #7, #8, #13; §7.1; §9 |

## Mô tả

As a developer, I want to prove that `terra-draw` and its MapLibre adapter work with the MapLibre version in the repo, so that the sprint does not build on a drawing library that fails.

Đây là **điểm dừng** (quyết định #13): không đạt thì dừng sprint, báo người dùng kèm bằng chứng, không tự viết công cụ vẽ thay thế.

## Phạm vi

**Làm:**
1. Cài `terra-draw` và `terra-draw-maplibre-gl-adapter` (npm, ghi phiên bản cụ thể vào `package.json`/`package-lock.json`). Kiểm tra peer dependency khớp `maplibre-gl` của repo (6.23.x lúc viết).
2. Trang thử tạm (không commit), dựng map như `useMapLibre` (cùng style, cùng `setStyle(…, { diff: false })`):
   - vẽ rectangle, polygon; sửa đỉnh, kéo đỉnh, xoá đỉnh, xoá vùng (select mode);
   - validation chống tự cắt;
   - phím: Enter/double-click hoàn tất, Backspace bỏ đỉnh, Esc huỷ (ghi lại phím nào terra-draw hỗ trợ sẵn);
   - đổi basemap giữa lúc có vùng: chụp (`getSnapshot`) → `stop` → `setStyle` → `style.load` → `start` → nạp lại; ghi lại polygon đang vẽ dở có giữ được không;
   - thêm một raster và một vector layer sau khi đã vẽ: lớp vẽ có bị che không; chốt cách giữ lớp vẽ trên cùng (`beforeId` khi thêm overlay, hay `moveLayer` lớp của terra-draw);
   - đổi theme, thu/phóng, pan: không lỗi console.
3. Đo kích thước bundle tăng thêm (`npm run build`, so chunk Map Viewer trước/sau).
4. Ghi kết luận vào "Kết quả test": đạt/không đạt, API dùng được (tên mode, sự kiện, validation, snapshot), cách giữ thứ tự lớp, giới hạn.

**Không làm:**
- Code chính thức của `useDraw` (FE-25), toolbar (FE-26).

## Yêu cầu kỹ thuật

- Trang thử trong thư mục tạm ngoài repo hoặc file không commit; xoá sau khi xong.
- Kiểm trên Chrome thật bằng script `playwright-core` trong thư mục tạm (frontend/CLAUDE.md), cổng 18000/15173.

## Acceptance Criteria

- [x] AC1: Cài được, không có cảnh báo peer dependency chưa giải quyết; `npm run build` và `npm run test` pass.
- [x] AC2: Vẽ, sửa, xoá chạy đúng trên MapLibre của repo, không lỗi console.
- [x] AC3: Đổi basemap qua ít nhất 3 nền (kể cả "Không nền"): vùng đã vẽ còn nguyên, nằm trên overlay.
- [x] AC4: Có cách đã kiểm chứng để layer thêm sau không che lớp vẽ.
- [x] AC5: Kết luận và API được ghi lại đủ để viết FE-25 mà không phải thử lại.
- [x] AC6: Không đạt AC2–AC4 → dừng, báo người dùng. (Không áp dụng: AC2–AC4 đạt.)

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH04-01 | Manual | AC1 | — | `npm install …`; `npm ls maplibre-gl terra-draw terra-draw-maplibre-gl-adapter`; build; test | Không xung đột peer; pass |
| TC-SH04-02 | Manual | AC2 | Trang thử | Vẽ rectangle, polygon; sửa đỉnh; xoá | Geometry đúng (snapshot), không lỗi console |
| TC-SH04-03 | Manual | AC2 | Trang thử | Vẽ polygon tự cắt | Bị chặn |
| TC-SH04-04 | Manual | AC3 | 2 vùng đã vẽ, 1 đang vẽ dở | Đổi basemap 3 lần liên tiếp | 2 vùng còn; ghi lại số phận vùng vẽ dở |
| TC-SH04-05 | Manual | AC4 | 1 vùng đã vẽ | Thêm raster, vector | Vùng vẫn nằm trên |
| TC-SH04-06 | Manual | AC1 | — | So kích thước chunk trước/sau | Ghi số liệu |

## Ghi chú / Rủi ro

- Adapter 1.5.0 phát hành 10/2026, khai báo `maplibre-gl >=4`; chưa có bằng chứng đã chạy với 6.x.
- Nếu chỉ một phần không đạt (ví dụ vùng vẽ dở bị mất khi đổi basemap) mà có cách chấp nhận được, ghi lại và hỏi người dùng thay vì tự quyết.

## Kết quả test

**Ngày 2026-12-30. Kết luận: ĐẠT. terra-draw chạy với maplibre-gl 6.23.1 của repo; không cần dừng sprint.**

Môi trường: Chrome thật (headless, SwiftShader) điều khiển bằng `playwright-core` trong thư mục tạm; trang thử dựng map như `useMapLibre` (cùng worker, cùng `setStyle(…, { diff: false })`, style từ `basemaps.ts`) trên Vite cổng 15173. Trang thử, script và thư mục tạm đã xoá; Vite đã dừng.

| TC | Kết quả | Bằng chứng |
|---|---|---|
| TC-SH04-01 | Đạt | `npm ls`: `terra-draw@1.42.1`, `terra-draw-maplibre-gl-adapter@1.5.0`, adapter dùng chung `maplibre-gl@6.23.1` và `terra-draw@1.42.1` (deduped), không cảnh báo peer, `found 0 vulnerabilities`. `npm run build` pass (vue-tsc + vite); `npm run test` 359/359 pass |
| TC-SH04-02 | Đạt | Rectangle (2 click), polygon (click đỉnh, hoàn tất), chọn bằng click, kéo đỉnh, chèn đỉnh, xoá đỉnh, kéo cả vùng, xoá vùng: geometry trong `getSnapshot()` đổi đúng; không lỗi console, `map.on('error')`, `window.onerror` |
| TC-SH04-03 | Đạt | Polygon tự cắt bị chặn bằng `ValidateNotSelfIntersecting`: lúc vẽ, click đỉnh làm tự cắt bị bỏ qua; lúc sửa, kéo đỉnh qua cạnh dừng ở vị trí hợp lệ cuối |
| TC-SH04-04 | Đạt, có giới hạn | 2 vùng đã xong + 1 polygon vẽ dở, đổi qua `none` → `osm` → `dark` → `positron` (4 lần): 2 vùng còn nguyên (tọa độ và `id` giống hệt), mode giữ nguyên, vùng đang chọn vẫn được chọn và kéo sửa được sau khi khôi phục. **Polygon vẽ dở bị mất** (xem giới hạn). Mỗi lần đổi ~0,8 s (chủ yếu là tải style) |
| TC-SH04-05 | Đạt | Xem "Thứ tự lớp". Thêm raster và vector sau khi đã vẽ không còn che vùng vẽ khi dùng `moveLayer`; vẽ tiếp và hoàn tất bình thường sau khi lớp được di chuyển |
| TC-SH04-06 | Đạt | Chunk `MapView` hiện tại 1.076,50 kB (gzip 294,35 kB). Bundle riêng của các import thực dùng (TerraDraw, Polygon, Rectangle, Select, `ValidateNotSelfIntersecting`, adapter; `maplibre-gl` external): **175,8 kB (gzip 37,7 kB)**, tức tăng tối đa khoảng +16% (+13% gzip). Chưa đo lại chunk thật vì chưa có `useDraw` |

Ngoài ra đã kiểm: zoom bằng bánh xe, `panBy`, kéo bản đồ, đổi kích thước cửa sổ 1366 → 1024 → 1920: vùng giữ nguyên, không lỗi.

### API dùng cho FE-25

- Khởi tạo: `new TerraDraw({ adapter: new TerraDrawMapLibreGLAdapter({ map }), modes: [...] })`, rồi `draw.start()`. Mode mặc định sau `start()` là `static` (không tương tác).
- Mode (tên): `polygon` (`TerraDrawPolygonMode`), `rectangle` (`TerraDrawRectangleMode`), `select` (`TerraDrawSelectMode`), `static`. Đổi bằng `draw.setMode(name)`; đọc bằng `draw.getMode()`.
- Sự kiện (`draw.on`): `ready`, `finish(id, { mode, action })`, `select(id)`, `deselect(id)`, `change(ids, type)`. `action` của `finish`: `draw` (vẽ xong), `dragFeature`, `dragCoordinate`, `insertMidpoint`, `deleteCoordinate`. Xoá cả vùng bằng phím Delete chỉ phát `deselect` (không thấy `finish`; sự kiện `change` chưa được kiểm): FE-25 cần so lại `getSnapshot()` sau `deselect` để biết vùng có bị xoá không, hoặc kiểm `change` khi làm.
- Dữ liệu: `draw.getSnapshot()` trả cả feature phụ (điểm đóng, điểm chọn `selectionPoint`, điểm giữa `midPoint`, điểm tọa độ). Vùng thật là feature `Polygon` có `properties.mode` là `polygon` hoặc `rectangle`, không có các cờ phụ và không có `currentlyDrawing`. Vùng đang chọn có `properties.selected === true`. `id` là UUID chuỗi do terra-draw tạo (khác `fid` của backend).
- Khôi phục: `draw.addFeatures([{ id, type: 'Feature', geometry, properties: { mode } }])` giữ nguyên `id`; trả về mảng `{ valid }`. Chọn lại bằng `draw.selectFeature(id)` sau khi `setMode('select')`.
- Cấu hình đã chạy: polygon `validation: (f) => ValidateNotSelfIntersecting(f)`; select `flags`: `polygon.feature = { draggable: true, coordinates: { midpoints: true, draggable: true, deletable: true }, validation: ValidateNotSelfIntersecting }`, `rectangle.feature = { draggable: true, coordinates: { resizable: 'opposite' } }`.
- Phím có sẵn: polygon Enter hoàn tất, Esc huỷ polygon đang vẽ (mode giữ nguyên); select Esc bỏ chọn, Delete xoá vùng đang chọn. **Không có** Backspace để bỏ đỉnh vừa đặt khi đang vẽ.
- Chuột: click đỉnh đầu hoặc double-click hoàn tất polygon; click vào điểm giữa cạnh chèn đỉnh (không phải kéo; `midpoints: true`, chưa bật `draggable`); chuột phải vào đỉnh xoá đỉnh khi polygon còn hơn 3 đỉnh khác nhau.
- Layer của adapter: nguồn và layer `td-polygon`, `td-polygon-outline`, `td-linestring`, `td-point`, `td-point-marker` (tiền tố mặc định `td`; không trùng tiền tố `src-` của overlay hay `basemap-` của nền).

### Đổi basemap (quy trình đã kiểm chứng)

`snapshot = getSnapshot()` (chỉ vùng xong) → `draw.stop()` (adapter gỡ layer `td-*`; phải gọi **trước** `setStyle`) → `setStyle(…, { diff: false })` → chờ `style.load` → tạo **instance TerraDraw mới** (adapter mới) → `start()` → `addFeatures(snapshot)` → `setMode(mode cũ)` → `selectFeature(id đã chọn)`. Dùng lại cùng instance sau `stop()` không được thử; tạo mới là cách đã chạy.

### Thứ tự lớp

- `map.addLayer` không có `beforeId` đặt overlay **trên** lớp vẽ (A, G): lớp vẽ bị che.
- `beforeId: 'td-polygon'` chỉ đúng cho lớp mới thêm; overlay cũ và overlay bị Lên/Xuống lên đầu vẫn nằm trên lớp vẽ (B, C). Không dùng làm cơ chế chính.
- **Cách chốt:** sau mỗi thay đổi thứ tự hoặc thêm/gỡ overlay và sau mỗi lần dựng lại sau `style.load`, gọi `map.moveLayer(id)` (không `beforeId`) lần lượt cho `td-polygon`, `td-polygon-outline`, `td-linestring`, `td-point`, `td-point-marker` (nếu tồn tại). Thứ tự tương đối được giữ; đúng cả khi overlay thêm trước hay sau khi dựng lại `TerraDraw` (F), và khi gọi giữa lúc đang vẽ dở (E: vẽ tiếp và hoàn tất bình thường).

### Giới hạn và điểm cần FE-25 xử lý

1. **Polygon vẽ dở bị mất khi đổi basemap** (chỉ vùng đã hoàn tất được giữ). Mode vẫn giữ, người dùng vẽ lại từ đầu. Cần báo trên giao diện (toast) hoặc chấp nhận; chưa hỏi người dùng. Đề xuất: chấp nhận và ghi trong spec.
2. Double-click để hoàn tất polygon để lại một polygon dở mới (click thứ hai bắt đầu vùng mới). Cách xử lý đã kiểm: trong `finish` (`action === 'draw'`) gọi ngay `setMode('select')`; polygon dở bị dọn.
3. Xoá vùng bằng Delete không phát `finish` (xem API). FE-25 không được chỉ dựa vào `finish`.
4. Vùng `rectangle` và `polygon` đều là `Polygon` trong snapshot; phân biệt bằng `properties.mode`.
5. Chưa kiểm: cảm ứng, HiDPI, phím Backspace ở mode select, `undoRedo` của terra-draw (không dùng), nhiều vùng chồng nhau khi chọn bằng click, hiệu năng với nhiều trăm đỉnh.
