# Integration — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 11 | [x] | [INT-01](INT-01-build-serve-readme-acceptance.md) | Serve build, Docker demo, README, nghiệm thu | 45m | SH-01, BE-01..04, FE-01..05 |
| 23 | [x] | [INT-02](INT-02-map-viewer-regression-readme-acceptance.md) | Regression, Docker demo, README, nghiệm thu Map Viewer (CR-04) | 120m | SH-02, BE-05..08, FE-08..11 |
| 27 | [x] | [INT-03](INT-03-basemap-switch-stress-acceptance.md) | Kịch bản đổi basemap, README, nghiệm thu lại (CR-05) | 120m | FE-12..14 |
| 41 | [ ] | [INT-04](INT-04-redesign-regression-acceptance.md) | Regression, kiểm tra giao diện, README, nghiệm thu (CR-06, CR-07, CR-08) | 185m | SH-03, FE-15..24, BE-09, BE-10 |
| 52 | [x] | [INT-05](INT-05-region-ndvi-acceptance.md) | Regression, README, nghiệm thu (CR-09) | 150m | SH-04, SH-05, BE-11..14, FE-25..28, FE-30 (FE-29 hoãn) |
| 62 | [x] | [INT-06](INT-06-result-layer-acceptance.md) | Regression, README, nghiệm thu (CR-10) | 120m | BE-15..BE-17, SH-06, FE-34..FE-37 |
| 73 | [x] | [INT-07](INT-07-refinements-acceptance.md) | Regression, README, nghiệm thu (CR-11, CR-12) | 135m | SH-07, BE-18..BE-20, FE-38..FE-42 |

## Checklist

- [x] **INT-01** — Serve build, Docker demo, README, nghiệm thu
- [x] **INT-02** — Regression, Docker demo, README, nghiệm thu Map Viewer (CR-04)
- [x] **INT-03** — Kịch bản đổi basemap, README, nghiệm thu lại (CR-05)
- [ ] **INT-04** — Regression, kiểm tra giao diện, README, nghiệm thu (CR-06, CR-07, CR-08)
- [x] **INT-05** — Regression, README, nghiệm thu (CR-09)
- [x] **INT-06** — Regression, README, nghiệm thu (CR-10)
- [x] **INT-07** — Regression, README, nghiệm thu (CR-11, CR-12)

## Nghiệm thu cuối (§10 của spec)

Chạy trên bản demo Docker trong INT-01 (TC-INT01-09). Đánh dấu khi đạt:

- [x] 1. Upload thành công TIFF RGB không CRS và GeoTIFF có CRS.
- [x] 2. File gốc giữ nguyên; metadata + thumbnail còn sau restart.
- [x] 3. Gallery đúng thumbnail và tỷ lệ; không tải tile trước.
- [x] 4. Hover đúng tile; không request lại khi cùng tile.
- [x] 5. Tooltip 128 px, click được View (button nổi bật); click tile trên thumbnail hoặc ảnh preview cũng mở (CR-02, FE-06).
- [x] 6. View mở tab mới, cùng vùng, tối đa 512 px mỗi tile; căn giữa tile đã chọn, tải tile lân cận theo khung nhìn, tải tiếp khi cuộn/kéo (CR-01).
- [x] 7. Tile biên đúng với raster không chia hết cho tile size.
- [x] 8. 1 band / 16-bit / NoData render đúng quy tắc hoặc báo lỗi rõ ràng.
- [x] 9. Request trùng dùng lại cache.
- [x] 10. Lỗi rõ ràng cho size/tọa độ/upload không hợp lệ.
- [x] 11. Chạy được dev; FastAPI serve được bản build.
- [x] 12. Có README.
- [x] 13. Có test tối thiểu (tile window, tile biên, upload/metadata, render, cache hit).

## Nghiệm thu Map Viewer (§13 của spec CR-04)

Chạy trên bản demo Docker trong INT-02. Đánh dấu khi đạt:

- [x] 1. Homepage MapLibre + OpenFreeMap; zoom/pan; attribution còn.
- [x] 2. Raster Viewer cũ ở route riêng; upload, thumbnail, hover 128, detail 512 cùng vùng, cache tile vẫn hoạt động.
- [x] 3. TIFF không CRS xem được ở legacy, không lên map sai vị trí.
- [x] 4. GeoTIFF EPSG:3857 và ít nhất một CRS khác nằm đúng vị trí.
- [x] 5. MapLibre request XYZ; PNG 256 × 256 đúng phạm vi, không seam rõ.
- [x] 6. Tile một phần ngoài raster, NoData, mask/alpha trong suốt; tile ngoài raster không lỗi.
- [x] 7. Min/max zoom hợp lý; overzoom không sinh tile vô hạn.
- [x] 8. 1 band, RGB, dữ liệu nhiều bit render nhất quán hoặc báo không hỗ trợ rõ.
- [x] 9. GeoJSON point/line/polygon/multi đúng vị trí; nhiều kiểu trong một file; lỗi có feedback.
- [x] 10. ≥ 2 raster + 1 vector; Move Up/Down đúng giữa các loại; nhóm vector không tách; basemap dưới cùng.
- [x] 11. Visibility, opacity, zoom-to-layer, remove; remove không xóa dataset; không trùng source/layer.
- [x] 12. Upload, metadata, cache, dữ liệu còn sau restart.
- [x] 13. Cache hit tái sử dụng PNG; cache legacy và XYZ tách biệt; ghi cache không hỏng khi đồng thời.
- [x] 14. ID, z/x/y sai, file lỗi, quá giới hạn được validate; không mở path tùy ý.
- [x] 15. Dev/build; direct navigation và refresh đúng route trên demo; README đủ.
- [x] 16. Test tự động tối thiểu cho metadata/CRS/bounds, tile matrix, reprojection, tile biên trong suốt, cache hit, vector, regression pixel tile.

## Nghiệm thu đổi basemap (§17.7 của spec CR-05)

Chạy trên bản demo Docker trong INT-03. Đánh dấu khi đạt:

- [x] 1. Ô chọn đúng danh mục §17.1 (có "Nền cấu hình" khi đặt `VITE_BASEMAP_STYLE_URL`); nền mặc định đúng.
- [x] 2. Đổi vector ↔ raster ↔ không nền: overlay giữ thứ tự, ẩn/hiện, opacity; basemap dưới cùng; camera giữ nguyên.
- [x] 3. Attribution đúng theo nền, luôn hiện đầy đủ.
- [x] 4. Lựa chọn được nhớ sau khi tải lại; id lạ hoặc `localStorage` bị chặn → nền mặc định.
- [x] 5. Lỗi style → tự chuyển "Không nền", overlay vẫn hiện, banner nêu tên, không ghi lựa chọn tự động; lỗi tile → chỉ banner.
- [x] 6. Kịch bản K1–K10 (§17.6) đạt; K11 đúng như mô tả.
- [x] 7. Basemap raster không request tile vượt `maxzoom`.
- [x] 8. Ô chọn có nhãn, dùng được bằng bàn phím; trạng thái tải và banner có `role`.
- [x] 9. Backend, API, storage không đổi; MVP §10 và Map Viewer §13 vẫn đạt.
- [x] 10. Test tự động cho danh mục, bộ điều khiển đổi nền, thêm lại overlay.

### Kết quả kịch bản K1–K11 (INT-03, 2026-12-29)

| # | Kịch bản | Kết quả (được / không được / không làm) | Bằng chứng |
|---|---|---|---|
| K1 | Đổi nền liên tục | Được | 10 lần `selectOption` không chờ rồi 8 lần `ArrowUp`: chỉ nền cuối hiển thị (dấu vân tay danh sách layer của nền trùng với lần tải riêng), 6 style-layer overlay đủ và đúng thứ tự, không banner, không lỗi console. Trên bản demo production: overlay được request lại sau lần đổi cuối |
| K2 | Đổi nền khi đang upload | Được | Upload GeoTIFF 16,7 MB (giới hạn băng thông 2 MB/s), đổi nền ở 7% và ở giai đoạn "Đang xử lý": upload hoàn tất, layer mới lên map, nền cuối đúng |
| K3 | Upload xong lúc style đang đổi | Được | Làm chậm style 4 s; upload GeoJSON xong khi style còn đang tải: layer xuất hiện sau `style.load`, camera ở vùng dataset mới (zoom 4,6) |
| K4 | Sửa layer trong lúc đổi nền | Được | Trong lúc style tải: ẩn vector, opacity 30%, Lên/Xuống, gỡ một raster: sau khi tải xong thứ tự, `visibility`, `raster-opacity` trên map khớp panel; layer đã gỡ không quay lại, không trùng |
| K5 | Style lỗi (lúc đổi, lúc mở trang) | Được | Chặn style lúc đổi (Liberty) và lúc mở trang (Bright): tự chuyển "Không nền", banner nêu tên, overlay còn, `localStorage` vẫn giữ nền đã chọn; bỏ chặn rồi tải lại: nền đó được khôi phục |
| K6 | Lỗi tile | Được | Chặn tile OpenFreeMap (`/planet`), chọn Bright: banner "Kiểm tra kết nối mạng", ô chọn vẫn Bright, overlay và panel không báo lỗi |
| K7 | Camera khi đổi nền | Được | `flyTo` đang chạy rồi đổi nền: tới đúng đích (100, 10; zoom 6). `panBy` rồi đổi nền: tâm và zoom giống hệt, không nhảy về giá trị của style |
| K8 | OSM zoom 20–22 | Được | Dev: zoom 20, 21, 22 với OSM: chỉ có request z = 19, nền vẫn nạp. Demo (zoom bằng bàn phím tới tối đa): cao nhất z = 19. Lần chạy demo đi qua mọi mức zoom nên gửi 262 request tới `tile.openstreetmap.org`; không chạy lại vì chính sách OSM |
| K9 | Tải lại, id lạ, `localStorage` bị chặn | Được | Nền OSM được khôi phục sau khi tải lại; id `abc` → Positron, không lỗi; `localStorage` ném lỗi khi truy cập (chạy trên bản demo production) → Positron, đổi nền vẫn được, không lỗi console |
| K10 | Chuyển trang legacy khi đang đổi | Được | Đổi nền (style chậm 3 s) rồi sang `/raster-viewer` và đợi 17 s (quá timeout 15 s): không lỗi console hay page error; quay lại: một map, ô chọn có, không banner. Chạy cả trên dev và demo |
| K11 | Hai tab | Đúng mô tả (giới hạn) | Hai trang cùng context chọn Dark và OSM; sau khi tải lại cả hai đều là OSM (trang ghi sau thắng, không đồng bộ). Ghi trong README |

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
- 2026-12-28 — Nghiệm thu §10 đạt 13/13 trên bản demo Docker của bản sao sạch (script Chrome thật, 14 kiểm tra gồm cả TC-INT01-01/02/08), pytest 103, Vitest 58. Chi tiết trong [INT-01](INT-01-build-serve-readme-acceptance.md).
  - 1: RGB không CRS (`crs` null) và GeoTIFF (EPSG:4326) upload qua UI.
  - 2: file gốc giống hệt (sha256); metadata và thumbnail không đổi sau restart.
  - 3: thumbnail đúng tỷ lệ; 0 request tile khi tải gallery.
  - 4–5: hover → tile (2,1) rồi (3,3), mỗi tile 1 request 128 px, không request lại khi cùng tile; popover 128×128, View hoạt động.
  - 6: tab mới, tile đã chọn có viền và nằm trong khung nhìn, mọi tile ≤ 512 px (CR-01).
  - 7: raster 1000×700, tile (1,1) = 488×188 (preview 128×49).
  - 8: uint16, 1 band, NoData → `gray`, có stretch, vùng NoData trong suốt.
  - 9: tile mới tạo cache lần đầu; lần hai mtime không đổi, cùng nội dung; `If-None-Match` → 304.
  - 10: size sai 422, tile ngoài lưới 404, tham số không phải số 422, raster không tồn tại 404, file .txt 400, file TIFF hỏng 400; không có stack trace; gallery không có mục hỏng.
  - 11: FastAPI serve bản build cùng origin; dev chạy qua proxy.
  - 12: README đủ các mục. 13: có test cho tile window, tile biên, upload/metadata, render, cache hit.
- Chưa kiểm tra: cách chạy backend không cần Docker (venv + pip) trong README, vì máy không có Python trong PATH.
- 2026-12-28 — CR-04 (Map Viewer): thêm INT-02 và checklist §13. Xem [tasks/README.md §7.3](../README.md#73-cr-04--map-viewer).
- 2026-12-29 — INT-02 xong: nghiệm thu 16/16 tiêu chí §13 trên bản demo Docker của bản sao sạch (cổng 18001); pytest 224, Vitest 161, build sạch. Chi tiết và bằng chứng từng tiêu chí trong [INT-02](INT-02-map-viewer-regression-readme-acceptance.md).
  - Tìm và sửa 2 lỗi: tile zoom thấp của raster EPSG:3857 treo hàng phút (nay dưới 0,1 s); `REPROJECTION_FAILED` bị lưu vĩnh viễn cả khi lỗi đọc file chỉ tạm thời.
  - Chưa kiểm tra: HiDPI, trình đọc màn hình thật, Chrome có cửa sổ.
- 2026-12-29 — Nghiệm thu lại toàn bộ (MVP §10 và Map Viewer §13) trên bản sao sạch của `sprint2` (HEAD `3ace790`), bản demo Docker ở cổng 18001; không đổi code. Kết quả: **13/13 tiêu chí §10 và 16/16 tiêu chí §13 đạt**; pytest 224, Vitest 161, build sạch.
  - API trên bản demo (53/54, 24/24 test lỗi và giới hạn, 3/5 sau restart) và UI bằng Chrome thật (49/49). Các mục không đạt là lỗi của script nghiệm thu, không phải của app: script đoán sai tên mã lỗi (`UNSUPPORTED_SIZE` mới đúng theo contract), script UI chạy trước khi card vào khung nhìn và để chuột đi chéo vào popover, và phép so sánh sau restart không tính dataset do chính script upload thêm (không mất dataset nào). Đã sửa script và chạy lại.
  - §10: thumbnail đúng tỷ lệ và gallery không tải tile; hover chỉ 1 request mỗi tile (128 px), di chuyển trong cùng tile không request thêm; View và click tile/preview mở đúng tile ở tab mới; trang detail căn giữa tile đã chọn, tile tối đa 512 px, chỉ tải khung nhìn + 1 vòng (25 tile), cuộn và kéo tải thêm, URL không đổi; tile biên 488 × 188 (và 128 × 49); uint16 + NoData, palette, 4 band `fallback-gray` (có nhãn) và dữ liệu complex (422 `UNSUPPORTED_RASTER`); cache hit giữ nguyên mtime và 304; lỗi size/tọa độ/upload đúng contract; file gốc giữ nguyên sha256.
  - §13: vị trí overlay của EPSG:3857, hai raster UTM và EPSG:4326 khớp `map.project()` trong ±6 px (lệch thực tế không quá 2 px); màu tile bản đồ = màu thumbnail; tile zoom 0–8 của raster EPSG:3857 đều dưới 3 giây (kiểm lại bản sửa INT-02); giới hạn upload qua env nhỏ cho 413 đúng mã; dữ liệu, metadata, thumbnail và cache còn nguyên sau restart.
  - Ghi chú: popover preview của gallery legacy nằm sát bên phải tile đang hover nên che các tile bên phải trên thumbnail nhỏ; chuột đi chéo vào popover thì preview giữ tile cũ. Đây là thiết kế đã chốt ở FE-03 (không phải lỗi mới), chưa sửa.
  - Chưa kiểm tra: HiDPI, trình đọc màn hình thật, Chrome có cửa sổ.
- 2026-12-29 — CR-05 (đổi basemap): thêm INT-03, checklist §17.7 và bảng kết quả K1–K11. Xem [tasks/README.md §7.4](../README.md#74-cr-05--đổi-basemap).
- 2026-12-29 — INT-03 xong: **10/10 tiêu chí §17.7 đạt**; K1–K10 đạt, K11 đúng mô tả; MVP §10 (13/13) và Map Viewer §13 (16/16) vẫn đạt. pytest 224, Vitest 195, build sạch. Bản demo Docker của bản sao sạch (`git archive HEAD`), cổng 18000; thêm một bản build có `VITE_BASEMAP_STYLE_URL`. Chi tiết trong [INT-03](INT-03-basemap-switch-stress-acceptance.md).
  - Không tìm thấy lỗi trong CR-05 ở INT-03. Hai giả định MapLibre của FE-13 đều đúng: sự kiện `style.load` của style đã bị thay không làm bật `ready` sớm (K1, không lỗi console); lỗi sprite/glyph không gây tự chuyển nhầm (không gặp ở bất kỳ kịch bản nào).
  - Chưa kiểm tra: HiDPI, trình đọc màn hình thật, Chrome có cửa sổ; bảng màu vector trên Dark/OSM chỉ xem màu đỏ (màu đầu bảng).
- 2026-12-29 — Nghiệm thu lại toàn bộ (MVP §10, Map Viewer §13, đổi basemap §17.7) trên bản sao sạch của `sprint2` (HEAD `1a43fc1`), bản demo Docker cổng 18000 (`docker build --target demo` + `docker run`, storage riêng trong bản sao) và bản build có `VITE_BASEMAP_STYLE_URL`; phần cần đối tượng map chạy trên Vite dev cùng mã nguồn (cổng 15173) proxy tới backend demo. Không đổi code. Kết quả: **§10 13/13, §13 15/16, §17.7 10/10**; pytest 224 (1 `PendingDeprecationWarning` của thư viện `rio_tiler`, không phải code dự án), Vitest 195, build sạch (cả hai image build `vue-tsc` + `vite build` từ bản sao sạch).
  - Số kiểm tra: API 28 + 3 (restart), UI bản demo 26 + 1 (bản cấu hình), UI dev 19 + 13 (K1–K11, bảng màu) + 8 (§17.7 đổi nền, bàn phím) + 3 (màu). Các lần không đạt đầu tiên đều là lỗi của script (đo vị trí khi camera còn bay; so màu bằng tile z8 chỉ phủ 35 px; dataset trùng tên do chính script tải thêm; lấy toạ độ thumbnail khi gallery còn dịch bố cục), đã sửa script và chạy lại, trừ mục §13-13 dưới đây.
  - **§13-13: đã sửa ngay sau lần chạy này, xem ghi chú "Sửa race cache tile" bên dưới.** Phát hiện ban đầu: không đạt trên Docker Desktop Windows (lỗi có sẵn từ CR-04, không do CR-05):** nhiều request **cùng một tile chưa cache** → một phần trả **500 `INTERNAL_ERROR`** (`FileNotFoundError`/`RuntimeError: File at path … does not exist`). Đo 7 điểm × 5 zoom × 3 raster × 20 request đồng thời: storage là bind mount từ ổ Windows (như `compose.yaml` mount `./storage`) **83/2100 lỗi 500**; storage trong filesystem Linux của container **0/2100**. Nguyên nhân: mọi request cache miss đều render rồi `os.replace` đè cùng một file (`get_map_tile_path`, `write_bytes_atomic`); trên bind mount Windows thao tác đè không nguyên tử nên có lúc file không tồn tại giữa `stat()` và `FileResponse`. File cache không bị hỏng (PNG hợp lệ, không còn file tạm). Tile legacy (`get_tile_path`) ghi cache cùng cách nên có thể bị tương tự (chưa đo). pytest không bắt được vì test chạy trên `/tmp` của container. Kết quả "đạt" của mục này ở INT-02 là do không gặp race trong lần đo đó. **Chưa sửa: chờ quyết định** (thay đổi backend, ngoài phạm vi CR-05).
  - §10: upload RGB không CRS và GeoTIFF 3 CRS (API) và qua giao diện legacy; sha256 file gốc giữ nguyên; thumbnail đúng tỷ lệ, 0 request tile khi tải gallery; hover → đúng 1 request 128 px mỗi tile, di chuyển trong tile không request thêm; popover 128 px, nút View nổi bật; View và click tile mở tab mới; detail tile ≤ 512 px, ảnh 4096 × 4096 chỉ tải 25/64 tile rồi tải thêm khi cuộn; tile biên 488 × 188; uint16 NoData → `gray`; cache mtime giữ nguyên, ETag → 304; mã lỗi đúng contract, không lộ stack trace; restart giữ danh sách, metadata giống từng byte; deep link và refresh.
  - §13: vị trí overlay của EPSG:3857, EPSG:4326 và UTM khớp `map.project()` lệch ≤ 2 px; request `/map-tiles/{z}/{x}/{y}.png?v=r1-m1`, PNG 256 × 256; alpha ngoài raster và NoData trong suốt; zoom 19 trên raster `maxZoom` 13 chỉ request tới z = 13, z = 23 → 404; tile zoom 0 của raster 3857 mất 32 ms; màu trung bình của tile bản đồ = thumbnail (lệch ≤ 1) cho 3857, 4326, UTM 1 band; vector vẽ đủ fill/outline/line/circle; 5 file GeoJSON lỗi bị từ chối; GeoJSON > 50 MB bị chặn ở trình duyệt; thanh tiến độ và Hủy (không tạo dataset); Layer Manager (thứ tự, nhóm vector liền nhau, ẩn/hiện, opacity, zoom tới, gỡ, thêm lại, không trùng); legacy và redirect URL cũ.
  - §17.7: danh mục và mặc định đúng ở cả hai bản build ("Nền cấu hình" đứng đầu, chỉ tải style cấu hình); đổi qua 6 nền giữ overlay, camera, attribution đầy đủ; K1–K10 đạt, K11 đúng mô tả (K9c và một phần K1, K5, K10 chạy trên bản demo production); `git diff 0e75e34..HEAD -- backend docs Dockerfile compose.yaml` rỗng.
  - Bảng màu vector: cả 6 màu đều nhìn thấy trên Dark và OSM; trên Dark, xanh dương và tím tối hơn nhưng vẫn phân biệt được.
  - Dọn dẹp: đã xoá container, image, bản sao sạch, thư mục script tạm và Vite cổng 15173 do lần chạy này tạo; cổng 18000/15173 trống; không đụng `test-*` và cổng 8000/5173.
  - Chưa kiểm tra: HiDPI, trình đọc màn hình thật, Chrome có cửa sổ; upload 5 GB; tile legacy khi request đồng thời trên bind mount Windows.
- 2026-12-29 — Sửa race cache tile (phát hiện ở lần nghiệm thu lại phía trên). Nhiều request cùng một tile **chưa cache** trả 500 khi `storage/` là bind mount từ ổ Windows, ở **cả tile bản đồ và tile legacy**. Nguyên nhân: mỗi request cache miss đều render rồi `os.replace` đè cùng một file cache; trên bind mount Windows thao tác đè không nguyên tử nên file biến mất tạm thời giữa lúc request khác vừa thấy nó và lúc gửi. Sửa (backend, `services/storage.py`, `tile.py`, `map_tile.py`): (1) `cached_file`: các request cùng một tile chờ request đầu thay vì render lại (khoá theo đường dẫn, trong một process); (2) `write_bytes_if_absent`: file cache đã có thì không ghi đè (`write_bytes_atomic` giữ nguyên cho metadata, thumbnail, GeoJSON). Test mới `tests/test_tile_cache_race.py` (4 test) mô phỏng filesystem đó (đè file không nguyên tử, render lệch thời gian): **fail trên code cũ** (2 test HTTP, cả tile bản đồ và legacy) và pass sau sửa, chạy 5 lần ổn định. pytest **228 passed**. Kiểm trên đúng môi trường gây lỗi (bind mount từ ổ Windows, 20 request đồng thời cho mỗi tile chưa cache): code cũ **54/2100** lỗi 500 ở tile bản đồ và **57/960** ở tile legacy (lần đo trước: 83/2100); code mới **0/2100** và **0/960**, mọi response cùng tile giống nhau, không còn file tạm. API contract và định dạng cache không đổi. Giới hạn: khoá chỉ có tác dụng trong một process (demo chạy một worker `uvicorn`); nhiều process thì writer sau vẫn thấy file đã có và không ghi đè. §13 nay đạt 16/16.
- 2026-12-29 — CR-06 (thiết kế lại giao diện Map Viewer): thêm INT-04; tiêu chí nghiệm thu ở spec CR-06 §12. Xem [tasks/README.md §7.5](../README.md#75-cr-06--thiết-kế-lại-giao-diện-map-viewer).
- 2026-12-29 — CR-07 (chỉnh hiển thị raster khi xem): INT-04 nghiệm thu chung CR-06 + CR-07 (spec CR-07 §11). Xem [tasks/README.md §7.6](../README.md#76-cr-07--chỉnh-hiển-thị-raster-khi-xem).
- 2026-12-30 — CR-08 (chỉnh hiển thị vector khi xem): INT-04 nghiệm thu chung CR-06 + CR-07 + CR-08 (spec CR-08 §9), +20m. Xem [tasks/README.md §7.7](../README.md#77-cr-08--chỉnh-hiển-thị-vector-khi-xem).
- 2026-12-30 — CR-09 (chọn vùng và tính NDVI, nhánh `sprint4`): thêm INT-05 (nghiệm thu spec CR-09 §10). Xem [tasks/README.md §7.8](../README.md#78-cr-09--chọn-vùng-và-tính-ndvi).
- 2026-12-30 — **INT-04 tạm dừng ở khoảng 85% theo yêu cầu của người dùng** để làm CR-09 (nhánh `sprint4`); làm tiếp sau CR-09.
  - Đã đạt: pytest 301, Vitest 359, build; K1–K11 và §17.7; CR-07 §11 (4 raster × 5 mode); CR-08 §9 (23/23); §10 và §13 phần API và phần lớn UI legacy; không control bị che (4 kích thước × 2 theme); axe không có lỗi serious/critical; luồng chỉ bàn phím; pan 60 FPS với GPU thật; bundle legacy không có Inter/Lucide/MapLibre.
  - Đã sửa trong lúc nghiệm thu, commit `e8cd2f6` (đã merge): `frontend/src/style.css` (chữ 14 px, thứ tự scale/attribution, ẩn zoom khi popover basemap mở, `--mv-text-muted` tối `#a9b6c9`), `frontend/src/views/MapView.vue` (Tab vào panel trước), spec CR-06 §5.2 và `docs/design/map-viewer-mockup.html`. Vitest và build pass sau sửa; script UI **chưa chạy lại** trên code đã sửa.
  - Còn lại: (1) chạy lại script UI trên code đã sửa (bản demo Docker cổng 18000, Vite 15173); (2) nút View của legacy không mở tab mới trong script (hover 1 request đạt; nghi do đường chuột của script), kiểm lại; (3) kiểm bản build có cấu hình riêng (cổng 18002); (4) README, `docs/design/design-system.md`, con trỏ trong `frontend/CLAUDE.md`; (5) đánh dấu tiêu chí đạt ở spec CR-06 §12, CR-07 §11, CR-08 §9; (6) cập nhật PROGRESS và `tasks/README.md` §7; (7) dọn container, image `claude-int04-*`, thư mục tạm, cổng; (8) commit. Ghi nhận khác biệt: mockup có phụ đề "Raster · RGB", app chỉ hiện "Raster".
- 2026-12-30 — **INT-05 xong**: nghiệm thu CR-09 trên bản demo sạch (commit `36a40e8`), spec §10 đạt 10/10 (mục 8 hoãn cùng FE-29), Chrome 69/69, pytest 457, Vitest 528, README cập nhật. Sửa trong lúc nghiệm thu: dòng scale/offset của kết quả bị làm tròn. Chi tiết trong [INT-05](INT-05-region-ndvi-acceptance.md#kết-quả-test). INT-04 vẫn tạm dừng.
- 2026-12-31 — CR-10 (layer kết quả phân tích): thêm INT-06 (nghiệm thu spec CR-10 §10). INT-04 vẫn tạm dừng, làm sau. Xem [tasks/README.md §7.9](../README.md#79-cr-10--layer-kết-quả-phân-tích).
- 2026-12-31 — CR-10 bản 2: INT-06 nghiệm thu spec §11 (11 mục), 120m.
- 2026-12-31 — INT-06 xong: nghiệm thu CR-10 đạt 11/11 trên bản demo build sạch (Docker, cổng 18080) và Chrome thật; pytest 549, Vitest 622, build pass. Phát hiện khi nghiệm thu: lưới dải thô hơn file chưa có nhãn "ước lượng" trên layer, đã thêm huy hiệu dưới chú giải (spec §8.2). Chi tiết trong [INT-06](INT-06-result-layer-acceptance.md).
- 2026-12-31 — CR-11 (chỉnh sửa sau nghiệm thu): thêm INT-07 (nghiệm thu spec CR-11 §9, 11 mục). INT-04 vẫn tạm dừng; khi làm tiếp kiểm CR-07 §11 #3 theo bản sửa của CR-11. Xem [tasks/README.md §7.10](../README.md#710-cr-11--chỉnh-sửa-sau-nghiệm-thu).
- 2026-12-31 — CR-12: INT-07 nghiệm thu chung CR-11 + CR-12 (thêm spec CR-12 §9, 8 mục; chạy script trên bản demo), 135m. Xem [tasks/README.md §7.11](../README.md#711-cr-12--hiển-thị-mặc-định-cho-ảnh-nhiều-band).
- 2026-12-31 — **INT-07 xong**: nghiệm thu CR-11 (§9 11/11) và CR-12 (§9 8/8) trên bản demo build từ `b76b6c5`; pytest 587, Vitest 671. Tìm và sửa một lỗi (blur của ô Min/Max làm trượt click "Khôi phục mặc định"). Palette chưa kiểm trên Chrome; script tính lại chưa chạy trên `storage/` thật. Còn lại: INT-04 (tạm dừng) và FE-29 (hoãn).
