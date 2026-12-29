# Integration — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 11 | [x] | [INT-01](INT-01-build-serve-readme-acceptance.md) | Serve build, Docker demo, README, nghiệm thu | 45m | SH-01, BE-01..04, FE-01..05 |
| 23 | [x] | [INT-02](INT-02-map-viewer-regression-readme-acceptance.md) | Regression, Docker demo, README, nghiệm thu Map Viewer (CR-04) | 120m | SH-02, BE-05..08, FE-08..11 |
| 27 | [ ] | [INT-03](INT-03-basemap-switch-stress-acceptance.md) | Kịch bản đổi basemap, README, nghiệm thu lại (CR-05) | 120m | FE-12..14 |

## Checklist

- [x] **INT-01** — Serve build, Docker demo, README, nghiệm thu
- [x] **INT-02** — Regression, Docker demo, README, nghiệm thu Map Viewer (CR-04)
- [ ] **INT-03** — Kịch bản đổi basemap, README, nghiệm thu lại (CR-05)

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

- [ ] 1. Ô chọn đúng danh mục §17.1 (có "Nền cấu hình" khi đặt `VITE_BASEMAP_STYLE_URL`); nền mặc định đúng.
- [ ] 2. Đổi vector ↔ raster ↔ không nền: overlay giữ thứ tự, ẩn/hiện, opacity; basemap dưới cùng; camera giữ nguyên.
- [ ] 3. Attribution đúng theo nền, luôn hiện đầy đủ.
- [ ] 4. Lựa chọn được nhớ sau khi tải lại; id lạ hoặc `localStorage` bị chặn → nền mặc định.
- [ ] 5. Lỗi style → tự chuyển "Không nền", overlay vẫn hiện, banner nêu tên, không ghi lựa chọn tự động; lỗi tile → chỉ banner.
- [ ] 6. Kịch bản K1–K10 (§17.6) đạt; K11 đúng như mô tả.
- [ ] 7. Basemap raster không request tile vượt `maxzoom`.
- [ ] 8. Ô chọn có nhãn, dùng được bằng bàn phím; trạng thái tải và banner có `role`.
- [ ] 9. Backend, API, storage không đổi; MVP §10 và Map Viewer §13 vẫn đạt.
- [ ] 10. Test tự động cho danh mục, bộ điều khiển đổi nền, thêm lại overlay.

### Kết quả kịch bản K1–K11 (điền trong INT-03)

| # | Kịch bản | Kết quả (được / không được / không làm) | Bằng chứng |
|---|---|---|---|
| K1 | Đổi nền liên tục | | |
| K2 | Đổi nền khi đang upload | | |
| K3 | Upload xong lúc style đang đổi | | |
| K4 | Sửa layer trong lúc đổi nền | | |
| K5 | Style lỗi (lúc đổi, lúc mở trang) | | |
| K6 | Lỗi tile | | |
| K7 | Camera khi đổi nền | | |
| K8 | OSM zoom 20–22 | | |
| K9 | Tải lại, id lạ, `localStorage` bị chặn | | |
| K10 | Chuyển trang legacy khi đang đổi | | |
| K11 | Hai tab | | |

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
