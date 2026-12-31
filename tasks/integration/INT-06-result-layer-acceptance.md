# INT-06: Regression, README, nghiệm thu layer kết quả (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 120m (bản 2) |
| Phụ thuộc | BE-15, BE-16, BE-17, SH-06, FE-34, FE-36, FE-37, FE-35 |
| Spec | `analysis-result-layer-spec.md` §11 |

## Mô tả

As the product owner, I want CR-10 checked end to end on the demo build, so that result layers work and nothing from CR-09 or earlier broke.

## Phạm vi

**Làm:**
1. pytest, Vitest, `vue-tsc`, build.
2. Chạy lại spec CR-10 §11 trên bản demo build sạch (Docker), Chrome thật, với mẫu `geotiff_4band_ndvi_known.tif` và `geotiff_4band_ndvi_gradient.tif`: vùng vẽ và feature, MultiPolygon/lỗ, polygon theo dải đúng dải, đổi Dải màu/Tô vùng, click lấy giá trị pixel (đủ trạng thái), tính lại cùng/khác đầu vào, đổi basemap qua mọi nền, tải lại trang, popup, bàn phím, axe, 2 theme × 1366/1920; vùng lớn (thời gian, kích thước response, nhãn "ước lượng").
3. Regression rút gọn: tab Phân tích CR-09 (thẻ kết quả, đã cũ, chọn feature, danh sách raster theo vùng), layer raster/vector thường, style CR-07/CR-08, upload.
4. README: mục layer kết quả theo dải, giá trị pixel, giới hạn (chỉ trong phiên, vùng lớn đọc thô hơn, màu nhạt trên nền sáng), biến môi trường `MAX_ZONE_PIXELS`, `MAX_ZONE_VERTICES`.
5. Đánh dấu §11 của spec CR-10, cập nhật `tasks/README.md` §7.

**Không làm:**
- Phần còn lại của INT-04 (task riêng, đang tạm dừng).

## Acceptance Criteria

- [x] AC1: Spec CR-10 §11 đạt 11/11, có bằng chứng.
- [x] AC2: Regression mục 3 không đổi hành vi; pytest, Vitest, build pass.
- [x] AC3: README cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT06-01 | Auto | AC2 | — | `docker compose run --rm backend pytest -q`; `cd frontend && npm run test && npx vue-tsc --noEmit && npm run build` | Pass |
| TC-INT06-02 | Chrome | AC1 | Demo build sạch, mẫu SH-05 | Kịch bản §11 #1–#9 | Đạt |
| TC-INT06-03 | Chrome | AC2 | Như trên | Regression mục 3 | Không đổi |
| TC-INT06-04 | Manual | AC3 | — | Đọc README | Có mục layer kết quả và giới hạn |

## Kết quả test

**Ngày 2026-12-31. Đạt 11/11.**

**Môi trường:** image demo dựng sạch (`docker build --target demo`, bản sau commit `780c2a9`), chạy ở cổng 18080 với thư mục storage trống; Chrome thật (profile cố định `%LOCALAPPDATA%\claude-chrome\test`, headless); script ở thư mục tạm ngoài repo (đã xoá). Giao diện kiểm bằng Vite dev (cổng 15173, proxy tới backend của image demo) cho các bước cần truy cập đối tượng map; một lượt smoke riêng chạy trên frontend do chính image demo phục vụ (18080).

**TC-INT06-01 (Auto):** `docker compose run --rm backend pytest -q`: **549 passed**. `npx vitest run`: **622 passed** (47 file). `npx vue-tsc --noEmit -p tsconfig.app.json`: không lỗi. `npm run build`: thành công, không có cảnh báo chunk (maplibre 992,46 kB).

**TC-INT06-02 (Chrome), spec §11:**

| # | Kết quả | Bằng chứng |
|---|---|---|
| 1 | Đạt | Vùng vẽ và feature fid 4 (MultiPolygon, "A và H") đều tạo layer kết quả, nằm trên overlay vector và dưới lớp `td-*`. Đúng dải: với `geotiff_4band_ndvi_known.tif` và cả 7 feature của `vector_fields_polygons.geojson` (có polygon lỗ, MultiPolygon, một khối chỉ NoData trả `NO_VALID_PIXELS`) và với mẫu gradient: tổng `pixels` của các dải bằng số pixel hợp lệ, `id`/`min` của dải nhất quán, và **216/216** điểm lấy ngẫu nhiên trong polygon của một dải, khi đọc bằng endpoint pixel, đều ra đúng dải đó. Khối NoData 40×40: không có polygon (`queryRenderedFeatures` trên `-fill` = 0) nhưng lớp `-hit` vẫn nhận click. Lỗi/huỷ không tạo layer: đã kiểm ở FE-36. |
| 2 | Đạt | Đổi Dải màu sang Viridis: `fill-color` đổi ngay, **không có request `/api/`**; Tô vùng 60 % bằng bàn phím: `fill-opacity` 0,6; Khôi phục: RdYlGn và 0,8; chú giải 20 ô; ô màu của dòng là gradient. |
| 3 | Đạt | Giá trị pixel bằng mô hình NDVI của mẫu (±5e-4) và hiện đúng chữ; có các trạng thái NoData, ngoài raster, lỗi/Thử lại, đang đọc (xem FE-35). Trên demo build: popup ra 0,58, "dải 0,5 đến 0,6" ở điểm click, và "Điểm nằm ngoài raster" ở phần vùng ngoài raster. |
| 4 | Đạt | Tính lại cùng đầu vào: vẫn 2 layer (cập nhật tại chỗ); vùng khác tạo layer mới. Giữ thứ tự, ramp, độ đục: FE-36/FE-37. |
| 5 | Đạt | Qua **6 basemap** (positron, liberty, bright, dark, osm, none): cả hai layer kết quả còn và có dữ liệu; tải lại trang thì mất (0 dòng). Bật/tắt, độ mờ, thứ tự, phóng tới, gỡ: FE-36/FE-37. |
| 6 | Đạt | Danh sách "Layer vector" của form chọn feature chỉ có `vector_fields_polygons.geojson`; không có request `/api/vectors/result-…`. |
| 7 | Đạt | FE-35: 2 mục ở vùng chồng, đóng bằng ×/Esc/chỗ trống/công cụ/đổi basemap, không mở khi đang vẽ hoặc chọn feature. |
| 8 | Đạt | Raster mẫu nhiễu 6000 × 6000 × 4 band (86 MB, 36 triệu pixel): vùng 22 triệu pixel qua giao diện: response **1,04 MB**, layer lên map sau **≈ 3 s** (2,8–3,3 s qua các lần chạy), lưới dải giảm 40 lần, **huy hiệu "Ước lượng"** và câu giải thích dưới chú giải, popup ghi chú giá trị đọc từ file gốc; dòng phụ không ghi "ước lượng" vì số liệu không bị ước lượng (22 triệu ≤ `MAX_ANALYSIS_PIXELS`). Cả raster (curl): 1,05 s, **3,54 MB**, 13 dải, 139 635 đỉnh (≤ `MAX_ZONE_VERTICES`), giảm 24 lần, số liệu giảm 2 lần. Danh sách raster chỉ còn raster phủ vùng. Số liệu CR-09 không đổi (pytest 549). |
| 9 | Đạt | Enter mở dòng kết quả và giữ focus; axe (`wcag2a`, `wcag2aa`, `wcag21aa`, `best-practice`) trên danh sách layer đang mở và popup: 0 vi phạm ở dark/light × 1366 × 768 và 1920 × 1080; popup nằm trong cửa sổ. |
| 10 | Đạt | TC-INT06-01 và TC-INT06-03. |
| 11 | Đạt | README: mục "Layer kết quả (CR-10)", "Giới hạn riêng của layer kết quả", hai biến môi trường, rollback. |

**TC-INT06-03 (Chrome), regression:** tab Phân tích: thẻ "Kết quả NDVI" hiện, đổi band Red thì có nhãn "Đã cũ", danh sách raster theo vùng chỉ còn raster phủ vùng, form chọn feature hoạt động; dòng raster có khối Style (CR-07); dòng vector có Màu, Nét, Vùng tô, không có Dải màu (CR-08); upload một GeoTIFF có định vị thêm một layer. Không lỗi console.

**TC-INT06-04 (Manual):** đã đọc README, có đủ mục ở trên.

**Phát hiện và sửa khi nghiệm thu:**
- Lưới dải thô hơn file chưa có nhãn "ước lượng" nhìn thấy trên layer (chỉ có ghi chú trong popup), trái với §11 #8. Đã thêm huy hiệu "Ước lượng" và một câu dưới chú giải (`zonesEstimated`, commit `1b799b1`); bổ sung vào spec §8.2.
- Huy hiệu bị xuống dòng trong khung 18 px ở panel hẹp (thấy trên ảnh chụp demo): `UiBadge` giữ một dòng (commit `780c2a9`).

**Giới hạn của lần nghiệm thu:** một lượt Chrome dùng frontend do image demo phục vụ (smoke); phần còn lại dùng Vite dev với cùng mã nguồn và backend của image demo, vì cần truy cập đối tượng map. Chưa kiểm HiDPI và trình đọc màn hình thật (như README ghi).
