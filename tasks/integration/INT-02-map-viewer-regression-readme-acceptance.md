# INT-02: Regression, Docker demo, README và nghiệm thu Map Viewer (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 120m |
| Phụ thuộc | SH-02, BE-05..BE-08, FE-08..FE-11 |
| Spec | `map-viewer-upgrade-spec.md` §4, §12 bước 8, §13 (toàn bộ), §14, §16 |

## Mô tả

As the project owner, I want the Map Viewer upgrade checked end to end on the demo build, with the legacy viewer still working and a README that explains the new setup, so that the upgrade can be demonstrated and its limits are known.

Bối cảnh: các task trước kiểm tra từng phần. Task này chạy toàn bộ tiêu chí §13 trên bản demo Docker (FastAPI phục vụ bản build), chạy lại test legacy, đo hiệu năng và cập nhật tài liệu. Theo spec §16 #4, legacy không có việc mới; chỉ kiểm tra để phát hiện hỏng code dùng chung.

## Phạm vi

**Làm:**
1. Chạy toàn bộ test tự động: pytest, Vitest, `npm run build`.
2. Build và chạy bản demo trên **bản sao sạch** của repo (như INT-01): `docker compose --profile demo up --build demo`.
3. Nghiệm thu 16 tiêu chí §13 bằng script `playwright-core` + Chrome trên máy (cài ngoài repo, xóa sau khi xong) và lệnh `curl`. Ghi kết quả vào `tasks/integration/PROGRESS.md`.
4. Regression legacy: gallery ở `/raster-viewer`, hover preview 128 px, detail 512 px cùng vùng, cache tile legacy, redirect URL cũ.
5. Đo hiệu năng: thời gian tile cache miss/hit trên ít nhất một raster lớn (dùng số đo của BE-07 nếu đã có, chạy lại trên bản demo).
6. Cập nhật `README.md` và `docs/api-contract.md` (nếu còn thiếu so với code).
7. Kiểm tra `Dockerfile`/`compose.yaml`: image demo có rio-tiler; `VITE_BASEMAP_STYLE_URL` truyền được lúc build (build arg) nếu cần đổi basemap.

**Không làm:**
- Tính năng mới, redesign legacy.
- Thêm Playwright/E2E vào repo.
- Xóa raster hay vector người dùng đã upload trong `storage/` (theo quyết định INT-01, giữ lại dữ liệu nghiệm thu).

## Yêu cầu kỹ thuật

**README (tiếng Việt, theo quy ước dự án):** cập nhật các mục sẵn có, không viết lại cả file. Nếu README có thay đổi chưa commit của người dùng thì chỉ sửa đúng các phần liên quan.
- "Cách hoạt động": Map Viewer ở `/`, Raster Viewer ở `/raster-viewer`; hai loại tile độc lập (pixel 512 và XYZ 256).
- "Cấu hình (biến môi trường)": thêm `MAX_UPLOAD_BYTES` (5 GB), `MAX_RASTER_DIMENSION` (0 = không giới hạn), `MAP_MAX_ZOOM` (22), `MAX_VECTOR_BYTES`, `MAX_VECTOR_FEATURES`, `MAX_VECTOR_POSITIONS`, `VITE_BASEMAP_STYLE_URL` (build-time; đổi thì build lại). Nhắc: hằng số giới hạn ở `frontend/src/lib/config.ts` phải khớp nếu đổi env.
- Basemap: OpenFreeMap Positron, cần internet; request tile basemap đi thẳng tới OpenFreeMap (bên thứ ba thấy vùng đang xem), vì vậy không dùng dữ liệu nhạy cảm với cấu hình mặc định.
- "File mẫu": thêm raster EPSG:3857 và các GeoJSON mẫu; bounds đã biết để kiểm tra vị trí.
- "Giới hạn đã biết": không hỗ trợ dữ liệu qua kinh tuyến 180°, GCP/RPC, `GeometryCollection`; không phát hiện được GeoJSON bị đảo lon/lat ở vùng kinh độ trong ±90; overlay che nhãn basemap; hủy upload ở giai đoạn xử lý không dừng server; upload chiếm khoảng 2 lần dung lượng file trên đĩa tạm, cộng file `.ovr`; file vượt giới hạn vẫn bị nhận hết rồi mới trả 413 (frontend chặn trước); legacy có thể chậm khi map đang tải nhiều tile; layer không lưu sau khi refresh.
- Cache: `storage/{id}/cache/tiles/` (legacy) và `storage/{id}/cache/map-tiles/{version}/` (bản đồ); không tự dọn; xóa thư mục cache bất kỳ lúc nào để dọn, tile sẽ được tạo lại khi cần. Vector ở `storage/vectors/`.
- Kết quả đo hiệu năng (bảng ngắn).
- Kích thước image backend trước và sau khi thêm rio-tiler (số từ SH-02).
- "Rollback và reset": quay về bản trước CR-04 bằng `git checkout` commit trước CR-04; dữ liệu trong `storage/` vẫn dùng được với legacy (field mới bị bỏ qua); có thể xóa `storage/vectors/`, `storage/*/cache/map-tiles/` và các file `original.tif.ovr`.

**Smoke/health check của bản demo:** `GET /api/health` 200; `GET /` trả `index.html`; một tile map trả PNG 256 × 256; `GET /api/vectors` 200.

**Deep link:** refresh trực tiếp `/raster-viewer` và `/raster-viewer/rasters/{id}/tiles/0/0` trên bản demo → trang đúng (FastAPI trả `index.html` cho path không phải `/api`). Path `/api/...` không tồn tại vẫn trả 404 JSON.

## Acceptance Criteria

- [ ] AC1: pytest, Vitest, `npm run build` pass; ghi số test.
- [ ] AC2: Bản demo trên bản sao sạch build và chạy được; smoke check đạt.
- [ ] AC3: Cả 16 tiêu chí §13 đạt, có bằng chứng (lệnh, ảnh chụp hoặc kết quả script) ghi trong PROGRESS.
- [ ] AC4: Regression legacy đạt.
- [ ] AC5: README và API contract khớp với code; có hướng dẫn cấu hình basemap, chạy app, chạy test, giới hạn đã biết, rollback.
- [ ] AC6: Có bảng thời gian tile cache miss/hit.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT02-01 | Auto | AC1 | — | `docker compose run --rm backend pytest -q`; `cd frontend && npm run test && npm run build` | Pass |
| TC-INT02-02 | Manual | AC2 | Bản sao sạch của repo | `docker compose --profile demo up --build demo`; smoke check | Đạt |
| TC-INT02-03 | Manual | AC3 | Bản demo | §13 mục 1: mở `/`, zoom/pan, attribution | Đạt |
| TC-INT02-04 | Manual | AC3, AC4 | Bản demo | §13 mục 2: legacy ở `/raster-viewer`: upload, thumbnail, hover 128, detail 512 cùng vùng, cache tile (lần hai không render lại), redirect URL cũ | Đạt |
| TC-INT02-05 | Manual | AC3 | Bản demo | §13 mục 3: TIFF không CRS xem được ở legacy, không thêm được lên map | Đạt |
| TC-INT02-06 | Manual | AC3 | Mẫu EPSG:3857, EPSG:4326, UTM | §13 mục 4: overlay đúng vị trí (so `map.project` của các góc bounds đã biết với vị trí pixel của overlay, và đối chiếu bờ biển/đường của basemap) | Đạt |
| TC-INT02-07 | Manual | AC3 | Như trên | §13 mục 5: pan/zoom → request XYZ; PNG 256 × 256; không có seam rõ giữa các tile | Đạt |
| TC-INT02-08 | Manual | AC3 | Raster có NoData, tile biên | §13 mục 6: vùng ngoài raster và NoData trong suốt, thấy basemap bên dưới; tile ngoài raster không lỗi | Đạt |
| TC-INT02-09 | Manual | AC3 | — | §13 mục 7: `minZoom`/`maxZoom` trong metadata hợp lý; zoom vượt `maxZoom` không request thêm | Đạt |
| TC-INT02-10 | Manual | AC3 | Raster 1 band, RGB, uint16 | §13 mục 8: render nhất quán với thumbnail hoặc báo không hỗ trợ rõ ràng | Đạt |
| TC-INT02-11 | Manual | AC3 | GeoJSON mẫu | §13 mục 9: file hỗn hợp hiển thị đúng; các file lỗi có thông báo phù hợp | Đạt |
| TC-INT02-12 | Manual | AC3 | 2 raster + 1 vector | §13 mục 10: Lên/Xuống đổi thứ tự giữa các loại, nhóm vector liền nhau, basemap ở dưới | Đạt |
| TC-INT02-13 | Manual | AC3 | Như trên | §13 mục 11: Hiện/ẩn, opacity, Zoom tới, Gỡ; Gỡ không xóa dataset; không tạo trùng | Đạt |
| TC-INT02-14 | Manual | AC3 | Đã upload dữ liệu | §13 mục 12: restart container demo; dữ liệu, metadata, cache còn, mở lại được | Đạt |
| TC-INT02-15 | Manual | AC3 | — | §13 mục 13: cache hit map tile (mtime không đổi); `cache/tiles` và `cache/map-tiles` tách biệt; request đồng thời không làm hỏng file | Đạt |
| TC-INT02-16 | Manual | AC3 | — | §13 mục 14: `curl` với ID sai, z/x/y sai, file lỗi, file quá giới hạn (env nhỏ), ID dạng `../` → lỗi đúng contract, không mở path tùy ý, không có stack trace | Đạt |
| TC-INT02-17 | Manual | AC3, AC5 | — | §13 mục 15: dev chạy được; build pass; refresh trực tiếp các route trên demo đúng; README đủ | Đạt |
| TC-INT02-18 | Manual | AC3 | — | §13 mục 16: đối chiếu danh sách test tự động (metadata/CRS/bounds, tile matrix validation, reprojection, tile biên trong suốt, cache hit, vector, regression pixel tile) | Đủ |
| TC-INT02-19 | Manual | AC6 | Raster lớn có CRS | Đo tile cache miss (z thấp, `maxZoom`) và cache hit trên bản demo | Ghi bảng |

## Ghi chú / Rủi ro

- Script Chrome headless cần WebGL (cờ SwiftShader, xem FE-08). Nếu không chạy được WebGL headless, chạy Chrome có cửa sổ và ghi lại.
- Không dừng các container dev người dùng đang chạy; bản demo dùng cổng 8000, nên nếu `test-backend-1` đang giữ cổng 8000 thì chạy demo ở cổng khác (ví dụ override `ports`) thay vì dừng container của người dùng.
- Kiểm tra trên Windows host như trước; HiDPI chưa kiểm tra (giới hạn đã biết của MVP).

### Việc chuyển từ review CR-04 (2026-12-28)

- **README:** ghi rằng cache tile bản đồ (`cache/map-tiles/`) không có giới hạn dung lượng và nhận z tới 22, nên request tự động trong vùng raster có thể làm đầy đĩa; cách dọn: xóa thư mục đó.
- **Quyết định còn mở (BE-06):** tính bù hiện lưu vĩnh viễn `REPROJECTION_FAILED` kể cả khi lỗi chỉ là tạm thời (file bị khóa, hết file handle). Có thể chỉ lưu khi file thiếu hoặc hỏng, còn lỗi khác thì không ghi và thử lại lần sau.
- **Chưa có test:** (a) dọn thư mục khi upload vector lỗi sau khi đã tạo thư mục (đã thêm `test_failed_save_leaves_no_dataset`); (b) render tile ở zoom thấp qua `.ovr` do backend tạo (palette, NoData); (c) render tile cho raster toàn cầu bị cắt bounds; (d) test lỗi tạo overview kiểm tra thêm sha256 file gốc không đổi.
- **Ghi chú nhỏ:** raster dùng kinh độ 0–360 (ví dụ 190–200°) nhận mã `CROSSES_ANTIMERIDIAN` dù không cắt kinh tuyến 180°; chỉ mã lý do gây hiểu nhầm.
- **README (từ FE-10):** `map.maxZoom` được lưu lúc upload hoặc tính bù, nên đổi `MAP_MAX_ZOOM` chỉ có hiệu lực với raster upload sau đó; muốn áp dụng cho raster cũ thì xóa field `mapDisplayable` trong `metadata.json` (backend tính bù khi thiếu field này) hoặc upload lại.
- **Chưa kiểm (từ FE-10):** banner basemap tắt khi style/tile basemap tải được lại sau lỗi (logic đã viết, chưa giả lập bằng Chrome).

## Kết quả test

**2026-12-29.** Bản sao sạch: `git archive HEAD` vào thư mục tạm ngoài repo, `docker compose --profile demo up --build` ở cổng **18001** (project compose riêng `int02demo`, storage riêng trong bản sao), không dùng cổng 8000/5173.

**AC1 (TC-INT02-01):** pytest **224 passed** (`docker compose run --rm backend pytest -q`); Vitest **161 passed** (17 file); `npm run build` (gồm `vue-tsc -b`) sạch.

**AC2 (TC-INT02-02):** build image demo thành công (587 MB), container `healthy`. Smoke: `GET /api/health` 200; `GET /` và `/raster-viewer` trả `index.html`; `GET /api/vectors` 200; tile bản đồ trả PNG 256 × 256 (xem #5).

**AC3: 16 tiêu chí §13.** Hai script `playwright-core` + Chrome thật (SwiftShader) và `fetch`, cài ngoài repo (`%TEMP%`) và dọn sau khi xong. Phần cần đối tượng map (`getStyle`, `project`, `queryRenderedFeatures`) chạy trên Vite dev của **cùng mã nguồn** nhưng proxy tới backend của bản demo (bản production không để lộ đối tượng map); phần còn lại chạy trực tiếp trên bản demo (`[demo]`). Số kiểm tra: API 33 + 23 + 5 (sau restart), UI demo/dev 38 + 6; 2 mục đầu không đạt là lỗi của script (xem cuối mục này), đã chạy lại và đạt.

| # | Kết quả | Bằng chứng |
|---|---|---|
| 1 | Đạt | `[demo]` `/`: 1 canvas map; attribution "OpenFreeMap © OpenMapTiles Data from OpenStreetMap"; nút zoom và kéo chuột đổi ảnh bản đồ; 11 request tới OpenFreeMap; không có banner lỗi |
| 2 | Đạt | `[demo]` `/raster-viewer`: upload `rgb_4096x4096.tif` qua giao diện, thumbnail đúng, 0 request tile khi tải gallery; hover → đúng 1 request `size=128`, ảnh preview 128 px; View mở tab mới `/raster-viewer/rasters/{id}/tiles/2/2` với tile 512 px; mở lại không ghi lại file cache (mtime không đổi); `/rasters/{id}/tiles/0/0` redirect sang `/raster-viewer/rasters/{id}/tiles/0/0` |
| 3 | Đạt | `rgb_1000x700.tif`: `mapDisplayable=false`, `mapReason=NO_CRS`, `map=null`; tile bản đồ → 422 `RASTER_NOT_MAP_DISPLAYABLE`; tile legacy 128 px vẫn có; trong danh sách dataset nút tắt kèm lý do, không có link; không bao giờ có trên map |
| 4 | Đạt | EPSG:3857 (Hà Nội), EPSG:32648 (UTM, Campuchia), EPSG:4326 (Singapore) và palette EPSG:3857: vùng ảnh khác nhau giữa bật/tắt layer (đối chiếu ảnh chụp) khớp `map.project()` của 4 góc bounds trong ±6 px (ví dụ 3857: vùng (498,38)–(1187,729), góc chiếu (499,40)–(1187,728)); `geographicBounds` của raster 3857 = [105.6419, 21.0641, 105.8259, 21.2357], trùng số tính độc lập ở SH-02 |
| 5 | Đạt | Mọi request tile là `/map-tiles/{z}/{x}/{y}.png?v=r1-m1`; mọi response `image/png` 256 × 256 (đọc IHDR); ảnh chụp không thấy đường nối giữa tile (gradient liên tục qua nhiều tile) |
| 6 | Đạt | Tile ở góc tây bắc: ngoài raster alpha 0, trong raster alpha 255; khối NoData (uint16, nodata 0) alpha 0; tile xa raster → 200 PNG hoàn toàn trong suốt, không lỗi |
| 7 | Đạt | `minZoom`=0, `maxZoom` 13–14 cho raster 10–20 m; zoom bản đồ lên 22 → request lớn nhất z=14 (bằng `maxZoom`); z=23 → 404 `TILE_OUT_OF_RANGE`; zoom ra 1 không lỗi. **Phát hiện và đã sửa:** tile zoom thấp của raster EPSG:3857 mất 2 giây (7 mức dưới zoom gốc) đến hàng giờ (zoom 0), xem "Lỗi tìm thấy" |
| 8 | Đạt | Màu trung bình của tile bản đồ = màu trung bình thumbnail legacy: RGB 3857 (72,80,99 = 72,80,99), RGB UTM (127,127,90 = 127,127,90), 1 band uint16 NoData (128 = 128); palette chỉ có đúng 4 màu của colormap; raster 1 band uint16 render `gray` |
| 9 | Đạt | `vector_mixed.geojson` qua giao diện: `queryRenderedFeatures` fill 3, outline 3, line 2, circle 2; `data.geojson` có đủ Point, LineString, Polygon và Multi; CRS84 cũ được nhận; file lỗi qua giao diện có thông báo tiếng Việt: JSON cắt cụt (400 `INVALID_GEOJSON`), `GeometryCollection`, rỗng (422 `EMPTY_GEOJSON`), UTM không `crs`, CRS EPSG:3857 (422 `UNSUPPORTED_GEOJSON`); không thêm layer nào |
| 10 | Đạt | 2 raster + 1 vector: thứ tự style-layer của map = panel đảo ngược; vector ở trên cùng, giữa, dưới cùng đều có 4 style-layer liền nhau; mọi layer basemap ở dưới mọi overlay |
| 11 | Đạt | Bật/tắt (`visibility` `none`), opacity 50% (`raster-opacity` 0,5), Zoom tới (tâm map về Hà Nội), Gỡ (source và style-layer mất; dataset vẫn trong danh sách, thêm lại được); thêm trùng không tạo source/layer mới |
| 12 | Đạt | Restart container demo: cùng 21 raster, cùng vector, metadata giống từng byte, file cache tile còn (mtime không đổi), tile và thumbnail vẫn phục vụ đúng; metadata vector có `featureCount` 8 |
| 13 | Đạt | 20 request đồng thời cùng một tile chưa cache → 20 × 200 cùng nội dung, file cache là PNG hợp lệ, không còn file tạm; request lại: nội dung và mtime không đổi, `If-None-Match` → 304, `Cache-Control: public, max-age=31536000, immutable`; `cache/tiles` và `cache/map-tiles` là hai thư mục riêng |
| 14 | Đạt | 404 cho ID không tồn tại, không phải UUID, và `..%2F..%2Fetc%2Fpasswd` (`RASTER_NOT_FOUND`/`VECTOR_NOT_FOUND`; path chứa `%2F` bị router từ chối với `NOT_FOUND`, không mở file nào); `z` = −1 / 23, `x` = 2^z, `y` âm → 404 `TILE_OUT_OF_RANGE`; `a/b/c` → 422 `INVALID_REQUEST`; `v` sai → vẫn 200, `no-cache`; TIFF hỏng → 400 `INVALID_RASTER`; PNG đặt tên `.png` → 400 `INVALID_FILE_TYPE`; upload lỗi không để lại dataset (danh sách không đổi); mọi lỗi đúng contract, không có stack trace hay đường dẫn máy chủ. Vượt giới hạn (container tạm từ image demo, `MAX_UPLOAD_BYTES=1000`, `MAX_VECTOR_BYTES=500`, `MAX_VECTOR_FEATURES=2`): 413 `FILE_TOO_LARGE` (raster và vector), 413 `GEOJSON_TOO_COMPLEX` |
| 15 | Đạt | `[demo]` mở trực tiếp và refresh `/`, `/raster-viewer`, `/raster-viewer/rasters/{id}/tiles/0/0` đều đúng trang; `/api/does-not-exist` → 404 JSON (`NOT_FOUND`); `index.html` `no-cache`. Dev (Vite + backend Docker) chạy được suốt quá trình. README cập nhật |
| 16 | Đủ | **metadata/CRS/bounds:** `test_geo.py` (15, gồm 3 ca mới về lỗi đọc file). **tile matrix:** `test_map_tile.py::test_error_cases`, `test_max_zoom_setting_limits_z`, `test_overzoom_returns_a_tile`. **reprojection:** `test_corner_tile_is_positioned_and_transparent_outside` (4326, 3857, UTM). **tile biên trong suốt:** cùng test đó, `test_nodata_is_transparent`, `test_nan_...`, `test_alpha_band_...`, `test_tile_not_touching_the_raster_is_empty_and_cheap`. **cache hit:** `test_cache_hit_does_not_open_the_raster`, `test_concurrent_requests_leave_a_valid_cache_file`, `test_http_cache_headers_and_etag`. **vector:** `test_vector.py` (24). **regression pixel tile:** `test_neighbouring_tiles_share_the_same_stretch`, `test_palette_colours_come_from_the_colormap`, `test_single_band_tile_is_gray_with_alpha`, cùng `test_render.py`, `test_tiles.py` của legacy. Frontend: `layerStack`, `layerStyles`, `layerSync`, `useLayers`, `datasets`, `mapReasonMessages`… (161 test) |

**AC4: Regression legacy:** đạt, xem #2 (gallery, hover 128 px, detail 512 px, cache tile legacy, redirect URL cũ) và pytest (toàn bộ test của legacy nằm trong 224 test, đều pass).

**AC5: README và API contract:** README cập nhật theo danh sách của task (cách hoạt động, cấu hình, basemap, file mẫu và bounds, giới hạn, cache, hiệu năng, kích thước image, rollback). `docs/api-contract.md` khớp code: so sánh mã lỗi trong code với contract, không có mã nào thiếu; không cần sửa. `Dockerfile`/`compose.yaml`: image demo có rio-tiler (`requirements.txt`); thêm build arg `VITE_BASEMAP_STYLE_URL` (kiểm bằng `docker compose config`).

**AC6 (TC-INT02-19): thời gian tile** (bản demo, 3 tile mỗi mức zoom, lấy giá trị lớn nhất của tile có dữ liệu; chi tiết trong README mục Hiệu năng): raster 4326 12 000 × 12 000 (432 MB): cache miss 47–187 ms, hit 5–14 ms; raster 3857 8 000 × 8 000 (192 MB): miss 40–111 ms, hit 4–13 ms. Upload và xử lý (gồm tạo `.ovr`): 7,9 s và 3,9 s.

### Lỗi tìm thấy và đã sửa trong INT-02

1. **Tile zoom thấp của raster EPSG:3857 cực chậm (BE-07).** Lỗi lộ ra khi gọi `/map-tiles/0/0/0.png` của raster 3857 mẫu: request treo quá 5 phút và giữ 300% CPU (client bỏ cuộc thì server vẫn chạy tiếp). Đo trên raster 1024 px: 0,15 s ở 5 mức dưới zoom gốc, 2,1 s ở 7 mức, 39 s ở 9 mức; zoom 0 là hàng giờ. Nguyên nhân: raster đã ở CRS của lưới tile nên không qua WarpedVRT; GDAL lấy trung bình mọi pixel nguồn của cửa sổ rất lớn, kể cả vùng trống quanh raster. Raster ở CRS khác (UTM, 4326) đi qua warp và luôn nhanh (≤ 0,02 s). Sửa: với `average` và raster cùng CRS với lưới, dùng `nearest` khi zoom thấp hơn zoom gốc trên 5 mức (`MAX_AVERAGED_LEVELS`); tile `z=0` nay 0,06 s. Test mới: `test_low_zoom_tiles_are_fast_in_every_crs` (3 CRS × 6 mức, mỗi tile dưới 3 giây) và `test_raster_still_visible_just_beyond_the_averaged_levels`. Không tăng `MAP_RENDER_VERSION`: các tile đã cache vẫn là hình đúng của cùng dữ liệu. Chưa kiểm tra được trực tiếp rằng test mới sẽ fail trên mã cũ (mã cũ treo hàng giờ ở zoom 0); bằng chứng là các số đo ở trên.
2. **BE-06 lưu vĩnh viễn `REPROJECTION_FAILED` kể cả khi lỗi tạm thời** (mục "quyết định còn mở" của review): sửa theo đề xuất, chỉ lưu khi file thiếu hoặc GDAL không nhận ra định dạng; lỗi khác chỉ báo cho request đó và thử lại lần sau. Test mới: `test_transient_read_failure_is_not_stored` (fail trên mã cũ, đã kiểm), `test_missing_original_is_stored_and_not_retried`, `test_corrupt_original_is_stored_and_not_retried`. Nhận biết "file hỏng" bằng chuỗi "supported file format" trong lỗi của GDAL; nếu GDAL đổi câu chữ thì lỗi hỏng file sẽ được thử lại mỗi request (an toàn, chỉ tốn thời gian).

### Test bổ sung theo review

(b) `test_low_zoom_palette_tile_through_external_overviews` và `test_low_zoom_gray_tile_through_external_overviews` (palette và NoData đọc qua `.ovr`); (c) `test_global_raster_tiles_are_fully_covered`; (d) `test_overview_failure_does_not_fail_the_upload` kiểm thêm sha256 file gốc không đổi.

### Ghi chú về script nghiệm thu

- Lần chạy đầu có 2 kết quả không đạt do script: (1) so vùng ảnh khác nhau trên toàn trang nên ô checkbox đổi trạng thái ở panel làm lệch cạnh trái; chạy lại chỉ so vùng map: 4/4 đạt. (2) Kiểm tra "thumbnail mới nhất ở đầu" chạy trước khi gallery cập nhật; chạy lại sau khi trang ổn định: đạt. Ngoài ra script API gặp 2 giả định sai về dữ liệu mẫu (mẫu uint16 là UTM có CRS; UTM `x=500000` là kinh tuyến 105°E), đã sửa script, không sửa app.
- Sau khi restart, danh sách vector có thêm 1 mục so với trạng thái lưu trước đó: đó là `vector_polygon_legacy_crs84.geojson` do chính script upload ở bước kế (kiểm tra `missing = 0`).
- Mục "Chưa kiểm" của FE-10 (banner basemap tắt khi tải lại được) đã được kiểm bằng Chrome từ FE-10 (xem FE-10); không kiểm lại riêng ở đây.
- Chưa kiểm tra: HiDPI; trình đọc màn hình thật; Chrome không headless (WebGL dùng SwiftShader).
