# FE-11: Panel dataset đã lưu và Layer Manager (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 90m |
| Phụ thuộc | FE-09, FE-10 |
| Spec | `map-viewer-upgrade-spec.md` §5.2, §5.3, §13 mục 3, 9, 10, 11, 12, §16 #8, #10, #17 |

## Mô tả

As a map user, I want to pick saved datasets to add to the map and manage the layers on it (order, visibility, opacity, zoom, remove), with new uploads added automatically, so that I can compare several rasters and vectors with few clicks.

Bối cảnh:
- FE-10 đã có state và đồng bộ layer (`useLayers`); FE-09 có panel upload phát sự kiện `uploaded`. Task này nối chúng vào UI.
- Mặc định của spec: sau khi upload thành công, tự thêm dataset hiển thị được lên map và fit bounds. **Không** tự thêm toàn bộ dataset cũ khi mở trang (spec §5.2).
- Raster không có CRS (hoặc không hiển thị được vì lý do khác) vẫn nằm trong danh sách nhưng không thêm được, có lý do (spec §16 #17).
- Gỡ layer chỉ gỡ khỏi map, không xóa dataset (spec §5.3).

## Phạm vi

**Làm:**
1. Component `frontend/src/components/DatasetList.vue`: danh sách raster + vector đã lưu, nút "Thêm vào bản đồ".
2. Component `frontend/src/components/LayerPanel.vue` (có thể tách `LayerItem.vue`): danh sách layer và các nút điều khiển.
3. Nối `MapUploadPanel` (FE-09) → khi `uploaded`: làm mới danh sách dataset; nếu hiển thị được thì `addRaster`/`addVector` và `zoomTo`; nếu không thì chỉ hiện lý do (không có link sang Raster Viewer cũ).
4. Thông báo tiếng Việt cho các mã `mapReason.code`: module thuần, ví dụ `frontend/src/lib/mapReasonMessages.ts`.

**Không làm:**
- Xóa dataset trên server, đổi tên, sửa thuộc tính.
- Lưu cấu hình layer (state chỉ trong session).
- Kéo thả để đổi thứ tự (dùng nút Lên/Xuống theo spec).
- Chọn màu, band picker, legend.

## Yêu cầu kỹ thuật

**Danh sách dataset (`DatasetList.vue`):**
- Tải `GET /api/rasters` và `GET /api/vectors` song song khi mở trang, gộp lại và sắp xếp theo `createdAt` giảm dần.
- Mỗi mục: tên file, nhãn loại ("Raster" hoặc "Vector"), thông tin phụ (raster: kích thước pixel và CRS; vector: số feature và các kiểu geometry).
- Nút "Thêm vào bản đồ":
  - Đã có trên map → tắt, chữ "Đã thêm".
  - Raster `mapDisplayable = false` → tắt, hiện lý do bên dưới (ví dụ `NO_CRS` → "Không có thông tin định vị (CRS), nên không hiển thị được trên bản đồ."). Không có link sang Raster Viewer cũ (quyết định 2026-12-29: legacy là tính năng riêng, không liên kết theo từng dataset).
  - Bấm → `addRaster`/`addVector` rồi `zoomTo`.
- Trạng thái: đang tải (skeleton hoặc "Đang tải…"), rỗng ("Chưa có dataset. Hãy tải lên một GeoTIFF hoặc GeoJSON."), lỗi ("Không tải được danh sách." + nút "Thử lại").
- Cho phép làm mới từ bên ngoài (gọi sau upload và sau khi hủy upload ở giai đoạn xử lý, FE-09).

**Layer Manager (`LayerPanel.vue`):**
- Hiển thị `layers` của `useLayers` theo thứ tự panel (trên cùng là layer vẽ trên cùng). Ghi chú nhỏ cuối danh sách: "Bản đồ nền luôn ở dưới cùng."
- Mỗi layer:
  - Tên, nhãn loại; vector có ô màu.
  - Checkbox "Hiện" (visibility).
  - Thanh trượt opacity `input type="range"` 0–100, bước 5, hiện giá trị % bên cạnh; đổi giá trị → `setOpacity(value / 100)`.
  - Nút "Lên" và "Xuống" (tắt ở biên), "Zoom tới", "Gỡ khỏi bản đồ".
  - Lỗi tải của layer (từ FE-10) → dòng cảnh báo đỏ dưới tên.
- Rỗng: "Chưa có layer. Chọn dataset ở trên để thêm vào bản đồ."
- Gỡ không hỏi xác nhận (không mất dữ liệu; thêm lại được ngay).

**Sau upload:**
- Raster hiển thị được hoặc vector → thêm lên map, `zoomTo`, thông báo "Đã tải lên và thêm vào bản đồ."
- Raster không hiển thị được → "Đã lưu nhưng không thể hiển thị trên bản đồ: {lý do}." Không có link.

**Truy cập và bố cục:**
- Mọi nút là `<button>` có chữ hoặc `aria-label` nêu tên layer (ví dụ "Đưa layer a.tif lên trên"). Checkbox và range có `<label>`.
- Sau khi bấm Lên/Xuống, focus vẫn ở nút vừa bấm của cùng layer (layer đã đổi vị trí). Sau khi Gỡ, chuyển focus tới layer kế tiếp hoặc tiêu đề danh sách.
- Panel cuộn riêng khi danh sách dài; kiểm tra ở 1366 × 768 và 1920 × 1080.
- Dùng Tailwind như phần còn lại; không thêm thư viện UI.

## Acceptance Criteria

- [x] AC1: Mở trang → danh sách dataset tải xong, chưa có layer nào trên map (không tự thêm dataset cũ).
- [x] AC2: Thêm từ danh sách → layer xuất hiện trên map và trong panel, map zoom tới dữ liệu; nút chuyển thành "Đã thêm"; bấm lại không tạo trùng.
- [x] AC3: Raster không CRS có trong danh sách, nút tắt, có lý do tiếng Việt, không có link sang Raster Viewer; không bao giờ xuất hiện trên map.
- [x] AC4: Upload xong → danh sách làm mới; dataset hiển thị được tự thêm lên map và zoom tới; raster không hiển thị được có thông báo lý do.
- [x] AC5: Với ít nhất 2 raster + 1 vector: Lên/Xuống đổi đúng thứ tự vẽ giữa các loại (vector không bị tách nhóm); basemap luôn ở dưới.
- [x] AC6: Checkbox Hiện, thanh opacity, Zoom tới, Gỡ hoạt động; Gỡ không xóa dataset (vẫn còn trong danh sách, thêm lại được).
- [x] AC7: Trạng thái đang tải, rỗng, lỗi (có Thử lại) của danh sách dataset và trạng thái rỗng của danh sách layer hiển thị đúng.
- [x] AC8: Thao tác được hoàn toàn bằng bàn phím; nhãn truy cập đúng; focus không bị mất sau Lên/Xuống/Gỡ.
- [x] AC9: Sau khi khởi động lại server, các dataset vẫn có trong danh sách và thêm lên map được.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE11-01 | Auto | AC3 | — | Vitest `mapReasonMessages` cho 6 mã và mã lạ | Đúng câu tiếng Việt; mã lạ → câu chung |
| TC-FE11-02 | Auto | AC1 | — | Vitest hàm gộp và sắp xếp danh sách raster + vector theo `createdAt` | Mới nhất trước, đúng loại |
| TC-FE11-03 | Manual | AC1, AC7 | Storage có raster cũ (có và không CRS) và vector | Mở `/` | Danh sách đầy đủ; map chỉ có basemap; panel layer ở trạng thái rỗng |
| TC-FE11-04 | Manual | AC2, AC3 | Như trên | Thêm một raster có CRS; bấm lại; xem raster không CRS | Layer xuất hiện, map zoom tới; "Đã thêm"; raster không CRS có nút tắt và lý do, không có link |
| TC-FE11-05 | Manual | AC4 | — | Upload mẫu EPSG:3857; upload `rgb_1000x700.tif` (không CRS); upload `vector_mixed.geojson` | 3857 và vector tự thêm và zoom tới; TIFF không CRS báo lý do, không có link |
| TC-FE11-06 | Manual | AC5 | 2 raster chồng vùng + 1 vector trên map | Đưa vector xuống dưới cùng, rồi lên giữa, rồi lên trên cùng; đối chiếu hình và `map.getStyle().layers` | Thứ tự vẽ đúng panel ở mỗi bước; 4 style-layer của vector liền nhau; basemap ở dưới |
| TC-FE11-07 | Manual | AC6 | Như trên | Bỏ chọn Hiện; kéo opacity về 30%; Zoom tới; Gỡ; thêm lại từ danh sách | Layer ẩn/hiện; mờ đi; zoom đúng; biến mất khỏi map và panel nhưng còn trong danh sách; thêm lại được |
| TC-FE11-08 | Manual | AC7 | Dừng backend (hoặc chặn `/api/vectors` trong DevTools) | Mở `/`; bấm Thử lại sau khi bật lại backend | Hiện lỗi + Thử lại; sau khi bật lại, danh sách tải được |
| TC-FE11-09 | Manual | AC8 | 2 layer | Chỉ dùng bàn phím: Tab qua các nút, Space/Enter, mũi tên trên thanh opacity | Mọi thao tác được; focus nhìn thấy rõ và đúng sau Lên/Xuống/Gỡ |
| TC-FE11-10 | Manual | AC9 | Đã upload ở các bước trên | Restart container backend; tải lại trang | Danh sách giữ nguyên; thêm lên map được |
| TC-FE11-11 | Manual | — | — | Viewport 1366 × 768 và 1920 × 1080 với 5 layer | Panel cuộn riêng, không che map, chữ không tràn |
| TC-FE11-12 | Auto | — | — | `npm run test && npm run build` | Pass |

Kiểm tra Manual bằng script `playwright-core` + Chrome trên máy (cài ngoài repo, xóa sau khi xong).

## Ghi chú / Rủi ro

- Danh sách dataset gọi `GET /api/rasters`, lần đầu có thể chậm hơn vì backend tính bù metadata cho raster cũ (BE-06).
- Tên file dài: cắt bằng `truncate` và hiện đủ trong `title`.
- Nút "Đã thêm" dùng `aria-disabled` thay vì `disabled`, để nút người dùng vừa bấm bằng bàn phím không mất focus (trình duyệt bỏ focus khỏi nút vừa bị `disabled`). Nút của raster không thêm được dùng `disabled` thật (không bao giờ là đích focus).
- Hủy upload ở giai đoạn xử lý làm mới danh sách ngay (FE-09 phát sự kiện `canceled`); nếu server xử lý xong sau đó thì dataset chỉ hiện sau lần làm mới kế tiếp (tải lại trang, upload khác hoặc Thử lại khi lỗi). Chưa có nút làm mới riêng vì ngoài phạm vi task.

## Kết quả test

**2026-12-29.**

- `npm run test`: 161 pass (17 file); mới: `mapReasonMessages.spec` (6 mã, mã lạ, null; câu không nhắc Raster Viewer) và `datasets.spec` (gộp, sắp xếp mới nhất trước, so theo thời gian chứ không theo chuỗi, thời gian lỗi, không đổi đầu vào, mô tả, id layer). `npm run build` (gồm `vue-tsc -b`) sạch (TC-FE11-01, 02, 12).
- Chrome thật (playwright-core + SwiftShader), backend Docker cổng 18000, Vite cổng 15173, 46/47 kiểm tra đạt (TC-FE11-03..11). Mục không đạt là lỗi đếm của script, không phải của app: Tab trên 1 layer chỉ gặp 4 điều khiển vì Lên và Xuống đều tắt (layer vừa là trên cùng vừa là dưới cùng); đã chạy lại với 2 layer: Tab gặp đủ mọi điều khiển còn bật.
  - Mở `/`: 11 dataset trong danh sách, 0 layer trên map, panel layer rỗng; không có link trong danh sách dataset và panel layer.
  - Thêm raster có CRS: layer vào panel và map, map zoom tới; nút thành "Đã thêm"; bấm lại không tạo trùng. Raster không CRS: nút tắt, có lý do tiếng Việt, không có link.
  - Upload: 3857 và vector tự thêm; TIFF không CRS báo "Đã lưu nhưng không thể hiển thị trên bản đồ: …", không thêm layer, không link; danh sách làm mới và dataset mới ở đầu.
  - 2 raster + 1 vector: Lên/Xuống đúng ở mọi vị trí (dưới cùng, giữa, trên cùng); thứ tự style-layer của map = thứ tự panel đảo ngược; nhóm 4 style-layer của vector liền nhau; basemap luôn ở dưới.
  - Hiện/ẩn (`visibility` none/visible), opacity bằng phím mũi tên (30% → `raster-opacity` 0,3), Zoom tới, Gỡ (còn trong danh sách, thêm lại được, không trùng); gỡ hết → map không còn overlay.
  - Bàn phím: focus ở lại đúng nút sau Lên/Xuống; khi layer tới biên (nút bị tắt) focus chuyển sang nút còn lại của cùng layer; sau Gỡ focus tới ô "Hiện" của layer thay thế, hết layer thì tới tiêu đề "Layer"; mọi điều khiển đều có tên truy cập.
  - 5 layer ở 1366 × 768 (panel cuộn, không tràn ngang, không che map) và 1920 × 1080.
  - Danh sách: đang tải, lỗi + Thử lại (chặn `/api/vectors`, bật lại, bấm Thử lại), rỗng.
  - Restart container backend: danh sách giữ nguyên (15 raster, 2 vector); thêm vector lên map được.
  - Không có lỗi console ngoài request bị chặn có chủ ý.
- Chưa kiểm: trình đọc màn hình thật; hủy upload ở giai đoạn xử lý rồi dataset xuất hiện sau (chỉ làm mới một lần khi hủy); không có test component (repo chưa có jsdom).
- Máy dev của người dùng có Vite đang chạy ở cổng 5173 (PID 2076, không phải của Claude, không đụng tới). Vite của Claude chạy ở cổng 15173 với `--bypass-lock`.
