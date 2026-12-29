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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
