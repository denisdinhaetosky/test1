# INT-03: Kiểm tra đổi basemap theo kịch bản, README và nghiệm thu lại (CR-05)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 120m |
| Phụ thuộc | FE-12, FE-13, FE-14 |
| Spec | `map-viewer-upgrade-spec.md` §17 (toàn bộ), §13; `raster-viewer-spec.md` §10 |

## Mô tả

As the project owner, I want basemap switching tested under rapid switching, uploads and failures on the demo build, with the results recorded and the README updated, so that I know exactly what works, what does not, and what we chose not to support.

Bối cảnh: FE-12..FE-14 kiểm tra từng phần. Task này chạy các kịch bản K1–K11 (spec §17.6) trên bản demo, ghi kết quả "được / không được / không làm", nghiệm thu §17.7 và chạy lại nghiệm thu MVP §10 và Map Viewer §13 vì `useMapLibre`/`useLayers` đã đổi.

## Phạm vi

**Làm:**
1. Test tự động: pytest (không đổi backend, chỉ để chắc không hỏng), Vitest, `npm run build`.
2. Bản demo Docker trên **bản sao sạch** của repo, cổng 18000 (không dùng 8000/5173). Build thêm một bản với `VITE_BASEMAP_STYLE_URL` để kiểm tra mục "Nền cấu hình".
3. Chạy K1–K11 bằng script `playwright-core` + Chrome trên máy (thư mục tạm ngoài repo, xoá sau khi xong). Chặn mạng và làm chậm mạng qua CDP. Ghi kết quả từng kịch bản vào `tasks/integration/PROGRESS.md`.
4. Nghiệm thu 10 tiêu chí §17.7; chạy lại MVP §10 và Map Viewer §13.
5. Kiểm tra lại URL trong danh mục còn trả 200.
6. README: mục Basemap (danh mục, cách chọn, ghi nhớ, tự chuyển "Không nền", `VITE_BASEMAP_STYLE_URL` thành "Nền cấu hình", lưu ý OSM chỉ dùng demo và bên thứ ba thấy vùng đang xem), bảng biến môi trường, giới hạn đã biết (K11, màu vector trên nền tối nếu thấy khó nhìn, OSM có thể chặn không báo trước).
7. Dọn dẹp: xoá mọi container, network, volume, image và bản sao do task này tạo; kiểm tra cổng đã trống; không đụng container/image của người dùng (`test-*`) và tiến trình người dùng tự chạy.

**Không làm:**
- Tính năng mới; sửa lỗi lớn phát hiện được (ghi lại, hỏi trước khi mở rộng phạm vi). Lỗi nhỏ trong phạm vi CR-05 thì sửa và ghi lại.
- Thêm Playwright/E2E vào repo.
- Xoá dataset đã upload trong `storage/`.

## Yêu cầu kỹ thuật

| Kịch bản | Cách giả lập trong script | Đo/kiểm |
|---|---|---|
| K1 | 10 lần `selectOption` liên tiếp không chờ; giữ phím mũi tên trên ô chọn | Nền hiển thị cuối cùng = giá trị ô chọn (`map.getStyle()` hoặc source id); số overlay và `renderOrder` đúng; không lỗi console; không banner |
| K2 | Upload raster lớn, đổi nền khi đang gửi (%) và khi "Đang xử lý" | Upload hoàn tất; dataset mới lên map |
| K3 | Làm chậm style (CDP) để style đang tải đúng lúc upload xong | Layer mới xuất hiện sau `style.load`; camera về bounds dataset mới |
| K4 | Trong lúc style đang tải (làm chậm): ẩn, opacity, Lên/Xuống, gỡ | So state panel với style-layer trên map sau khi tải xong |
| K5 | Chặn URL style của một nền; mở trang với nền đó đã lưu | Tự chuyển "Không nền", banner, overlay còn; `localStorage` vẫn giữ nền đã chọn |
| K6 | Chặn host tile (không chặn style) | Banner câu kiểm tra mạng, không đổi nền |
| K7 | Đổi nền khi đang `flyTo` và ngay sau khi pan | `getCenter`/`getZoom` không nhảy về giá trị của style |
| K8 | Nền OSM, zoom 20–22 | Không có request tới `tile.openstreetmap.org` với z > 19 |
| K9 | Tải lại; ghi `localStorage` id lạ; chặn `localStorage` (init script ném lỗi) | Khôi phục đúng; hai ca sau về mặc định, không lỗi |
| K10 | Đổi nền rồi chuyển ngay sang `/raster-viewer`, quay lại | Không lỗi console |
| K11 | Hai trang (cùng context) chọn hai nền khác nhau, tải lại | Nền của trang ghi sau; ghi nhận là giới hạn |

Chỉ xem các request tới bên thứ ba ở mức cần cho kịch bản; không chạy quét tile diện rộng (chính sách OSM cấm).

## Acceptance Criteria

- [x] AC1: Vitest, pytest, build pass.
- [x] AC2: K1–K10 đạt; K11 đúng như mô tả; mỗi kịch bản có kết quả và bằng chứng ngắn trong `PROGRESS.md`.
- [x] AC3: 10/10 tiêu chí §17.7 đạt.
- [x] AC4: MVP §10 (13/13) và Map Viewer §13 (16/16) vẫn đạt.
- [x] AC5: README cập nhật đúng mục; không viết lại cả file.
- [x] AC6: Dọn sạch tài nguyên do task tạo; cổng 18000/15173 trống; không đụng tài nguyên của người dùng.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT03-01 | Auto | AC1 | — | `docker compose run --rm backend pytest`; `npm run test`; `npm run build` | Pass |
| TC-INT03-02 | Manual | AC2 | Demo cổng 18000, có 2 raster + 1 vector | Chạy K1–K11 | Như bảng Yêu cầu kỹ thuật |
| TC-INT03-03 | Manual | AC3 | Như trên; bản build có `VITE_BASEMAP_STYLE_URL` | Kiểm 10 tiêu chí §17.7 | Đạt |
| TC-INT03-04 | Manual | AC4 | Bản demo | Chạy lại nghiệm thu §10 và §13 (script INT-02) | Đạt |
| TC-INT03-05 | Manual | AC5 | — | Đọc lại README mục Basemap, cấu hình, giới hạn | Đúng với hành vi đã kiểm |
| TC-INT03-06 | Manual | AC6 | Sau khi xong | `docker ps -a`, `docker images`, `netstat` cổng 18000/15173 | Không còn tài nguyên của task |

## Ghi chú / Rủi ro

- Chrome headless cần cờ SwiftShader cho WebGL (như INT-02).
- OpenFreeMap/OSM có thể chậm hoặc chặn trong lúc test; phân biệt lỗi mạng thật với lỗi app bằng cách chạy lại kịch bản.
- Rollback: CR-05 chỉ đổi frontend; revert các commit CR-05 là quay về một nền cố định qua `VITE_BASEMAP_STYLE_URL`. Không có dữ liệu cần migrate (chỉ một key `localStorage`, bị bỏ qua khi revert).

## Kết quả test

**2026-12-29.** Bản sao sạch: `git archive HEAD` (sau FE-14, commit `a36c6d7`) vào thư mục tạm ngoài repo; storage riêng trong bản sao (copy `storage/samples` từ repo, dataset nạp bằng API). Image demo build từ `Dockerfile` (target `demo`) và chạy bằng `docker run` ở cổng **18000** (không dùng `docker compose --profile demo` vì compose của repo gắn cổng 8000 của người dùng; cùng Dockerfile, cùng build arg). Không dùng cổng 8000/5173, không đụng container/image `test-*`.

**AC1 (TC-INT03-01):** pytest **224 passed** (`docker run --rm` image backend, mount `backend/`); Vitest **195 passed** (20 file); `npm run build` (gồm `vue-tsc -b`) sạch. `git status` sạch sau khi chạy pytest.

**AC2 (TC-INT03-02): K1–K11** bằng script `playwright-core` + Chrome thật (SwiftShader), cài ngoài repo (`%TEMP%`) và xoá sau khi xong. Như INT-02: phần cần đối tượng map (`getStyle`, `getCenter`, `isStyleLoaded`) chạy trên Vite dev của **cùng mã nguồn** (cổng 15173) proxy tới backend của bản demo, vì bản production không để lộ map; phần đo bằng DOM và mạng (K1, K5, K8, K9c, K10 và deep link) chạy thêm **trực tiếp trên bản demo** (13/13). K1–K10 đạt, K11 đúng mô tả; bằng chứng từng kịch bản ở bảng trong [PROGRESS.md](PROGRESS.md#kết-quả-kịch-bản-k1k11-int-03-2026-12-29).
- K9c (`localStorage` ném lỗi khi truy cập) chỉ chạy được trên bản demo: Vite dev lỗi trước khi vào app, vì code devtools của `vue-router` (`getTimelineLayersStateFromStorage`, chỉ có ở bản dev) đọc `localStorage` không bọc `try`. Không liên quan tới app; bản production không có đoạn này.
- Giả định MapLibre của FE-13: đúng. K1 (đổi 10 lần không chờ) không để lại style cũ, không lỗi console; không gặp lỗi sprite/glyph trước `style.load` làm tự chuyển nhầm.

**AC3 (TC-INT03-03): 10/10 tiêu chí §17.7.**

| # | Kết quả | Bằng chứng |
|---|---|---|
| 1 | Đạt | Bản mặc định: 6 mục đúng thứ tự, mặc định Positron, không có "Nền cấu hình". Bản build với `VITE_BASEMAP_STYLE_URL=…/styles/liberty`: 7 mục, "Nền cấu hình" đứng đầu, được chọn mặc định, trang chỉ request style Liberty (không request Positron) |
| 2 | Đạt | FE-14 và K1/K4/K7: overlay giữ thứ tự, ẩn/hiện, opacity; mọi layer nền dưới overlay; tâm và zoom không đổi |
| 3 | Đạt | Attribution OpenFreeMap/OpenMapTiles/OpenStreetMap cho vector, "© OpenStreetMap contributors" cho OSM, rỗng cho "Không nền"; luôn không thu gọn (cả hai bản build) |
| 4 | Đạt | K9a, K9b, K9c |
| 5 | Đạt | K5 (lúc đổi và lúc mở trang), K6 |
| 6 | Đạt | K1–K10 đạt, K11 đúng mô tả |
| 7 | Đạt | K8: không có request OSM với z > 19 |
| 8 | Đạt | `<label for>`, `ArrowUp` đổi nền, viền focus thấy rõ; dòng tải `role="status"` (luôn có trong DOM), banner `role="alert"`. Chưa kiểm bằng trình đọc màn hình thật |
| 9 | Đạt | `git diff 0e75e34..HEAD -- backend docs Dockerfile compose.yaml` rỗng; xem AC4 |
| 10 | Đạt | `basemaps.spec` (danh mục, hợp lệ, style, ghi nhớ, nhóm), `basemapSwitcher.spec`, `basemapStatus.spec` (reset), `basemapMessages.spec`, `useLayers.spec` (thêm lại overlay) |

**AC4 (TC-INT03-04): chạy lại §10 và §13** trên bản demo (script mới viết cho CR-05; script INT-02 đã xoá): API **24/24**, UI legacy trên demo và UI map **12/12**.
- §10 #1–#2: RGB không CRS và GeoTIFF upload được; file gốc giống hệt (sha256). #3: thumbnail đúng tỷ lệ, 0 request tile khi tải gallery. #4–#5: hover → đúng 1 request `size=128` cho tile (1,1), di chuyển trong tile không request thêm; popover 128 px. #6: View mở tab mới `/raster-viewer/rasters/{id}/tiles/1/1`, mọi tile ≤ 512 px. #7: raster 1000 × 700, tile (1,1) = 488 × 188, preview 128 × 49. #8: uint16 1 band NoData → `gray`. #9: file cache giữ nguyên (mtime), `If-None-Match` → 304. #10: `UNSUPPORTED_SIZE` 422, `TILE_OUT_OF_RANGE` 404, tham số không phải số 422, id không tồn tại 404, `.png` → `INVALID_FILE_TYPE`, TIFF hỏng → `INVALID_RASTER`, không có stack trace hay đường dẫn máy chủ, gallery không có mục hỏng. #11–#13: demo phục vụ bản build cùng origin; README; test tự động.
- §13 #3: raster không CRS → tile bản đồ 422 `RASTER_NOT_MAP_DISPLAYABLE`. #4: vùng overlay của raster EPSG:3857 khớp `map.project()` của 4 góc bounds, lệch ≤ 2 px (đo bằng so ảnh chụp bật/tắt layer); `geographicBounds` khớp số đã biết. #5–#6: PNG 256 × 256; tile xa raster 200 trong suốt (334 byte). #7: z = 23 → 404; tile zoom 0 của raster 3857 mất 37 ms (bản sửa INT-02 còn đúng). #9: GeoJSON Point/Line/Polygon và Multi; CRS84 cũ được nhận; 5 file lỗi bị từ chối kèm mã. #10–#11: 3 layer, thêm trùng bị bỏ qua, thứ tự map = panel, Lên/Xuống giữ nhóm vector liền nhau, gỡ layer không xoá dataset, thêm lại được. #12: sau `docker restart` danh sách raster/vector và tile giữ nguyên. #13: 20 request đồng thời cùng một tile → 20 × 200 giống nhau, file cache hợp lệ, không file tạm; cache legacy và map-tiles là hai thư mục. #14: ID/z/x/y sai, `..%2F..` → 404/422, file lỗi. #15: mở trực tiếp và refresh `/`, `/raster-viewer` đúng trang.
- Không chạy lại ở INT-03: upload 5 GB, hiệu năng đo (không đổi code backend), `regression pixel tile` và các test sâu của §13 #16 (nằm trong pytest 224).

**AC5:** README cập nhật: mục Basemap viết lại (danh mục, cách chọn, ghi nhớ, tự chuyển "Không nền", lỗi tile, ghi công, quyền riêng tư, OSM chỉ demo, tự host), bảng biến môi trường (`VITE_BASEMAP_STYLE_URL`), giới hạn đã biết (K11, tải lại tile/GeoJSON, màu vector, OSM có thể chặn), rollback CR-05. Không viết lại cả file.

**AC6 (TC-INT03-06): dọn dẹp:** xem mục "Dọn dẹp" ngay dưới.

**Kiểm lại URL danh mục (scope mục 5):** 4 style OpenFreeMap và `tile.openstreetmap.org/0/0/0.png` trả HTTP 200 ngày 2026-12-29 (trước khi bắt đầu và lúc kết thúc).

**Quan sát (không phải lỗi, không sửa):**
- Khi không còn attribution (nền "Không nền"), MapLibre chỉ ẩn khung bằng class `maplibregl-attrib-empty` và để nguyên chữ cũ trong DOM; kiểm bằng chữ hiển thị chứ không phải `textContent`.
- Script nghiệm thu lần đầu có lỗi của script (không phải của app): nhận dạng style theo `name` (4 style OpenFreeMap không có `name`), `getStyle()` trả `undefined` khi đang tải, hai `vector_mixed.geojson` cùng tên trong danh sách dataset do script API tải thêm một bản, nút "đã thêm" dùng `aria-disabled` nên cần `force`.
- Màu vector trên Dark/OSM: màu đỏ nhìn rõ; 5 màu còn lại chưa xem.
- Chưa kiểm tra: HiDPI; trình đọc màn hình thật; Chrome có cửa sổ (WebGL dùng SwiftShader); `docker compose --profile demo` (thay bằng `docker build` + `docker run` cùng Dockerfile, xem trên).

### Dọn dẹp (TC-INT03-06)

Đã xoá: container `claude-cr05-backend` (backend dev cổng 18000), `claude-int03-demo` và `claude-int03-demo-cfg`; image `claude-int03-demo` và `claude-int03-demo-cfg`; tiến trình Vite cổng 15173 (PID 2128, do task này chạy); bản sao sạch và thư mục `playwright-core` trong `%TEMP%`; các script tạm. Kiểm tra sau cùng: cổng 18000 và 15173 trống; `docker ps -a` chỉ còn `test-backend-1` và `test-frontend-1`; `docker images` chỉ còn `test-backend`, `test-frontend`, `test-demo`; không có network hay thư mục tạm của task. Không đụng tới container, image và tiến trình của người dùng (cổng 8000/5173). Cache build của Docker không bị xoá (dùng chung với người dùng). Dataset trong `storage/` của repo không bị thay đổi: bản demo dùng storage riêng trong bản sao sạch.
