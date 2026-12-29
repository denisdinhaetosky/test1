# FE-12: Danh mục basemap, dựng style và ghi nhớ lựa chọn (CR-05)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 60m |
| Phụ thuộc | FE-08 |
| Spec | `map-viewer-upgrade-spec.md` §17.1, §17.2, §17.4 (ghi nhớ), §17.7 mục 1, 4, 7, 10, §17.8 #2–#4 |

## Mô tả

As a map user, I want a fixed list of basemaps (vector, raster and none) that the app can turn into MapLibre styles and remember my choice from, so that I can switch basemaps and get the same one back after a reload.

Bối cảnh: hiện `frontend/src/lib/config.ts` có một `BASEMAP_STYLE_URL` duy nhất (env hoặc Positron). Task này chỉ làm phần logic thuần (không Vue, không MapLibre runtime); FE-13 dùng nó để đổi style, FE-14 dùng nó cho ô chọn.

## Phạm vi

**Làm:**
1. Module thuần `frontend/src/lib/basemaps.ts`: kiểu dữ liệu, danh mục có sẵn theo spec §17.1, dựng danh mục có/không có `VITE_BASEMAP_STYLE_URL`, nền mặc định, kiểm tra hợp lệ, dựng style MapLibre, đọc/ghi lựa chọn.
2. `config.ts`: chỉ đọc env (`CONFIGURED_BASEMAP_STYLE_URL`, rỗng khi không đặt); bỏ fallback Positron ở đây (chuyển vào danh mục). Giữ `BASEMAP_LOAD_TIMEOUT_MS`. `useMapLibre` khởi tạo bằng `toStyle` của nền mặc định thay cho `BASEMAP_STYLE_URL`, để app chạy y như cũ (chưa đọc lựa chọn đã lưu; việc đó thuộc FE-13).
3. Vitest `basemaps.spec.ts`.

**Không làm:**
- Đổi style trên map, xử lý lỗi (FE-13); ô chọn, banner (FE-14).
- Cho người dùng nhập URL nền; endpoint cấu hình ở backend.

## Yêu cầu kỹ thuật

**Kiểu dữ liệu:**

```ts
type BasemapKind = 'vector' | 'raster' | 'none'
interface VectorBasemap { id: string; name: string; kind: 'vector'; styleUrl: string }
interface RasterBasemap {
  id: string; name: string; kind: 'raster'
  tiles: string[]; attribution: string
  tileSize?: 256 | 512        // mặc định 256
  scheme?: 'xyz' | 'tms'      // mặc định 'xyz'
  minzoom?: number            // mặc định 0
  maxzoom?: number            // mặc định 19
  bounds?: [number, number, number, number]
}
interface NoBasemap { id: 'none'; name: 'Không nền'; kind: 'none' }
type Basemap = VectorBasemap | RasterBasemap | NoBasemap
```

**Hàm (đều thuần, có test):**
- `buildCatalog(configuredStyleUrl: string): Basemap[]`: chuỗi rỗng/chỉ khoảng trắng → danh mục có sẵn; có giá trị → thêm `{ id: 'configured', name: 'Nền cấu hình', kind: 'vector' }` lên đầu. Thứ tự: [configured], positron, liberty, bright, dark, osm, none.
- `defaultBasemapId(catalog)`: `configured` nếu có, ngược lại `positron`.
- `validateCatalog(catalog): string[]`: trả danh sách lỗi (rỗng = hợp lệ) theo bảng §17.2: id trùng; URL không phải `http`/`https`; `tiles` rỗng hoặc thiếu placeholder (`{z}` + `{x}` + `{y}`, hoặc `{quadkey}`); `tileSize` ∉ {256, 512}; `scheme` ∉ {xyz, tms}; zoom không nguyên hoặc sai thứ tự hoặc > 22; `attribution` rỗng; `bounds` sai.
- `toStyle(basemap): string | StyleSpecification`:
  - vector → `styleUrl`.
  - raster → `{ version: 8, sources: { 'basemap-raster': { type: 'raster', tiles, tileSize, scheme, minzoom, maxzoom, attribution, bounds? } }, layers: [{ id: 'basemap-raster', type: 'raster', source: 'basemap-raster' }] }` với giá trị mặc định đã điền.
  - none → `{ version: 8, sources: {}, layers: [{ id: 'basemap-background', type: 'background', paint: { 'background-color': '#f3f4f6' } }] }`.
  - Style raster/none không có `glyphs`/`sprite` (overlay không cần, xem FE-10).
- `loadBasemapId(storage, catalog)` / `saveBasemapId(storage, id)`: key `mapViewer.basemap`. `storage` là `Pick<Storage, 'getItem' | 'setItem'> | null` để test; mọi exception (bị chặn, quota) được nuốt. Id không có trong danh mục → `defaultBasemapId`.
- Hằng `BASEMAP_STORAGE_KEY`, `NO_BASEMAP_ID = 'none'`.

**Danh mục có sẵn:** đúng bảng spec §17.1 (URL, tên, `maxzoom` 19 và attribution của OSM có link `https://www.openstreetmap.org/copyright`).

## Acceptance Criteria

- [x] AC1: Không đặt env → danh mục 6 mục theo thứ tự trên, mặc định `positron`. Đặt env → thêm `configured` lên đầu và là mặc định.
- [x] AC2: `validateCatalog` của danh mục có sẵn trả mảng rỗng; mục có sẵn đều dùng `https`; mỗi quy tắc ở §17.2 có ít nhất một test lỗi.
- [x] AC3: `toStyle` dựng đúng style vector/raster/none; giá trị mặc định `tileSize` 256, `scheme` xyz, `minzoom` 0, `maxzoom` 19 được điền; ID source/layer không bắt đầu bằng `src-` (`isOverlaySourceId` trả `false`).
- [x] AC4: Đọc/ghi lựa chọn: id hợp lệ được khôi phục; id lạ, giá trị rỗng, `storage` null hoặc ném exception → nền mặc định, không ném lỗi ra ngoài.
- [x] AC5: App vẫn build và chạy như cũ (FE-13 mới chuyển sang danh mục); `npm run test` và `npm run build` pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE12-01 | Auto | AC1 | — | `buildCatalog('')`, `buildCatalog('  ')` | 6 mục, mặc định `positron` |
| TC-FE12-02 | Auto | AC1 | — | `buildCatalog('https://x/style.json')` | 7 mục, đầu là `configured`, mặc định `configured` |
| TC-FE12-03 | Auto | AC2 | — | `validateCatalog(buildCatalog(''))` | `[]`; mọi URL có sẵn bắt đầu bằng `https://` |
| TC-FE12-04 | Auto | AC2 | — | Từng mục lỗi: id trùng, `ftp://`, tiles rỗng, thiếu `{y}`, `{quadkey}` hợp lệ, tileSize 300, scheme `wms`, minzoom > maxzoom, maxzoom 23, zoom 1.5, attribution rỗng, bounds south > north | Mỗi ca có đúng lỗi tương ứng; `{quadkey}` không lỗi |
| TC-FE12-05 | Auto | AC3 | — | `toStyle` cho positron, osm, none, raster có `tileSize` 512 + `scheme` tms + `bounds` | Đúng cấu trúc; mặc định được điền; không có `glyphs`/`sprite` ở raster/none |
| TC-FE12-06 | Auto | AC3 | — | `isOverlaySourceId` với mọi source ID của style dựng ra | `false` |
| TC-FE12-07 | Auto | AC4 | storage giả | Ghi `osm` rồi đọc; đọc `xyz`; đọc khi trống; `storage = null`; `getItem`/`setItem` ném lỗi | `osm`; mặc định; mặc định; mặc định; mặc định, không ném |
| TC-FE12-08 | Auto | AC5 | — | `npm run test`, `npm run build` | Pass, không warning mới |

## Ghi chú / Rủi ro

- URL OpenFreeMap đã kiểm tra trả 200 ngày 2026-12-29; kiểm tra lại trong INT-03.
- `{s}` không được MapLibre hỗ trợ; nếu sau này thêm nguồn có subdomain thì liệt kê từng URL.
- Mục `configured` cho phép `http` (máy chủ tự host trong mạng nội bộ); mục có sẵn luôn `https`.

## Kết quả test

**2026-12-29.**

- `npm run test`: 173 pass (18 file); mới: `basemaps.spec` (12 test: danh mục có/không env, mặc định, `validateCatalog` đủ mọi quy tắc §17.2 và `{quadkey}`, `toStyle` vector/raster/none và giá trị mặc định, ID không bắt đầu `src-`, ghi nhớ lựa chọn với storage giả/null/ném lỗi). `npm run build` (gồm `vue-tsc -b`) sạch (TC-FE12-01..08).
- `config.ts`: `BASEMAP_STYLE_URL` đổi thành `CONFIGURED_BASEMAP_STYLE_URL` (rỗng khi không đặt); `useMapLibre` khởi tạo bằng `toStyle` của nền mặc định, hành vi giữ như cũ.
- Quyết định nhỏ: `validateCatalog` cho phép `http` ở mọi mục (mục có sẵn đều `https`, có test riêng); `bounds` phải nằm trong ±180/±90 và west ≤ east, south ≤ north.
- URL OpenFreeMap (4 style) và tile OSM `0/0/0.png` trả HTTP 200 ngày 2026-12-29; INT-03 kiểm tra lại.
