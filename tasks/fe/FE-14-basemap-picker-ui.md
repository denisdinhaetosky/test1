# FE-14: Ô chọn basemap, trạng thái tải, banner và attribution (CR-05)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 75m |
| Phụ thuộc | FE-11, FE-13 |
| Spec | `map-viewer-upgrade-spec.md` §17.4, §17.5, §17.7 mục 1, 3, 5, 8, §17.8 #6–#8 |

## Mô tả

As a map user, I want a labelled basemap selector next to my layers, a clear message while a basemap loads or when it fails, and the correct attribution for each basemap, so that I always know which background I am looking at and where it comes from.

Bối cảnh: FE-13 đã có `catalog`, `basemapId`, `basemapLoading`, `basemapError`, `setBasemap` trong `useMapLibre`. Sidebar hiện có Upload, `LayerPanel`, `DatasetList` (Layer nằm trên danh sách dataset từ commit `67a82ab`).

## Phạm vi

**Làm:**
1. Component `frontend/src/components/BasemapPicker.vue`: `<label>` "Bản đồ nền" + `<select>` gốc. `<optgroup label="Vector">`, `<optgroup label="Raster">`, mục "Không nền" cuối, ngoài nhóm. Giá trị theo `basemapId`; `change` → `setBasemap`.
2. Đặt ô chọn ở cuối mục Layer (cuối `LayerPanel` hoặc ngay sau nó trong cùng section), hiện cả khi chưa có layer nào.
3. Dòng "Đang tải bản đồ nền…" (`role="status"`) cạnh ô chọn khi `basemapLoading`.
4. Module thuần `frontend/src/lib/basemapMessages.ts`: câu banner theo `basemapError`:
   - `fellBack: true` → `Không tải được bản đồ nền "{name}". Đang hiển thị không nền.`
   - `fellBack: false` → `Không tải được bản đồ nền "{name}". Kiểm tra kết nối mạng.`
5. `MapView.vue`: banner (`role="alert"`, vị trí và kiểu như hiện tại) dùng câu ở mục 4.
6. `useMapLibre.ts`: `attributionControl: { compact: false }`.
7. Vitest cho `basemapMessages` và cách nhóm danh mục cho ô chọn (hàm thuần, ví dụ `groupForPicker(catalog)` trong `basemaps.ts`).

**Không làm:**
- Ảnh xem trước của nền, ô nhập URL, opacity của nền.
- Khoá ô chọn khi đang tải (spec §17.3).
- Đổi bảng màu vector theo nền.

## Yêu cầu kỹ thuật

- Dùng Tailwind như các panel hiện có; không thêm thư viện UI.
- `<select>` có `id` gắn với `<label for>`; focus thấy rõ (giữ outline mặc định hoặc `focus-visible` như các control khác).
- Trên Chrome Windows, phím mũi tên trên `<select>` đóng cũng phát `change`: mỗi lần nhấn là một lần đổi nền. Đây là hành vi chấp nhận (FE-13 chỉ giữ lần cuối).
- Banner và dòng trạng thái không che control điều hướng của map (góc trên phải) và attribution (góc dưới phải).
- Attribution không thu gọn: kiểm tra ở viewport 1366×768 rằng attribution không che thước tỉ lệ (`ScaleControl` góc dưới phải); nếu che thì chuyển thước sang góc dưới trái.

## Acceptance Criteria

- [x] AC1: Ô chọn liệt kê đúng danh mục, đúng nhóm và thứ tự; có "Nền cấu hình" khi đặt `VITE_BASEMAP_STYLE_URL`; giá trị ban đầu là nền đang hiện.
- [x] AC2: Chọn một nền → bản đồ đổi nền, ô chọn giữ giá trị; khi FE-13 tự chuyển "Không nền", ô chọn hiện "Không nền".
- [x] AC3: "Đang tải bản đồ nền…" hiện khi đang tải và tắt khi xong.
- [x] AC4: Banner đúng câu theo hai loại lỗi, có tên nền; tắt khi người dùng chọn nền khác.
- [x] AC5: Attribution luôn hiện đầy đủ và đổi theo nền (OpenFreeMap/OpenMapTiles/OSM cho vector, "© OpenStreetMap contributors" cho OSM, không có gì cho "Không nền").
- [x] AC6: Dùng được bằng bàn phím (Tab tới ô chọn, mũi tên/Enter để đổi); nhãn được đọc đúng; không có control nào bị che ở 1366×768 và 1920×1080.
- [x] AC7: Vitest và build pass; Layer panel, upload, dataset list hoạt động như cũ.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE14-01 | Auto | AC1 | — | `groupForPicker(buildCatalog(''))` và có env | Nhóm Vector/Raster và "Không nền" đúng thứ tự; có `configured` khi có env |
| TC-FE14-02 | Auto | AC4 | — | `basemapErrorMessage` cho `fellBack` true/false và `null` | Đúng hai câu; `null` → chuỗi rỗng |
| TC-FE14-03 | Manual | AC1, AC2 | Dev 15173 + backend 18000 | Mở `/`, mở ô chọn, chọn lần lượt từng nền | Nhóm đúng; nền đổi; ô chọn giữ giá trị |
| TC-FE14-04 | Manual | AC3 | Throttle mạng (DevTools/CDP) | Chọn Liberty | Dòng trạng thái hiện rồi tắt |
| TC-FE14-05 | Manual | AC2, AC4 | Chặn `tiles.openfreemap.org` (CDP) | Chọn Bright | Tự chuyển "Không nền", banner câu `fellBack`; chọn OSM → banner tắt |
| TC-FE14-06 | Manual | AC4 | Chặn `tile.openstreetmap.org` | Chọn OpenStreetMap | Banner câu kiểm tra mạng, ô chọn vẫn là OpenStreetMap |
| TC-FE14-07 | Manual | AC5 | — | Chọn Positron, OSM, Không nền | Attribution đúng, hiện đầy đủ, không có nút "i" |
| TC-FE14-08 | Manual | AC6 | — | Chỉ dùng bàn phím: Tab tới ô chọn, đổi nền | Focus thấy rõ; đổi được; `label` gắn đúng |
| TC-FE14-09 | Manual | AC6 | — | Chụp màn hình 1366×768 và 1920×1080 | Không control nào bị che |
| TC-FE14-10 | Auto | AC7 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- Câu chữ banner theo spec §17.4; đổi câu thì sửa cả spec.
- Màu vector trên nền Dark/OSM: chỉ quan sát và ghi lại, sửa nếu cần thuộc CR khác (spec §17.8 #7).

## Kết quả test


**2026-12-29.**

- `npm run test`: 195 pass (20 file); mới: `basemapMessages.spec` (hai câu banner, `null` → rỗng), `basemaps.spec` (`groupForPicker`, có/không `configured`). `npm run build` (gồm `vue-tsc -b`) sạch (TC-FE14-01, 02, 10).
- Chrome thật (playwright-core + SwiftShader), backend Docker cổng 18000 (container riêng), Vite cổng 15173, 2 raster + 1 vector trên map, **34/34 kiểm tra đạt** (TC-FE14-03..09):
  - Ô chọn nhãn "Bản đồ nền", mặc định Positron; nhóm Vector (Positron, Liberty, Bright, Dark), Raster (OpenStreetMap), "Không nền" cuối, ngoài nhóm. Nằm cuối mục Layer, trên danh sách dataset, hiện cả khi chưa có layer.
  - Đổi lần lượt Liberty → OSM → Không nền → Dark → Bright → Positron: ô chọn giữ giá trị; 6 style-layer overlay giữ nguyên thứ tự; mọi layer của nền nằm dưới overlay; camera (tâm, zoom) không đổi; không banner. OSM dùng source `basemap-raster`; "Không nền" chỉ có layer `basemap-background`.
  - Ẩn layer vector và opacity 50% của một raster giữ nguyên sau khi đổi nền (so sánh `layout`/`paint` trước và sau).
  - Attribution: OpenFreeMap / OpenMapTiles / OpenStreetMap cho vector, "© OpenStreetMap contributors" cho OSM, ẩn cho "Không nền"; luôn không thu gọn (không có `maplibregl-compact`).
  - Làm chậm style Liberty 2,5 s: dòng "Đang tải bản đồ nền…" hiện rồi tắt.
  - Chặn `tiles.openfreemap.org`, chọn Bright: tự chuyển "Không nền", ô chọn hiện "Không nền", banner `Không tải được bản đồ nền "Bright". Đang hiển thị không nền.`, 5 style-layer overlay còn nguyên, `localStorage` vẫn giữ `bright` (không ghi lựa chọn tự động). Chọn OSM thì banner tắt.
  - Chặn `tile.openstreetmap.org`, chọn OSM: banner `…"OpenStreetMap". Kiểm tra kết nối mạng.`, ô chọn vẫn OSM, không tự chuyển nền.
  - Bàn phím: `ArrowUp` trên ô chọn đổi nền (Dark → Bright); `getByLabel('Bản đồ nền')` tìm đúng 1 control; viền focus thấy rõ.
  - 1366 × 768 và 1920 × 1080: attribution không che thước tỉ lệ, không che nút điều hướng; ảnh chụp đã xem.
  - Không có lỗi console ngoài request bị chặn có chủ ý.
- Lưu ý khi viết script: khi không có attribution, MapLibre chỉ thêm class `maplibregl-attrib-empty` (ẩn bằng CSS) và để nguyên chữ cũ trong DOM; đọc `textContent` sẽ thấy chữ của nền trước. Không phải lỗi app (người dùng không thấy gì).
- Chưa kiểm: trình đọc màn hình thật; Chrome có giao diện (headed); HiDPI.
