# FE-01: Khung Vue, API client, `tileMath` + Vitest

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Frontend |
| Ước lượng | 30m |
| Phụ thuộc | SH-01 |
| Spec | §3, §4.3 |

## Mô tả

As a frontend developer, I want routing, a typed API client and tested tile-mapping functions, so that the gallery, hover preview and detail page share one correct implementation.

## Phạm vi

**Làm:**
- Vue Router: `/` → `GalleryView`, `/rasters/:id/tiles/:x/:y` → `TileDetailView` (để trống nội dung, FE-02/FE-04 làm tiếp).
- `src/lib/api.ts`: type `RasterMetadata`, `ApiError`; hàm `listRasters`, `getRaster`, `uploadRaster`, `tileUrl`.
- `src/lib/config.ts`: hằng số UI.
- `src/lib/tileMath.ts` + `src/lib/tileMath.spec.ts` (Vitest).
- Cài Tailwind CSS v4: `npm install -D tailwindcss @tailwindcss/vite`, thêm plugin `tailwindcss()` vào `vite.config.ts`, `src/style.css` chứa `@import "tailwindcss";`. Xoá CSS mẫu của scaffold.

**Không làm:**
- Giao diện gallery, popover, detail → FE-02..FE-04.
- Thư viện UI component, state management (Pinia), thư viện GIS (spec §3.1). State giữ trong component/composable.

## Yêu cầu kỹ thuật

**`config.ts`:** `HOVER_DELAY_MS = 250`, `CLOSE_DELAY_MS = 200`, `PREVIEW_SIZE = 128`, `DETAIL_SIZE = 512`, `MIN_HIGHLIGHT_PX = 2`. `tileSize` **không** đặt ở đây mà lấy từ metadata backend.

**`api.ts`:**
- Dùng `fetch`, base path `/api`.
- Response lỗi → throw `ApiError { status, code, detail }` đọc từ body `{detail, code}`; body không phải JSON → `code = "NETWORK_ERROR"` hoặc `"INTERNAL_ERROR"`.
- `uploadRaster(file: File, signal?)` dùng `FormData` field `file`.
- `tileUrl(id, x, y, size)` → `/api/rasters/{id}/tiles/{x}/{y}.png?size={size}`.

**`tileMath.ts`** (hàm thuần, không phụ thuộc DOM):

| Hàm | Mô tả |
|---|---|
| `pointerToPixel(offsetX, offsetY, displayedW, displayedH, rasterW, rasterH)` | `floor(offset / displayed × raster)`, clamp về `[0, raster - 1]` |
| `pixelToTile(px, py, tileSize)` | `{ x: floor(px / tileSize), y: floor(py / tileSize) }` |
| `tileWindow(x, y, tileSize, rasterW, rasterH)` | `{ colOff, rowOff, width, height }` theo spec §4.4 |
| `tileRectOnDisplay(x, y, tileSize, rasterW, rasterH, displayedW, displayedH)` | Khung tile trên thumbnail (px hiển thị), cắt ở biên, mỗi cạnh tối thiểu `MIN_HIGHLIGHT_PX` |
| `isTileInRange(x, y, tileColumns, tileRows)` | Kiểm tra tọa độ hợp lệ (dùng cho detail page) |

- Thêm script `"test": "vitest run"` vào `package.json`.

## Acceptance Criteria

- [ ] AC1: Hai route hoạt động; mở trực tiếp `/rasters/x/tiles/0/0` trên Vite dev server không bị 404.
- [ ] AC2: `api.ts` ném `ApiError` có `code` đúng khi backend trả lỗi.
- [ ] AC3: `tileMath` đúng công thức spec §4.3–4.4, có clamp ở biên và xử lý tile biên.
- [ ] AC4: `npm run test` pass.
- [ ] AC5: Class Tailwind có hiệu lực trong dev và trong `npm run build`.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE01-01 | Auto | AC3 | Raster 4096×4096, hiển thị 512×512, tile 512 | `pointerToPixel(256, 128, …)` → `pixelToTile` | Pixel `(2048, 1024)`, tile `(4, 2)` (ví dụ spec §4.3) |
| TC-FE01-02 | Auto | AC3 | Raster 1000×700, hiển thị 512×358 | `pointerToPixel(512, 358, …)` (đúng mép phải/dưới) | `(999, 699)`, không vượt raster; tile `(1, 1)` |
| TC-FE01-03 | Auto | AC3 | Như trên | `pointerToPixel(-1, -1, …)` | `(0, 0)` |
| TC-FE01-04 | Auto | AC3 | Raster 1000×700, tile 512 | `tileWindow(1, 1, …)` | `{colOff: 512, rowOff: 512, width: 488, height: 188}` |
| TC-FE01-05 | Auto | AC3 | Raster 40000×40000, hiển thị 512×512 | `tileRectOnDisplay(0, 0, …)` | Width/height ≥ 2 px; tile biên bị cắt đúng mép ảnh |
| TC-FE01-06 | Auto | AC3 | `tileColumns=2, tileRows=2` | `isTileInRange(2, 0)`, `(-1, 0)`, `(1, 1)` | `false`, `false`, `true` |
| TC-FE01-07 | Auto | AC2 | Mock `fetch` trả 404 `{detail, code: "RASTER_NOT_FOUND"}` | `getRaster("x")` | Throw `ApiError` với `status=404`, `code="RASTER_NOT_FOUND"` |
| TC-FE01-08 | Manual | AC1 | `npm run dev` | Mở `http://localhost:5173/rasters/abc/tiles/0/0` | Hiển thị `TileDetailView` (rỗng), không 404 |
| TC-FE01-09 | Manual | AC5 | Thêm tạm `class="text-red-600"` vào một phần tử | `npm run dev`, sau đó `npm run build && npm run preview` | Chữ đỏ ở cả hai chế độ |

## Ghi chú / Rủi ro

- Dùng TypeScript (scaffold `vue-ts`); spec không bắt buộc nhưng giúp khớp contract.

## Kết quả test

Ngày 2026-12-28. `npm run test` → 2 file, 18 test pass. `npm run build` (gồm `vue-tsc`) pass, không lỗi kiểu.

| ID | Kết quả | Ghi chú |
|---|---|---|
| TC-FE01-01 | Pass | `tileMath.spec.ts` |
| TC-FE01-02 | Pass | `tileMath.spec.ts` |
| TC-FE01-03 | Pass | `tileMath.spec.ts` |
| TC-FE01-04 | Pass | `tileMath.spec.ts` |
| TC-FE01-05 | Pass | `tileMath.spec.ts` (gồm tile cuối bị phóng lên tối thiểu 2 px nhưng vẫn nằm trong ảnh) |
| TC-FE01-06 | Pass | `tileMath.spec.ts` |
| TC-FE01-07 | Pass | `api.spec.ts` (mock `fetch`, 404 `RASTER_NOT_FOUND`) |
| TC-FE01-08 | Pass một phần | Qua dòng lệnh: `curl localhost:5173/rasters/abc/tiles/0/0` → 200 `text/html`, có `<div id="app">` (SPA fallback của Vite). **Chưa nhìn thấy trang trên trình duyệt** |
| TC-FE01-09 | Pass một phần | Thêm tạm `text-red-600`: class có trong CSS do dev server sinh ra (`/src/style.css`) và trong CSS của `npm run build`; đã hoàn tác. **Chưa nhìn thấy chữ đỏ trên trình duyệt** |

Hai mục "chưa nhìn thấy" nằm trong checklist UI gộp sau FE-04 (môi trường session này không có trình duyệt).

Test bổ sung trong `api.spec.ts`: body lỗi không phải JSON → `INTERNAL_ERROR`; lỗi mạng → `NETWORK_ERROR`; request bị `abort` được ném lại nguyên dạng (không bọc thành `ApiError`, để FE-03 phân biệt huỷ chủ động với lỗi); `uploadRaster` gửi `FormData` field `file`; `tileUrl`.

Ghi chú triển khai:
- Route đặt tên `gallery` và `tile-detail` (FE-03 dùng `router.resolve({ name: 'tile-detail' })`).
- `tsconfig` bật `erasableSyntaxOnly`, nên `ApiError` khai báo field tường minh thay vì parameter properties.
- Đã xoá file mẫu của scaffold (`HelloWorld.vue`, `src/assets/*`, `public/icons.svg`) và đổi `<title>` thành "Raster Viewer".
- `vite.config.ts` có thêm cấu hình `test.include` cho Vitest và plugin Tailwind.
