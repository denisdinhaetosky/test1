# FE-13: Cơ chế đổi basemap, giữ overlay và xử lý lỗi (CR-05)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 150m |
| Phụ thuộc | FE-10, FE-12 |
| Spec | `map-viewer-upgrade-spec.md` §17.3, §17.4, §17.6, §17.7 mục 2, 4, 5, 6, 10, §17.8 #1, #4, #5 |

## Mô tả

As a map user, I want to switch the basemap at any time without losing my layers, and to keep seeing my layers when a basemap fails, so that changing the background never disturbs my work.

Bối cảnh:
- `map.setStyle` xoá mọi source và layer của style cũ, kể cả overlay. Trong lúc style mới đang tải, `addSource`/`addLayer` báo lỗi "Style is not done loading".
- Hiện `useMapLibre` chỉ bật `ready` một lần ở sự kiện `load`; `useLayers` bỏ `LayerDefinition` sau khi thêm lên map (`pending`), nên không dựng lại được overlay.
- Không dùng `transformStyle` (spec §17.3): MapLibre 6.23.1 chờ `style.load` của style trước, nên style lỗi làm treo mọi lần đổi sau.
- Camera không cần lưu/khôi phục: MapLibre chỉ áp `center`/`zoom` của style khi camera chưa từng đổi (`src/ui/map.ts`, handler `style.load`), mà map được khởi tạo với `center`/`zoom` riêng. INT-03 kiểm tra lại (K7).

## Phạm vi

**Làm:**
1. Module thuần `frontend/src/lib/basemapSwitcher.ts`: bộ điều khiển đổi nền (nền đang chọn, đang tải, lỗi, tự chuyển "Không nền"), không import Vue hay MapLibre runtime.
2. `basemapStatus.ts`: thêm `reset()` (xoá health, timer, tắt banner) để gọi mỗi lần đổi nền.
3. `useMapLibre.ts`:
   - Khởi tạo bằng nền đã lưu (`loadBasemapId(localStorage, catalog)`), dùng `toStyle`.
   - `ready` theo `style.load` (thay cho `load`): `false` khi bắt đầu đổi, `true` khi style mới tải xong.
   - Trả thêm `catalog`, `basemapId` (ref, nền đang hiện trên ô chọn), `basemapLoading` (ref), `setBasemap(id)`. `basemapError` đổi từ `boolean` thành `{ name: string; fellBack: boolean } | null`.
4. `useLayers.ts`:
   - Giữ `LayerDefinition` của mọi layer đang có (thay `pending` bằng map `layerId → definition`; `remove` xoá khỏi map này).
   - Mỗi khi `ready` chuyển `true`: thêm mọi overlay chưa có trên map (`addToMap` đã bỏ qua source có sẵn), áp ẩn/hiện và opacity hiện tại, rồi `applyOrder`.
   - `zoomTo` chạy khi đã có map instance, không chờ `ready` (camera không phụ thuộc style).
5. `MapView.vue`: chỉ sửa đủ để biên dịch với kiểu `basemapError` mới (banner giữ câu cũ; câu theo tên nền thuộc FE-14).
6. Vitest: `basemapSwitcher.spec.ts`, bổ sung `basemapStatus.spec.ts` và `useLayers.spec.ts`.

**Không làm:**
- Ô chọn, trạng thái "Đang tải…", câu banner theo tên nền, attribution `compact: false` (FE-14).
- Khoá upload hoặc ô chọn khi đổi nền; tự quay về nền trước; prefetch.
- Lưu/khôi phục camera (không cần, xem Bối cảnh).

## Yêu cầu kỹ thuật

**`basemapSwitcher.ts`:**

```ts
interface SwitcherState { selectedId: string; loading: boolean; error: { name: string; fellBack: boolean } | null }
interface SwitcherDeps {
  catalog: Basemap[]
  apply(basemap: Basemap): void        // useMapLibre: ready=false; status.reset(); map.setStyle(toStyle(b), { diff: false })
  save(id: string): void               // saveBasemapId(localStorage, id)
  onChange(state: SwitcherState): void
  timeoutMs: number                    // BASEMAP_LOAD_TIMEOUT_MS
}
createBasemapSwitcher(deps, initialId): {
  select(id: string): void   // người dùng chọn
  started(): void            // style ban đầu đã truyền vào constructor: chỉ bật timer, loading=true
  styleLoaded(): void        // map 'style.load'
  styleError(): void         // map 'error' không có sourceId trong lúc chưa tải xong style
  dispose(): void
}
```

Quy tắc:
- `select(id)`: id không có trong danh mục → bỏ qua. Ghi `save(id)`, xoá `error`, `selectedId = id`, `loading = true`, `apply`, khởi động lại timer. Id trùng `selectedId` và không có `error` (kể cả khi đang tải) → không làm gì.
- `styleLoaded()`: tắt timer, `loading = false`. Không xoá `error` nếu `error.fellBack` (banner tự chuyển phải còn).
- Timer hết hạn khi `loading`, hoặc `styleError()` khi `loading`, với nền hiện tại khác `none` → `error = { name, fellBack: true }`, `selectedId = 'none'`, **không** `save`, `apply(none)`.
- Đang ở `none` mà vẫn lỗi (không xảy ra với style inline) → chỉ tắt `loading`, không lặp.
- `dispose()` tắt timer; sau `dispose` mọi lời gọi bị bỏ qua.

**`useMapLibre.ts`:**
- `map.on('style.load')` → `ready = true`, `switcher.styleLoaded()`, `status.onLoad()`.
- `map.on('error')`: có `sourceId` → như cũ (`status.onError`); không có `sourceId` và `ready === false` → `switcher.styleError()`; không có `sourceId` và đã `ready` (sprite, glyph) → `status.onError` như cũ.
- `basemapError` = `switcher.error` nếu có; ngược lại, nếu `status` báo lỗi tile → `{ name: tên nền đang hiện, fellBack: false }`; ngược lại `null`.
- Bỏ timer riêng hiện có (`loadTimer`): timer nằm trong switcher.
- Unmount: `switcher.dispose()`, `status.dispose()`, `map.remove()` như cũ.

**`useLayers.ts`:** `flush()` thành "đồng bộ lại toàn bộ": với mỗi layer trong state theo thứ tự, `addToMap(definition)`, `applyVisibility`, `applyOpacity`; sau cùng `applyOrder`. Listener `error`/`sourcedata` gắn một lần cho mỗi map instance như cũ (listener của map không mất khi đổi style).

## Acceptance Criteria

- [x] AC1: Đổi nền (vector ↔ raster ↔ none) → overlay xuất hiện lại trên style mới với đúng thứ tự, ẩn/hiện, opacity; basemap dưới cùng.
- [x] AC2: Thêm, gỡ, ẩn/hiện, opacity, Lên/Xuống trong lúc `ready = false` chỉ đổi state, không gọi API map; khi `style.load` thì state cuối được áp, layer đã gỡ không quay lại, không trùng source/layer.
- [x] AC3: `zoomTo` chạy cả khi style đang tải.
- [x] AC4: Chọn liên tục nhiều nền: chỉ nền cuối được `apply` sau cùng và được lưu; timer chỉ tính cho lần cuối.
- [x] AC5: Style lỗi (lỗi không có `sourceId` khi đang tải, hoặc hết 15 s) → tự chuyển `none`, `error.fellBack = true`, không ghi `localStorage`; áp dụng cả lúc mở trang. Lỗi tile sau khi style đã tải → chỉ `basemapError` với `fellBack = false`, không chuyển nền.
- [x] AC6: Mở trang khôi phục nền đã lưu; id lạ hoặc `localStorage` bị chặn → nền mặc định.
- [x] AC7: Unmount trong lúc đang đổi nền không để lại timer hay lỗi console.
- [x] AC8: Vitest pass, có test cho các AC trên; `npm run build` sạch; hành vi hiện có của FE-10/FE-11 không đổi (test cũ vẫn pass).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE13-01 | Auto | AC4 | switcher, fake timers | `select('liberty')`, `select('osm')`, `select('dark')` | `apply` lần cuối là `dark`; `save` lần cuối `dark`; `loading = true` |
| TC-FE13-02 | Auto | AC4 | như trên | `styleLoaded()` | `loading = false`, `error = null` |
| TC-FE13-03 | Auto | AC5 | switcher đang tải `liberty` | `styleError()` | `selectedId = 'none'`, `error = { name: 'Liberty', fellBack: true }`, `apply(none)`, không `save('none')` |
| TC-FE13-04 | Auto | AC5 | switcher đang tải | tiến timer 15 s | Như TC-03 |
| TC-FE13-05 | Auto | AC5 | sau TC-03 | `styleLoaded()` (của none) | `error.fellBack` vẫn còn; `select('positron')` thì `error = null` |
| TC-FE13-06 | Auto | AC5 | `started()` với nền ban đầu `positron` | tiến timer 15 s | Tự chuyển `none` (lỗi lúc mở trang) |
| TC-FE13-07 | Auto | AC5 | đang ở `none`, `loading` | `styleError()` / timer | Không `apply` thêm, không lặp |
| TC-FE13-08 | Auto | AC7 | switcher đang tải | `dispose()`, tiến timer | Không gọi `apply`/`onChange` |
| TC-FE13-09 | Auto | — | `basemapStatus` có lỗi | `reset()` | Banner tắt; lỗi cũ không quay lại khi có tile tải xong |
| TC-FE13-10 | Auto | AC1 | `useLayers` + map giả, 2 raster + 1 vector, 1 ẩn, 1 opacity 0,5 | Giả lập đổi style: `ready=false`, xoá sources/layers của map giả, `ready=true` | Mọi source/style-layer có lại, đúng thứ tự, ẩn/hiện và opacity đúng |
| TC-FE13-11 | Auto | AC2 | như trên, `ready=false` | Gỡ 1 layer, thêm 1 vector, đổi opacity, Lên/Xuống, rồi `ready=true` | Không gọi API map khi chưa ready; sau đó state cuối được áp; layer đã gỡ không có; không trùng |
| TC-FE13-12 | Auto | AC3 | `ready=false` | `zoomTo(id)` | `fitBounds`/`flyTo` được gọi |
| TC-FE13-13 | Auto | AC6 | storage giả | Mở với `osm` đã lưu; với `abc`; với storage ném lỗi | `osm`; mặc định; mặc định |
| TC-FE13-14 | Auto | AC8 | — | `npm run test`, `npm run build` | Pass, không warning mới |
| TC-FE13-15 | Manual | AC1, AC5 | dev server cổng 15173, backend 18000 | Gọi `setBasemap` qua console hoặc script; thêm 2 raster + 1 vector; đổi nền; dùng style URL lỗi | Overlay giữ nguyên; style lỗi → không nền, overlay vẫn hiện |

## Ghi chú / Rủi ro

- Giả định cần kiểm tra trong INT-03 (K1): sự kiện `style.load` của style đã bị thay không tới map (MapLibre gỡ evented parent khi `_updateStyle`). Nếu sai, cần so `map.style` với style lúc gọi `setStyle` trước khi bật `ready`.
- Lỗi không có `sourceId` trước `style.load` được coi là lỗi style. Nếu sprite/glyph lỗi trước `style.load` làm tự chuyển nhầm thì ghi lại và chỉ dùng timer.
- Overlay tải lại tile sau mỗi lần đổi nền (Style mới); tile bản đồ có `immutable` nên lấy từ cache trình duyệt. GeoJSON được tải lại theo `data` URL.

## Kết quả test


**2026-12-29.**

- `npm run test`: 191 pass (19 file); mới: `basemapSwitcher.spec` (12 test: chỉ lần chọn cuối được áp và lưu, timer tính từ lần cuối, tự chuyển "Không nền" khi lỗi style hoặc quá 15 s mà không ghi `localStorage`, lỗi lúc mở trang, banner tự chuyển còn đến khi chọn lại, không lặp ở "Không nền", `dispose`), `basemapStatus.spec` (`reset`), `useLayers.spec` (thêm lại overlay sau đổi style giữ thứ tự/ẩn/opacity, state đổi khi `ready = false` mà không gọi API map, hai lần đổi style liên tiếp, `zoomTo` khi đang tải). `npm run build` (gồm `vue-tsc -b`) sạch (TC-FE13-01..14).
- Test cũ "zooms to a layer only when the map is ready" mâu thuẫn với AC3 nên được thay bằng TC-FE13-12.
- `useLayers`: `watch(ready)` dùng `flush: 'sync'` để overlay quay lại ngay trong `style.load`, kể cả khi style đổi hai lần trong cùng một tick (nếu để mặc định, `ready` true → false → true trong một tick sẽ không kích hoạt watcher).
- `useMapLibre`: `ready` theo `style.load` thay cho `load`. `status.onLoad()` giờ chỉ gọi ở `style.load`.
- TC-FE13-15 (Chrome thật) đã chạy sau khi FE-14 có ô chọn, cùng script TC-FE14-03/05: 2 raster + 1 vector, đổi qua Liberty, OSM, Không nền, Dark, Bright, Positron giữ nguyên overlay (thứ tự, ẩn/hiện, opacity), camera không đổi; style lỗi (chặn host) → "Không nền", overlay còn, không ghi `localStorage`. Chi tiết ở [FE-14](FE-14-basemap-picker-ui.md). Hai giả định MapLibre trong "Ghi chú / Rủi ro" còn phải kiểm ở INT-03 (K1 đổi nhanh liên tục, K5).
