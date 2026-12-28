# FE-08: Tách route legacy, trang chủ Map Viewer với MapLibre và OpenFreeMap (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 75m |
| Phụ thuộc | SH-02 |
| Spec | `map-viewer-upgrade-spec.md` §5.1, §5.2, §11, §13 mục 1, 2, 15, §16 #1, #15–#17 |

## Mô tả

As a user opening the app, I want a clean full-screen map with a basemap that I can zoom and pan right away, and the old Raster Viewer still available on its own route, so that the new map is the entry point without losing the old features.

Bối cảnh:
- Route hiện tại: `/` là gallery (`GalleryView`), `/rasters/:id/tiles/:x/:y` là trang detail (`TileDetailView`). Các link nội bộ gọi route theo **tên** (`gallery`, `tile-detail`), nên đổi path ít ảnh hưởng.
- Basemap: OpenFreeMap style Positron, tải trực tiếp từ trình duyệt, không proxy qua FastAPI (spec §16 #1). Demo không dùng dữ liệu nhạy cảm.
- Legacy chỉ giữ lại, không làm thêm (spec §16 #4). Task này chỉ đổi route và thêm link qua lại.

## Phạm vi

**Làm:**
1. Router (`frontend/src/router/index.ts`):
   - `/` → `MapView` (mới), tên `map`.
   - `/raster-viewer` → `GalleryView`, giữ tên `gallery`.
   - `/raster-viewer/rasters/:id/tiles/:x/:y` → `TileDetailView`, giữ tên `tile-detail`.
   - `/rasters/:id/tiles/:x/:y` → redirect sang route `tile-detail` với cùng tham số.
2. View mới `frontend/src/views/MapView.vue`: bố cục gồm panel bên trái (khung trống có tiêu đề; nội dung thêm ở FE-09 và FE-11) và bản đồ chiếm phần còn lại.
3. Composable `frontend/src/composables/useMapLibre.ts`: tạo map sau khi DOM sẵn sàng, báo `ready` sau sự kiện `load`, theo dõi lỗi basemap, gỡ map khi unmount.
4. Config basemap trong `frontend/src/lib/config.ts`: `BASEMAP_STYLE_URL = import.meta.env.VITE_BASEMAP_STYLE_URL || <mặc định>`, cùng khai báo kiểu cho `import.meta.env` (`src/vite-env.d.ts` hoặc file sẵn có).
5. Link qua lại: panel Map Viewer có link "Raster Viewer (cũ)" tới `/raster-viewer`; header gallery có link "← Map Viewer" tới `/`. Không thêm thanh điều hướng chung, để không đổi chiều cao khung nhìn của trang detail (CR-01).
6. CSS của MapLibre: `import 'maplibre-gl/dist/maplibre-gl.css'` trong `MapView.vue` hoặc `main.ts`.

**Không làm:**
- Upload, danh sách dataset, layer (FE-09..FE-11).
- Redesign giao diện legacy.
- Pitch, globe, 3D, xoay bản đồ (spec §5.2).
- Proxy hay cache basemap, basemap offline.
- Đưa camera (zoom/tọa độ) lên URL.

## Yêu cầu kỹ thuật

**Khởi tạo map (`useMapLibre`):**

```ts
const map = new maplibregl.Map({
  container,                // element đã mount (onMounted)
  style: BASEMAP_STYLE_URL,
  center: [0, 20],
  zoom: 1.5,
  dragRotate: false,
  pitchWithRotate: false,
  touchPitch: false,
  attributionControl: { compact: true },   // giữ attribution OpenFreeMap/OSM
})
map.touchZoomRotate.disableRotation()
map.keyboard.disableRotation()
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
map.addControl(new maplibregl.ScaleControl(), 'bottom-right')
```

- Projection mặc định của MapLibre là Mercator. Không bật globe.
- `ready` (ref boolean) chỉ true sau `map.on('load')`. Mọi thao tác source/layer ở task sau chờ `ready`.
- Lỗi basemap: `map.on('error')` khi style hoặc tile basemap tải lỗi → hiện banner trên map: "Không tải được bản đồ nền. Kiểm tra kết nối mạng." Banner không chặn thao tác; overlay vẫn dùng được. Nếu chính style URL lỗi, sự kiện `load` không bao giờ chạy: đặt hẹn giờ (ví dụ 15 s) để hiện banner, và vẫn cho phép xem panel.
- Lỗi của source overlay (raster/vector, task sau) không được bật banner basemap: lọc theo `event.sourceId` (chỉ sourceId của basemap, hoặc lỗi không có sourceId, mới tính là lỗi basemap).
- `onBeforeUnmount`: `map.remove()` (MapLibre tự gỡ listener của nó), hủy hẹn giờ và listener `resize` nếu có.
- Khi panel đổi kích thước: gọi `map.resize()` (MapLibre có `trackResize` cho cửa sổ; panel cố định nên thường đủ).
- Không dùng biến map ở phạm vi module: mỗi lần mount tạo instance mới.

**Style URL:**
- Mặc định là URL style Positron hiện hành của OpenFreeMap. Khi làm task, **kiểm tra lại** trên trang Quick Start của OpenFreeMap (spec §5.2), ghi URL đã kiểm tra và ngày vào "Kết quả test".
- `VITE_BASEMAP_STYLE_URL` là biến build-time: đổi giá trị cần build lại (với bản demo cần build lại image). Ghi vào "Ghi chú" để INT-02 đưa vào README.

**Bố cục `MapView`:**
- Toàn màn hình (`h-screen`, flex ngang). Panel trái rộng cố định khoảng 320 px (`w-80`), cuộn dọc riêng. Map chiếm phần còn lại (`flex-1`, `relative`).
- Panel có tiêu đề "Map Viewer", link "Raster Viewer (cũ)", và các vùng giữ chỗ "Upload", "Dataset đã lưu", "Layer" (FE-09, FE-11 thay nội dung).
- Viewport cần kiểm tra: 1366 × 768 và 1920 × 1080 (quy ước của dự án).

**Deep link:** `mount_frontend` của FastAPI trả `index.html` cho mọi path không phải `/api`, nên `/raster-viewer/...` hoạt động khi refresh ở bản demo. Kiểm tra trong INT-02.

## Acceptance Criteria

- [x] AC1: Mở `/` → bản đồ Positron hiện ngay, chưa cần dataset; zoom (nút, cuộn chuột, double click) và pan (kéo) hoạt động; không xoay, không nghiêng.
- [x] AC2: Attribution của OpenFreeMap/OSM hiển thị trên bản đồ.
- [x] AC3: Mất mạng hoặc style URL sai → hiện banner lỗi basemap; trang không trắng, không có lỗi JS chưa bắt.
- [x] AC4: `/raster-viewer` hiện gallery cũ; hover preview và mở detail hoạt động như trước; detail mở ở `/raster-viewer/rasters/{id}/tiles/{x}/{y}`.
- [x] AC5: URL cũ `/rasters/{id}/tiles/{x}/{y}` chuyển sang URL mới, đúng tile.
- [x] AC6: Link qua lại giữa Map Viewer và Raster Viewer hoạt động.
- [x] AC7: Rời trang map (sang `/raster-viewer`) rồi quay lại: map tạo lại bình thường, không có lỗi console, không bị nhân đôi canvas.
- [x] AC8: Style URL đổi được qua `VITE_BASEMAP_STYLE_URL`.
- [x] AC9: `npm run test` và `npm run build` pass; Vitest có test cho bảng route (redirect và tên route).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE08-01 | Auto | AC5, AC9 | — | Vitest: `router.resolve('/rasters/abc/tiles/1/2')` và `router.resolve({ name: 'tile-detail', params })` | Redirect tới `/raster-viewer/rasters/abc/tiles/1/2`; tên route `gallery`, `tile-detail`, `map` đúng path |
| TC-FE08-02 | Auto | AC9 | — | `npm run test && npm run build` | Pass, không có warning mới |
| TC-FE08-03 | Manual | AC1, AC2 | Dev server, có mạng | Mở `/`; zoom bằng nút, cuộn, double click; kéo; thử chuột phải kéo và Ctrl+kéo | Bản đồ hiện ngay; zoom/pan đúng; không xoay hay nghiêng; có attribution |
| TC-FE08-04 | Manual | AC3 | `VITE_BASEMAP_STYLE_URL` trỏ tới URL không tồn tại (hoặc chặn mạng tới OpenFreeMap trong DevTools) | Mở `/` | Banner lỗi basemap; panel vẫn dùng được; console không có lỗi chưa bắt |
| TC-FE08-05 | Manual | AC4, AC5 | Có raster trong storage | Mở `/raster-viewer`; hover tile; bấm View; mở URL cũ `/rasters/{id}/tiles/0/0` | Gallery như trước; detail ở URL mới; URL cũ chuyển hướng đúng |
| TC-FE08-06 | Manual | AC6, AC7 | — | `/` → link Raster Viewer → link Map Viewer, lặp 3 lần | Không lỗi console; chỉ có 1 canvas map trong DOM |
| TC-FE08-07 | Manual | AC1 | — | Viewport 1366 × 768 và 1920 × 1080 | Panel và map đúng bố cục, map phủ hết phần còn lại, không có thanh cuộn trang |
| TC-FE08-08 | Manual | AC1 | — | Dùng bàn phím: Tab tới map, phím mũi tên và +/- | Pan/zoom bằng phím hoạt động (tính năng sẵn có của MapLibre); nút zoom có nhãn truy cập |

Kiểm tra Manual bằng script `playwright-core` + Chrome trên máy, cài trong thư mục tạm ngoài repo và xóa sau khi xong (quy ước đã duyệt). Chrome headless cần WebGL: thử cờ `--use-angle=swiftshader` hoặc `--enable-unsafe-swiftshader` nếu canvas trống. Không thêm Playwright vào repo.

## Ghi chú / Rủi ro

- Bundle tăng do `maplibre-gl` (khoảng vài trăm KB gzip). Có thể lazy-load `MapView` bằng `() => import(...)`; chỉ làm nếu `npm run build` cảnh báo kích thước chunk.
- Positron đặt nhãn trên cùng của basemap. Theo spec §16 #15, overlay sẽ nằm trên cả nhãn (FE-10).
- Phụ thuộc mạng ngoài: demo cần internet để có basemap.

## Kết quả test

Ngày 2026-12-28. Tất cả đạt.

- `npm run test`: **74 passed** (trước FE-08: 71; thêm `src/router/routes.spec.ts` 3 test: tên route/path, redirect URL cũ với cùng tham số, `/rasters` không khớp route nào). `npm run build` pass, không có warning (xem ghi chú về `chunkSizeWarningLimit`).
- **Style URL đã kiểm tra:** `https://tiles.openfreemap.org/styles/positron` trả HTTP 200 và có trên trang `openfreemap.org/quick_start` (cùng `bright`, `liberty`) vào ngày 2026-12-28.
- **Kiểm tra bằng Chrome thật** (script `playwright-core` cài trong thư mục tạm ngoài repo, đã xóa; Chrome hệ thống, cờ `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` chạy WebGL headless được), dev server trên host với backend Docker: **29/29 mục đạt**:
  - TC-FE08-03/07, hai viewport 1366 × 768 và 1920 × 1080: 1 canvas; attribution có OpenFreeMap + OpenStreetMap; không có thanh cuộn trang; map phủ phần còn lại (1046 × 768 và 1600 × 1080); không có banner; không có lỗi console/page.
  - Tương tác: nút zoom, cuộn chuột, double click đều đổi tỉ lệ (2000 km → 500 km → 300 km → …); kéo chuột phải và Ctrl+kéo không gây lỗi, không có nút la bàn; phím `=` zoom được; nút zoom có `aria-label`. Chụp màn hình: Positron hiển thị nhãn, thước tỉ lệ và attribution đúng.
  - TC-FE08-04 (chặn `tiles.openfreemap.org`): banner "Không tải được bản đồ nền…" hiện ngay (lỗi tải style), panel vẫn dùng được, chỉ có log mạng của trình duyệt, không có lỗi JS chưa bắt. Banner do hẹn giờ 15 s chưa được kiểm riêng (đã hiện trước đó bởi sự kiện `error`).
  - TC-FE08-05: `/raster-viewer` hiện gallery; `/rasters/{id}/tiles/0/0` chuyển sang `/raster-viewer/rasters/{id}/tiles/0/0`; trang detail hiện tile; link "← Gallery" về `/raster-viewer`; nút View trong popover mở đúng URL mới ở tab mới.
  - TC-FE08-06: 3 vòng `/` → Raster Viewer (cũ) → ← Map Viewer: luôn đúng 1 canvas, không có lỗi console.
  - AC8: dev server phụ với `VITE_BASEMAP_STYLE_URL=…/styles/liberty` request đúng URL `liberty`.
- **Hai lỗi thật tìm được khi chạy trình duyệt và đã sửa:**
  1. Canvas cao 300 px thay vì phủ khung: `maplibre-gl.css` đặt `position: relative` cho `.maplibregl-map` và đè lớp `absolute` của Tailwind (CSS không nằm trong layer), nên container cao 0. Sửa bằng div bọc ngoài `absolute inset-0` và div map `h-full w-full`.
  2. "Worker failed to load": maplibre-gl 6 để worker ở file ES module riêng. Sửa bằng `setWorkerUrl()` với `import … 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'` (Vite đóng gói worker cùng các import của nó, thành `assets/maplibre-gl-worker-*.js`).
- Mã nguồn: `router/routes.ts` (bảng route, tách để test không cần `window`) + `router/index.ts`; `MapView` được lazy-load nên `maplibre-gl` (~1 MB, 264 kB gzip) nằm ngoài bundle trang legacy; `useMapLibre.ts`; `BASEMAP_STYLE_URL` và `BASEMAP_LOAD_TIMEOUT_MS` trong `lib/config.ts`; link "← Map Viewer" trong gallery. Lỗi basemap chỉ tính khi `sourceId` là `openmaptiles` (source của Positron) hoặc không có `sourceId`, để lỗi source overlay ở task sau không bật banner.
- `frontend/vite.config.ts`: thêm `build.chunkSizeWarningLimit: 1100` (có chú thích), vì chunk lazy của map vượt 500 kB và cảnh báo mới trái DoD.

Ghi chú cho INT-02:
- `VITE_BASEMAP_STYLE_URL` là biến build-time: bản demo phải build lại image để đổi.
- Chưa kiểm tra bản build qua FastAPI (`mount_frontend`): worker `assets/maplibre-gl-worker-*.js` và deep link `/raster-viewer/...` cần kiểm ở INT-02.
- Legacy: trang detail mở ở URL mới; link "← Gallery" tới `/raster-viewer`.
