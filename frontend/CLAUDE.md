# Frontend — luật giao diện

Áp dụng cho mọi thay đổi trong `frontend/`. Chi tiết thiết kế: [`../specs/map-viewer-redesign-spec.md`](../specs/map-viewer-redesign-spec.md) (CR-06). Luật dưới đây có hiệu lực ngay cả khi CR-06 chưa làm xong; phần nào phụ thuộc code chưa có thì ghi rõ task.

## Phạm vi giao diện

- **Map Viewer** (route `/`, `MapView.vue` và component nó dùng) theo design system CR-06.
- **Raster Viewer legacy** (`/raster-viewer`, `GalleryView`, `TileDetailView`, `RasterCard`, `UploadForm`, `TileViewport`, `TilePreviewPopover`) giữ nguyên giao diện. Không áp token, font, icon mới vào legacy; không thêm link từ Map Viewer sang legacy ngoài link ở chân panel.

## Màu, font, icon (Map Viewer)

- Chỉ dùng token màu (`bg-surface`, `text-muted`, `border-border`, `text-accent`…, khai báo trong `src/style.css`, có từ FE-15). Không dùng màu Tailwind mặc định (`gray-*`, `blue-*`, `red-*`, `amber-*`…) hay mã màu cứng trong code mới hoặc code đang sửa.
- Mọi màu mới phải có giá trị cho cả theme `dark` và `light`, và đạt tương phản ở spec §5.2 (chữ ≥ 4.5:1, viền control ≥ 3:1).
- Token, font Inter và `data-theme` chỉ nằm trong phần tử `.mv-root`; không đặt lên `<html>`/`<body>`. Font và icon chỉ import trong chunk của Map Viewer.
- Theme: `useTheme()` (`theme`, `toggleTheme()`; nhớ trong `localStorage` khóa `mapViewer.theme`, mặc định `dark`), logic thuần ở `src/lib/theme.ts`. Utility font của Map Viewer là `font-mv`; font Inter chỉ khai báo trong `src/styles/inter.css` (3 subset), import duy nhất ở `MapView.vue`.
- Icon: `@lucide/vue`, import từng icon (`import { Eye } from '@lucide/vue'`). Icon trang trí có `aria-hidden="true"`.

## Component

- Dùng component trong `src/components/ui/` thay vì tự viết class nút, menu, thông báo. Thiếu biến thể thì bổ sung vào component đó, không tạo bản sao cục bộ:
  - `UiButton`: `variant` (`primary` | `secondary` mặc định | `ghost` | `danger`), `size` (`sm` | `md`), `disabled`, `ariaDisabled` (trông như disabled, vẫn focus được, không phát `click`). Emit `click`.
  - `UiIconButton`: `label` (bắt buộc: `aria-label` và tooltip hiện khi hover/`:focus-visible`), `icon` (component từ `@lucide/vue`), `pressed` (có giá trị → toggle, `aria-pressed`), `size`, `disabled`, `ariaDisabled` (như `UiButton`: trông như disabled, vẫn focus được, không phát `click`), `tooltipAlign` (`end` mặc định | `start`), `tooltipSide` (`bottom` mặc định | `left`). Emit `click`.
  - `UiPanel`: `label` (bắt buộc, `aria-label` của vùng); mặt phẳng nổi, vị trí và kích thước do nơi dùng đặt bằng class.
  - `UiTabs`: `tabs` (`{ id, label, badge? }`), `v-model` (id tab chọn), `label`, `idPrefix`; nội dung mỗi tab qua slot tên là `id` (mọi panel luôn được mount, chỉ ẩn). Phím ←/→/Home/End, kích hoạt tự động. `defineExpose({ select(id, focus?) })` để chuyển tab từ nơi khác.
  - `UiMenu`: `label` (nhãn nút `⋯`), `items` (`{ id, label, icon?, danger?, disabled? }`); emit `select(id)`. Menu mở trong `.mv-root` (Teleport, `position: fixed`), đóng khi chọn/Esc/Tab/click ngoài; trả focus về nút trừ khi handler đã chuyển focus đi nơi khác.
  - `UiToastRegion` (`api` = kết quả `createToasts()`) và `UiToast`: vùng `aria-live` luôn có trong DOM; lỗi là `role="alert"`, mỗi lần cập nhật là phần tử mới. Vị trí do nơi dùng đặt bằng class.
  - `UiSlider`: `v-model` (số), `min`, `max`, `step`, `label`, `disabled`, `valueText` (chữ cho `aria-valuetext`, vd số đã định dạng); emit `update:modelValue` khi kéo, `change` khi chốt giá trị.
  - `UiSelect`: `v-model`, `options` (`{ value, label, disabled? }`, giá trị số vẫn là số), `label`, `disabled`; là `<select>` gốc.
  - `UiBadge`: `variant` (`neutral` | `accent` | `warning` | `danger`).
- Mặt phẳng nổi (panel, menu, toast, nút nổi) dùng class `mv-float` (nền `surface` + viền + đổ bóng + blur); đặt trong `@layer components` nên utility như `border-danger` vẫn ghi đè được viền.
- Không thêm thư viện UI component, Pinia, Storybook.
- Thông báo cho người dùng trong Map Viewer dùng toast, không thêm dòng chữ trạng thái rời rạc. `MapView` gọi `createToasts()` một lần và `provide(toastsKey, …)`; nơi khác dùng `useToasts()`: `show({ kind, title, text?, progress?, action? })` trả id (`kind`: `info` | `success` | `warning` | `error` | `progress`), `update(id, patch)`, `dismiss(id)`. `info`/`success` tự tắt sau 5 s (dừng khi hover/focus), `warning`/`error`/`progress` không tự tắt; tối đa 4 toast cùng lúc. Logic hàng đợi ở `src/lib/toasts.ts`. Toast `progress` có `progress.detail` (chữ chỉ để nhìn, `aria-hidden`) và nút action mang `data-toast-action=<id toast>` để chuyển focus tới đó; tiêu đề toast không phải `progress` được xuống dòng (câu lỗi dài), tiêu đề `progress` (tên file) bị cắt `...`.
- Upload (CR-06): một luồng duy nhất cho nút Upload và kéo-thả file vào map ở `composables/useUpload.ts` (`start(file, { source: 'button' | 'drop' })`, `cancel()`, `busy`; toast tiến độ đổi thành toast kết quả tại chỗ; bắt đầu bằng nút thì focus sang "Hủy", kết thúc thì về nút `#map-upload-button`, kéo-thả không đổi focus). Quy tắc thả file ở `src/lib/fileDrop.ts`, câu chữ ở `uploadMessages.ts`. `MapUploadPanel` chỉ chọn file (input ẩn `#map-upload-file` giữ nhãn "Tải GeoTIFF hoặc GeoJSON"), `MapView` giữ lớp phủ kéo-thả.
- Basemap (CR-06): nút nổi `#mv-basemap-button` và popover `role=dialog` "Chọn basemap" ở `BasemapPicker.vue` (`v-model:open`; MapView giữ trạng thái vì dòng "Đổi basemap" của tab Layer cũng mở nó, nút đó mang `data-basemap-opener`). Lựa chọn là `<input type=radio name=basemap>` gốc, chọn là đổi nền ngay. Ảnh xem trước ở `src/assets/basemaps/{id}.webp` (192 × 120, ≤ 20 KB, chụp một lần ở tâm 105.85, 21.03 zoom 11), map id → ảnh ở `src/lib/basemapThumbnails.ts`; nền không có ảnh dùng icon.
- Khối Style của raster (CR-07): `RasterStylePanel.vue` nằm trong phần mở rộng của dòng layer; câu chữ ở `src/lib/rasterStyleMessages.ts`, logic hiển thị (khoảng min/max, histogram, dải ramp) ở `src/lib/rasterStyleView.ts`, danh sách ramp ở `composables/useRamps.ts`. Nút "Khôi phục mặc định" dùng `ariaDisabled` để focus không mất khi nút vừa bấm trở thành mặc định.
- Khối Style của vector (CR-08): `VectorStylePanel.vue` nằm dưới Opacity trong dòng vector; logic và bảng 8 màu ở `src/lib/vectorStyle.ts` (màu dữ liệu bản đồ, không phải token giao diện), câu chữ ở `src/lib/vectorStyleMessages.ts`. Control hiện theo `LogicalLayer.geometryTypes` (`styleControlsFor`). Style chỉ giữ trong phiên và áp bằng `setPaintProperty` (`useLayers.setVectorStyle`, `resetVectorStyle`). Dấu tích ô màu dùng `POINT_STROKE_COLOR`, không dùng màu Tailwind mặc định.
- Vùng vẽ (CR-09): `MapView` gọi `useDraw(map, ready, { stack, onDraftDiscarded })` một lần (sau `useLayers`) và `provide(drawKey, …)`; toolbar và tab Phân tích dùng `inject(drawKey)`. Danh sách vùng `regions`, `selectedId`, `mode` (`idle` | `rectangle` | `polygon` | `edit` | `pickFeature`) là nguồn chính; terra-draw chỉ vẽ và sửa. Logic thuần ở `src/lib/drawRegions.ts` (`reconcile` đọc snapshot terra-draw, `isRegionRefStale` cho kết quả "đã cũ", `toWgs84Polygon` đưa kinh độ về -180..180 trước khi gửi API); màu và nét ở `src/lib/drawStyle.ts` (màu dữ liệu bản đồ `#c026d3`, không phải token). Quy ước: một chế độ tại một thời điểm; vẽ xong thì vùng mới được chọn và công cụ tắt (`idle`); `idle` là select mode `view` (chọn bằng click, không sửa), `edit` là select mode có kéo đỉnh; `pickFeature` đặt terra-draw về `static` để FE-27 tự nghe click. Đổi basemap: `useDraw` dừng terra-draw trước `setStyle`, dựng lại sau `style.load` và nạp lại vùng cùng id; polygon vẽ dở bị huỷ kèm toast. Lớp `td-*` luôn được `moveLayer` lên trên cùng sau mỗi thay đổi `layers`; không thêm overlay bằng `beforeId` để xử lý thứ tự này. Nét đứt của vùng thường dùng `line-dasharray` data-driven theo `selected` đặt trên layer `td-polygon-outline`. Toolbar vẽ `DrawToolbar.vue` (FE-26) chỉ được mount khi tab Phân tích mở (`MapView`, `v-if`), nằm dưới control zoom (`top-[125px] right-3`); rời tab thì `useDraw.setMode('idle')` (huỷ polygon dở). Ba nút công cụ là toggle (`pressed`, nền accent khi bật), nút xoá dùng `ariaDisabled` khi chưa chọn vùng; id nút: `mv-draw-rectangle`, `mv-draw-polygon`, `mv-draw-edit`, `mv-draw-remove`. Esc (luật ở `lib/drawKeys.ts`) thoát công cụ và trả focus về nút của công cụ đó nếu focus đang ở map; Esc trong popover/menu/dialog không thoát công cụ. Hướng dẫn trong toolbar là vùng `role="status"` luôn có trong DOM, câu chữ ở `drawMessages.ts` (không có Backspace). `UiIconButton` có thêm `tooltipSide` (`bottom` mặc định | `left` cho nút ở mép phải).
- Chọn feature của vector layer (CR-09, FE-27): `MapView` gọi `usePickFeature(map, ready, layersApi, draw)` một lần (sau `useLayers` và `useDraw`) và `provide(pickKey, …)`; form `VectorFeaturePicker.vue` dùng `inject(pickKey)`. Lựa chọn là `selection = { layerId, fid }`; `fid` là `feature.id` của MapLibre và là khoá gửi API, hình học không bao giờ lấy từ bản đồ. Logic thuần ở `lib/featurePick.ts` (`pickableLayers` = layer vector đang hiện có Polygon/MultiPolygon, `selectionIsGone`, `listMode` ≤ 1000 danh sách / nhiều hơn ô `fid`, `parseFid`), câu chữ ở `featurePickMessages.ts`. Chế độ "Chọn trên bản đồ" là `draw.setMode('pickFeature')` (terra-draw `static`); click dùng `queryRenderedFeatures` trên style-layer `${layerId}-fill`. Tô feature đang chọn bằng hai layer `pick-fill`/`pick-outline` (và `pick-hover` nét đứt khi đang chọn) đặt trên **source của chính vector layer**, lọc `['==', ['id'], fid]`; không sửa `vectorDefinition`. Vì dùng chung source, watcher `flush: 'sync'` trên `layersApi.layers` gỡ các layer này **trước khi** `useLayers` gỡ source khi layer bị ẩn hoặc xoá. `TOP_LAYER_IDS` (`drawStyle.ts`) = layer chọn rồi layer `td-*`; `raiseDrawLayers` đưa cả hai lên trên cùng, layer chọn nằm dưới `td-*`. Đổi basemap: layer chọn được thêm lại khi `ready` thành true. Nút chọn có id `mv-pick-feature` (Esc trả focus về đó); Esc thoát chế độ do `DrawToolbar` xử lý.

## Truy cập và trạng thái

- Nút chỉ có icon bắt buộc có `aria-label` (prop `label` của `UiIconButton`) và tooltip.
- Giữ tên truy cập (`aria-label`, nhãn) và hành vi trả focus đang có khi sửa control; script kiểm tra dùng các tên này. Đổi tên thì ghi vào task và cập nhật kịch bản kiểm tra.
- Live region (`role="status"`, `aria-live`) phải có sẵn trong DOM trước khi có chữ.
- Màn hình hoặc luồng mới phải có đủ trạng thái đang tải, trống, lỗi, thành công khi luồng đó cần.
- Không truyền đạt thông tin chỉ bằng màu.

## Câu chữ

- Tiếng Việt, giữ thuật ngữ GIS tiếng Anh: Layer, Dataset, Basemap, Upload, Zoom, Opacity, Raster, Vector.
- Câu hiển thị cho người dùng đặt trong module `src/lib/*Messages.ts` khi có thể, kèm Vitest. Không đổi tên nền trong danh mục basemap (`basemaps.ts`).

## Test và kiểm tra

- Vitest chạy môi trường `node`, không có DOM: tách logic (điều hướng phím, hàng đợi, xử lý input) thành module thuần trong `src/lib/` để test. Không thêm `@vue/test-utils`, jsdom hay Playwright vào repo.
- Thay đổi giao diện kiểm trên Chrome thật bằng script `playwright-core` trong thư mục tạm ngoài repo (xoá sau khi xong): cả 2 theme, viewport 1024 × 768, 1366 × 768, 1920 × 1080, dùng được bằng bàn phím, focus thấy rõ.
- Khi Claude tự chạy app để kiểm tra: dùng cổng 18000 (backend) và 15173 (Vite); 8000/5173 để dành cho người dùng.
- Trước khi xong: `npm run test` và `npm run build` pass.

## Cập nhật file này

Khi thêm hoặc đổi token, component dùng chung hay quy ước giao diện, cập nhật file này trong cùng commit.
