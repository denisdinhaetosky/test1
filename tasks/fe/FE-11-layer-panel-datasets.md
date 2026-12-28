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
3. Nối `MapUploadPanel` (FE-09) → khi `uploaded`: làm mới danh sách dataset; nếu hiển thị được thì `addRaster`/`addVector` và `zoomTo`; nếu không thì hiện lý do và link sang `/raster-viewer`.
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
  - Raster `mapDisplayable = false` → tắt, hiện lý do bên dưới (ví dụ `NO_CRS` → "Không có thông tin định vị (CRS). Chỉ xem được trong Raster Viewer.") và link "Mở Raster Viewer".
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
- Raster không hiển thị được → "Đã lưu nhưng không thể hiển thị trên bản đồ: {lý do}." + link "Mở Raster Viewer".

**Truy cập và bố cục:**
- Mọi nút là `<button>` có chữ hoặc `aria-label` nêu tên layer (ví dụ "Đưa layer a.tif lên trên"). Checkbox và range có `<label>`.
- Sau khi bấm Lên/Xuống, focus vẫn ở nút vừa bấm của cùng layer (layer đã đổi vị trí). Sau khi Gỡ, chuyển focus tới layer kế tiếp hoặc tiêu đề danh sách.
- Panel cuộn riêng khi danh sách dài; kiểm tra ở 1366 × 768 và 1920 × 1080.
- Dùng Tailwind như phần còn lại; không thêm thư viện UI.

## Acceptance Criteria

- [ ] AC1: Mở trang → danh sách dataset tải xong, chưa có layer nào trên map (không tự thêm dataset cũ).
- [ ] AC2: Thêm từ danh sách → layer xuất hiện trên map và trong panel, map zoom tới dữ liệu; nút chuyển thành "Đã thêm"; bấm lại không tạo trùng.
- [ ] AC3: Raster không CRS có trong danh sách, nút tắt, có lý do tiếng Việt và link sang Raster Viewer; không bao giờ xuất hiện trên map.
- [ ] AC4: Upload xong → danh sách làm mới; dataset hiển thị được tự thêm lên map và zoom tới; raster không hiển thị được có thông báo lý do.
- [ ] AC5: Với ít nhất 2 raster + 1 vector: Lên/Xuống đổi đúng thứ tự vẽ giữa các loại (vector không bị tách nhóm); basemap luôn ở dưới.
- [ ] AC6: Checkbox Hiện, thanh opacity, Zoom tới, Gỡ hoạt động; Gỡ không xóa dataset (vẫn còn trong danh sách, thêm lại được).
- [ ] AC7: Trạng thái đang tải, rỗng, lỗi (có Thử lại) của danh sách dataset và trạng thái rỗng của danh sách layer hiển thị đúng.
- [ ] AC8: Thao tác được hoàn toàn bằng bàn phím; nhãn truy cập đúng; focus không bị mất sau Lên/Xuống/Gỡ.
- [ ] AC9: Sau khi khởi động lại server, các dataset vẫn có trong danh sách và thêm lên map được.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE11-01 | Auto | AC3 | — | Vitest `mapReasonMessages` cho 6 mã và mã lạ | Đúng câu tiếng Việt; mã lạ → câu chung |
| TC-FE11-02 | Auto | AC1 | — | Vitest hàm gộp và sắp xếp danh sách raster + vector theo `createdAt` | Mới nhất trước, đúng loại |
| TC-FE11-03 | Manual | AC1, AC7 | Storage có raster cũ (có và không CRS) và vector | Mở `/` | Danh sách đầy đủ; map chỉ có basemap; panel layer ở trạng thái rỗng |
| TC-FE11-04 | Manual | AC2, AC3 | Như trên | Thêm một raster có CRS; bấm lại; xem raster không CRS | Layer xuất hiện, map zoom tới; "Đã thêm"; raster không CRS có nút tắt, lý do và link |
| TC-FE11-05 | Manual | AC4 | — | Upload mẫu EPSG:3857; upload `rgb_1000x700.tif` (không CRS); upload `vector_mixed.geojson` | 3857 và vector tự thêm và zoom tới; TIFF không CRS báo lý do kèm link |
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

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
