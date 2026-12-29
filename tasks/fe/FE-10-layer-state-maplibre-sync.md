# FE-10: Layer state và đồng bộ với MapLibre cho raster và vector (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 150m |
| Phụ thuộc | FE-08, BE-06, BE-07, BE-08 |
| Spec | `map-viewer-upgrade-spec.md` §5.3, §7.3, §8, §13 mục 4, 5, 7, 9, 10, 11, 16, §16 #7, #9, #15, #17, #18 |

## Mô tả

As a map user, I want rasters and GeoJSON datasets to appear on the map as layers whose order, visibility and opacity follow one consistent state, so that what I see always matches the layer list and nothing is duplicated.

Bối cảnh:
- Spec §5.3: layer trong danh sách là **logical layer** (một dataset). Một GeoJSON cần nhiều style-layer MapLibre (fill, outline, line, circle); khi đổi thứ tự, ẩn hoặc gỡ, phải xử lý cả nhóm và giữ thứ tự bên trong nhóm.
- Một nguồn state Vue duy nhất, đồng bộ sang MapLibre. Không dùng CSS z-index. Dự án không dùng Pinia: dùng composable.
- Basemap luôn ở dưới; overlay nằm trên toàn bộ basemap, kể cả nhãn (spec §16 #15).
- Task này làm phần logic và đồng bộ. Panel UI (danh sách dataset, nút điều khiển) và tự thêm sau upload thuộc FE-11.

## Phạm vi

**Làm:**
1. Module thuần `frontend/src/lib/layerStack.ts` (không import MapLibre hay Vue): kiểu dữ liệu và các phép biến đổi state.
2. Module `frontend/src/lib/layerStyles.ts` (thuần): dựng định nghĩa source và style-layer cho raster và vector từ metadata.
3. Module `frontend/src/map/layerSync.ts`: áp state lên map MapLibre (thêm, sắp xếp, ẩn/hiện, opacity, gỡ).
4. Composable `frontend/src/composables/useLayers.ts`: state reactive + các action (`addRaster`, `addVector`, `remove`, `moveUp`, `moveDown`, `setVisible`, `setOpacity`, `zoomTo`), gọi `layerSync` khi map `ready`. `MapView` tạo một instance và `provide` cho component con.
5. API client: `listVectors`, `getVector` (nếu FE-09 chưa thêm), tiện ích dựng URL tuyệt đối cho tile.

**Không làm:**
- Panel UI, danh sách dataset, tự thêm sau upload (FE-11).
- Lưu cấu hình layer lên backend hay khôi phục sau refresh (spec §5.3: state chỉ trong session).
- Tự tính z/x/y ở frontend (MapLibre tự chọn tile, spec §7.3).
- Style theo thuộc tính, popup, chọn feature, chỉnh màu.

## Yêu cầu kỹ thuật

**Kiểu dữ liệu (`layerStack.ts`):**

```ts
type LayerKind = 'raster' | 'vector'
interface LogicalLayer {
  id: string               // `layer-${kind}-${datasetId}`
  datasetId: string
  kind: LayerKind
  name: string             // filename
  sourceId: string         // `src-${kind}-${datasetId}`
  styleLayerIds: string[]  // thứ tự dưới → trên bên trong nhóm
  visible: boolean
  opacity: number          // 0..1
  bounds: [number, number, number, number]
  maxZoom?: number         // raster: map.maxZoom
  color?: string           // vector
}
// state.layers: thứ tự như panel, phần tử 0 là layer TRÊN CÙNG
```

Các hàm (trả state mới, không sửa tại chỗ, để dễ test):
- `addLayer(layers, layer)`: dataset đã có → giữ nguyên (không tạo trùng), trả kèm cờ `existed`. Layer mới thêm vào **trên cùng**.
- `removeLayer`, `moveUp` (lên trên một bậc), `moveDown`; ở biên thì không đổi.
- `setVisible`, `setOpacity` (kẹp về [0, 1]).
- `renderOrder(layers)`: danh sách style-layer ID từ **dưới lên trên** (đảo thứ tự panel, mỗi nhóm giữ thứ tự bên trong).
- `nextVectorColor(layers)`: màu đầu tiên trong bảng 6 màu chưa được dùng; nếu đã dùng hết thì xoay vòng theo số vector.

**Style (`layerStyles.ts`):**
- Raster: source như spec §7.3:

```ts
{ type: 'raster', tiles: [absoluteTileUrl], scheme: 'xyz', tileSize: 256,
  bounds: map.bounds, minzoom: map.minZoom, maxzoom: map.maxZoom }
```

  Style-layer `${id}-raster`, paint `raster-opacity`, `raster-fade-duration: 0`.
- URL tile tuyệt đối: MapLibre tải tile trong web worker, nên URL tương đối có thể bị phân giải sai. Ghép `window.location.origin + tileUrlTemplate` khi template bắt đầu bằng `/`. **Không** dùng `new URL(...)` vì nó mã hóa `{z}` thành `%7Bz%7D`, làm MapLibre không thay được.
- Vector: source `{ type: 'geojson', data: absoluteDataUrl }`. Bốn style-layer theo thứ tự dưới → trên, luôn tạo đủ bốn (bộ lọc không khớp thì layer trống, không sao):

| Style-layer | Type | Filter | Paint |
|---|---|---|---|
| `${id}-fill` | `fill` | `['match', ['geometry-type'], ['Polygon', 'MultiPolygon'], true, false]` | `fill-color` = màu, `fill-opacity` = 0,25 × opacity |
| `${id}-outline` | `line` | như fill | `line-color` = màu, `line-width` 1,5, `line-opacity` = opacity |
| `${id}-line` | `line` | `['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false]` | `line-color`, `line-width` 2, `line-opacity` |
| `${id}-circle` | `circle` | `['match', ['geometry-type'], ['Point', 'MultiPoint'], true, false]` | `circle-color`, `circle-radius` 5, `circle-stroke-color` `#ffffff`, `circle-stroke-width` 1, `circle-opacity`, `circle-stroke-opacity` |

- Bộ lọc dùng `match` với cả kiểu đơn và Multi để không phụ thuộc vào việc MapLibre trả `geometry-type` là kiểu đơn hay Multi.
- Bảng 6 màu (tương phản với nền Positron sáng): `#d62728`, `#1f77b4`, `#2ca02c`, `#9467bd`, `#ff7f0e`, `#17becf`.
- Hàm `opacityPaint(layer)` trả các cặp (style-layer, thuộc tính paint, giá trị) để `layerSync` áp khi đổi opacity.

**Đồng bộ (`layerSync.ts`):**
- Chỉ chạy khi map đã `load`.
- Thêm: `addSource` rồi `addLayer` cho từng style-layer, **không** truyền `beforeId` (nằm trên toàn bộ basemap). Kiểm tra `map.getSource(sourceId)` trước để không thêm trùng.
- Sắp xếp: duyệt `renderOrder` từ dưới lên, gọi `map.moveLayer(styleLayerId)` (chuyển lên trên cùng) cho từng ID. Kết quả: thứ tự overlay đúng như panel, mọi overlay nằm trên basemap. Chỉ thao tác layer của overlay, không đụng layer basemap.
- Ẩn/hiện: `setLayoutProperty(id, 'visibility', 'visible' | 'none')` cho cả nhóm.
- Opacity: `setPaintProperty` theo `opacityPaint`.
- Gỡ: `removeLayer` cho mọi style-layer **trước**, rồi `removeSource`.
- Lỗi tải tile hoặc dữ liệu của overlay (`map.on('error')` có `sourceId` của overlay): ghi lỗi vào state của layer đó (`error: string`) để FE-11 hiển thị. Không bật banner basemap (FE-08 đã lọc theo sourceId).

**Zoom to layer (`zoomTo`):**
- `map.fitBounds(bounds, { padding: 40, maxZoom })`, với `maxZoom` = `map.maxZoom` của raster, hoặc 16 cho vector.
- Bounds suy biến (một điểm, `west == east` và `south == north`) → `map.flyTo({ center, zoom: 14 })`.

**State Vue (`useLayers.ts`):**
- `layers` là `ref<LogicalLayer[]>`; action gọi hàm thuần của `layerStack` rồi gọi `layerSync`. Không để MapLibre và Vue có hai nguồn state lệch nhau.
- Thêm layer khi map chưa `ready` → xếp hàng, áp khi `load` xong.
- `addRaster(metadata)` từ chối raster có `mapDisplayable = false` (ném lỗi rõ ràng; FE-11 không cho bấm).
- Khi unmount `MapView`: không cần gỡ từng layer vì `map.remove()` (FE-08) gỡ hết; state bị bỏ cùng component.

## Acceptance Criteria

- [x] AC1: Thêm raster có CRS → tile XYZ được request khi pan/zoom; overlay nằm đúng vị trí trên basemap; không request tile ngoài `bounds` hoặc trên `maxzoom` của source (zoom sâu hơn thì MapLibre phóng to tile ở `maxzoom`).
- [x] AC2: Thêm GeoJSON hỗn hợp → điểm, đường, polygon (có lỗ) và các kiểu Multi hiển thị đúng vị trí với đúng kiểu style.
- [x] AC3: Thêm lại cùng dataset không tạo thêm source hay style-layer.
- [x] AC4: Với 2 raster + 1 vector, `moveUp`/`moveDown` đổi đúng thứ tự vẽ giữa các loại; 4 style-layer của vector luôn liền nhau và đúng thứ tự bên trong; basemap luôn ở dưới.
- [x] AC5: `setVisible` và `setOpacity` áp cho cả nhóm style-layer; vector giữ tỷ lệ 0,25 cho fill.
- [x] AC6: `remove` gỡ mọi style-layer rồi mới gỡ source; không có lỗi console; dataset trên server không bị xóa.
- [x] AC7: `zoomTo` đưa map về đúng vùng dữ liệu; vector chỉ có một điểm không gây lỗi.
- [x] AC8: Overlay lỗi tải tile/dữ liệu được ghi vào state của layer, không bật banner basemap.
- [x] AC9: Vitest bao phủ `layerStack` và `layerStyles`; `layerSync` được test với map giả (ghi lại các lời gọi).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE10-01 | Auto | AC3, AC9 | — | Vitest `addLayer` cùng dataset hai lần | Độ dài không đổi; `existed: true` |
| TC-FE10-02 | Auto | AC4, AC9 | 3 layer [V, R2, R1] (V trên cùng) | `renderOrder`; `moveDown(V)`; `moveUp(R1)` ở trên cùng | Dưới → trên: `R1-raster, R2-raster, V-fill, V-outline, V-line, V-circle`; sau `moveDown`: V nằm giữa R1 và R2, nhóm V liền nhau; layer trên cùng `moveUp` không đổi |
| TC-FE10-03 | Auto | AC5, AC9 | — | `setOpacity(1.5)`, `setOpacity(-1)`; `opacityPaint` của vector với 0,8 | Kẹp 1 và 0; `fill-opacity` 0,2, `line-opacity` 0,8, `circle-opacity` 0,8 |
| TC-FE10-04 | Auto | AC1, AC9 | Metadata raster mẫu, `location.origin = http://localhost:5173` | `rasterSource(meta)` | `tiles[0]` = `http://localhost:5173/api/rasters/<id>/map-tiles/{z}/{x}/{y}.png?v=r1-m1` (giữ nguyên `{z}`); `bounds`, `minzoom`, `maxzoom`, `tileSize` 256 |
| TC-FE10-05 | Auto | AC2, AC9 | Metadata vector | `vectorLayers(meta, color)` | 4 layer đúng ID, type, filter `match` có cả kiểu đơn và Multi |
| TC-FE10-06 | Auto | AC9 | — | `nextVectorColor` với 0, 1, 6, 7 vector | Màu 1, màu 2, xoay vòng đúng |
| TC-FE10-07 | Auto | AC3, AC4, AC6, AC9 | Map giả ghi lại lời gọi | `layerSync` thêm 2 raster + 1 vector, thêm lại 1 raster, đổi thứ tự, gỡ vector | Không `addSource` trùng; `moveLayer` theo đúng thứ tự; `removeLayer` ×4 trước `removeSource` |
| TC-FE10-08 | Auto | AC7, AC9 | Map giả | `zoomTo` raster; vector một điểm | `fitBounds` với `maxZoom` của raster; `flyTo` zoom 14 |
| TC-FE10-09 | Manual | AC1 | Đã upload mẫu EPSG:4326 (Singapore), EPSG:3857 (Hà Nội), UTM (Campuchia) | Thêm từng raster (gọi tạm `useLayers` qua devtools hoặc nút tạm trong lúc phát triển; FE-11 thay bằng UI) | Mỗi raster nằm đúng vị trí đã ghi ở SH-02 so với bờ biển/đường của basemap; tab Network có request `map-tiles/{z}/{x}/{y}.png?v=...` |
| TC-FE10-10 | Manual | AC1 | Như trên | Zoom sâu hơn `maxZoom` 3 mức | Không có request với z > `maxZoom` |
| TC-FE10-11 | Manual | AC2 | `vector_mixed.geojson` đã upload | Thêm lên map | Điểm (circle), đường, polygon có lỗ, Multi* đều hiện đúng |
| TC-FE10-12 | Manual | AC4, AC5, AC6 | 2 raster chồng vùng + 1 vector | Đổi thứ tự, ẩn, đổi opacity, gỡ; dùng `map.getStyle().layers` để kiểm tra | Thứ tự trong style đúng panel; nhóm vector liền nhau; basemap ở dưới; không lỗi console |
| TC-FE10-13 | Auto | AC9 | — | `npm run test && npm run build` | Pass |

Kiểm tra Manual bằng script `playwright-core` + Chrome trên máy (cài ngoài repo, xóa sau khi xong). Dùng `map.getStyle().layers` và `map.project` qua `page.evaluate` để kiểm tra thứ tự và vị trí, kết hợp chụp màn hình.

## Ghi chú / Rủi ro

- Nếu MapLibre trong worker xử lý được URL tương đối thì vẫn dùng URL tuyệt đối cho chắc; ghi lại kết quả quan sát.
- Raster opacity 1 che nhãn basemap (spec §16 #15). Đây là hành vi đã chọn.
- Nhiều raster lớn cùng lúc làm tăng số request cache miss; xem rủi ro hiệu năng ở BE-07.

### Việc chuyển từ review CR-04 (2026-12-28)

- **maxZoom lệch cấu hình:** `map.maxZoom` được lưu lúc upload hoặc tính bù (BE-06), nên đổi `MAP_MAX_ZOOM` sau đó không có tác dụng. Khi dùng `map.maxZoom` làm `source.maxzoom`, cân nhắc kẹp theo cấu hình ở backend khi trả metadata (`ensure_map_metadata`), hoặc ghi giới hạn này vào README.
- **Banner basemap (`useMapLibre.ts`):** (a) id source `openmaptiles` đang ghi cứng, nhưng style URL đổi được qua `VITE_BASEMAP_STYLE_URL`; nên lấy danh sách source của style sau `load` (`map.getStyle().sources`) và coi lỗi là lỗi basemap khi `sourceId` thuộc danh sách đó hoặc không có. (b) Banner không tự tắt nếu style tải xong sau hẹn giờ 15 s, hoặc sau một lỗi tile thoáng qua; xóa banner khi `load` chạy hoặc khi tile basemap tải được lại.

## Kết quả test

**2026-12-29.**

- `npm run test`: 129 pass (13 file). Mới: `layerStack.spec`, `layerStyles.spec`, `layerSync.spec` (map giả ghi lời gọi), `useLayers.spec` (hàng đợi trước khi map sẵn sàng, lỗi source ghi vào layer). `npm run build` và `vue-tsc -b` sạch (TC-FE10-01..08, 13).
- Chrome thật (playwright-core + SwiftShader, 22/22 đạt; TC-FE10-09..12). Cách gọi: lấy `useLayers` và `map` qua nội bộ Vue của bản dev, không thêm hook hay nút tạm vào app.
  - Ba raster mẫu (4326 Singapore, 3857 Hà Nội, UTM Campuchia): mọi tile request nằm trong `bounds`, tâm bản đồ sau `zoomTo` nằm trong vùng dữ liệu; ảnh chụp ở zoom 3 cho thấy cả ba đúng thành phố.
  - Zoom 22 trên raster có `maxZoom` 14: request tile lớn nhất z = 14.
  - `vector_mixed.geojson`: `queryRenderedFeatures` có fill 3, outline 3, line 2, circle 2. Hai vector khác màu.
  - Thứ tự trong `getStyle().layers` = thứ tự panel đảo ngược, nhóm vector liền nhau; mọi layer basemap nằm dưới mọi overlay (55 layer nền, rồi overlay); ẩn, opacity (raster 0,4; vector fill 0,2 và line 0,8), gỡ (mất cả style-layer lẫn source), thêm lại đều đúng; layer ẩn vẫn ẩn sau khi đổi thứ tự.
  - Layer thêm trước khi map sẵn sàng xuất hiện khi map sẵn sàng.
  - Chặn request `data.geojson`: lỗi ghi vào layer, banner basemap không bật.
  - Không có lỗi console ngoài request bị chặn có chủ ý.
- Chưa kiểm: hành vi khi mạng chậm/đứt giữa lúc tải tile raster (chỉ kiểm lỗi GeoJSON); hiệu năng với nhiều raster lớn cùng lúc (BE-07/INT-02).
- Phát hiện khi làm: sau lỗi tải, MapLibre vẫn phát `sourcedata` (`sourceDataType: 'visibility'`, `isSourceLoaded: true`), nên không dùng được làm dấu hiệu hồi phục. **Sửa lại sau nghiệm thu (2026-12-29):** cách `sourceDataType === 'content'` cũng sai, vì tile tải xong phát `sourcedata` có `tile.state === 'loaded'` và không có `sourceDataType`; lỗi không bao giờ được xóa. Nay xóa lỗi khi tile của chính source đó tải xong. Đã kiểm bằng Chrome: tile 500 → layer có lỗi; tile tải lại → lỗi mất. Lỗi GeoJSON (tải dữ liệu thất bại) không tự hồi phục, vì MapLibre không thử lại; lỗi giữ đến khi gỡ và thêm lại layer.

### Xử lý các mục chuyển từ review

- **Banner basemap:** lỗi chỉ tính là của overlay khi `sourceId` bắt đầu bằng `src-raster-` hoặc `src-vector-`; mọi lỗi khác (kể cả không có `sourceId`) là lỗi basemap, nên không còn id `openmaptiles` ghi cứng. Banner tắt khi `load` chạy hoặc khi một tile basemap tải xong. Đã kiểm bằng Chrome sau nghiệm thu: tile basemap 500 → banner bật; pan sang vùng có tile mới tải được → banner tắt (tile đã lỗi không tự tải lại nếu vùng nhìn không đổi).
- **maxZoom lệch cấu hình:** không đổi code. Chuyển sang INT-02 để ghi vào README (đổi `MAP_MAX_ZOOM` chỉ có hiệu lực với raster upload sau đó).

### Sửa sau nghiệm thu FE-09/FE-10 (2026-12-29)

Reviewer độc lập + kiểm tra trên bản production tìm 7 lỗi, đã sửa cả 7:

1. Lỗi layer và banner basemap không tự tắt: sửa như trên (tile \`loaded\`); test đổi sang đúng dạng sự kiện của MapLibre.
2. Mất focus bàn phím khi upload: focus chuyển sang nút Hủy khi bắt đầu, và về ô chọn file khi xong, lỗi hoặc hủy.
3. Vùng \`aria-live\` đọc theo từng tick tiến độ: nay chỉ thông báo khi đổi giai đoạn ("Đang tải lên.", "Đang xử lý…", thành công, đã hủy); chữ hiển thị (số byte, %) vẫn có trên màn hình và trên progressbar.
4. \`setVisible\`/\`setOpacity\` trước khi map sẵn sàng: \`flush()\` nay áp lại visibility và opacity; có test.
5. \`timeout: 0\`/\`proxyTimeout: 0\` của proxy Vite không có tác dụng: đã bỏ.
6. Cùng một file lỗi chọn hai lần không được đọc lại: \`role="alert"\` đổi \`key\` theo từng lần lỗi.
7. Thông báo \`INVALID_FILE_TYPE\` chỉ nhắc .tif: đổi thành "Loại file không được hỗ trợ." vì cả raster, vector và gallery cũ cùng dùng mã này.

Kết quả: Vitest 130 pass, \`vue-tsc\` và build sạch; Chrome 12/12 (lỗi tile → có lỗi → tile tải lại → hết lỗi; banner basemap bật rồi tắt; focus ở nút Hủy khi upload, về ô chọn file sau hủy/lỗi/thành công; live region chỉ đổi 1 lần trong upload 100 MB giới hạn 2 MB/s; cùng file lỗi hai lần → alert tạo lại; không lỗi trang).
Chưa kiểm: trình đọc màn hình thật; không có test component cho \`MapUploadPanel\` (repo chưa có jsdom, kiểm bằng Chrome).

### Nghiệm thu lại bản sửa (2026-12-29)

Reviewer độc lập và Chrome trên production tìm 3 vấn đề do chính bản sửa gây ra; đã sửa:

1. **Trạng thái lỗi bật tắt theo từng tile** (đo được 26 lần đổi khi một nửa số tile lỗi): xóa lỗi ngay khi một tile tải được là sai khi chỉ một phần tile lỗi. Nay (\`src/lib/sourceHealth.ts\`) một source chỉ được coi là hồi phục khi có tile tải xong sau lần lỗi cuối **và** 2,5 s không có lỗi mới. Không dùng được sự kiện \`idle\`: khi tile lỗi MapLibre thử lại liên tục (151 lỗi trong 4 s) và không bao giờ idle. Áp dụng cho cả layer lẫn banner basemap.
2. **Focus bị kéo về sau upload dài:** chỉ trả focus về ô chọn file khi focus đang ở nút Hủy hoặc \`body\`; nếu người dùng đã chuyển sang bản đồ thì giữ nguyên.
3. **Gallery cũ mất hướng dẫn ".tif" (trái FE-02):** khôi phục "Chỉ hỗ trợ file .tif hoặc .tiff." cho \`INVALID_FILE_TYPE\`.

Kết quả: Vitest 137 pass, \`vue-tsc\` và build sạch; Chrome trên production (demo, cổng 8001) đạt: tile 500 → lỗi → tile tải lại → hết lỗi; nửa số tile lỗi → lỗi đổi 2 lần thay vì 26; banner basemap bật rồi tắt; focus ở lại bản đồ khi người dùng đã chuyển sang; focus về ô chọn file sau hủy và lỗi server; gallery cũ báo đúng câu cũ.

**Giới hạn đã biết:** MapLibre không phát sự kiện nào cho tile đã lỗi nằm trong cache và không được tải lại, nên khi lỗi đã dừng và còn tile khác tải được, chỉ báo lỗi sẽ tắt dù vùng nhìn vẫn còn "lỗ". Với banner basemap có một lần bật/tắt cho mỗi thao tác pan/zoom cách nhau hơn 2,5 s (4 lần đổi qua 3 thao tác), không còn nhấp nháy theo tile. Lỗi tải GeoJSON không tự hồi phục (MapLibre không thử lại).

### Nghiệm thu commit e407fd7 và sửa (2026-12-29)

- **M1 (Medium): banner basemap không hiện khi tile nền lỗi ngay từ lúc mở trang.** MapLibre coi tile lỗi là "xong", nên \`load\` đến sau các lỗi và xóa banner (bật ở ~486 ms, tắt ở ~495 ms). Nay \`load\` chỉ tắt banner khi không có source nào đang lỗi. Logic banner tách ra \`src/lib/basemapStatus.ts\` để test được (8 test).
- **L1:** hẹn giờ kiểm tra hồi phục không còn chạy mãi: chỉ đặt khi có source đã tải được tile sau lần lỗi (\`sourceHealth.nextCheckIn\`); \`remove()\` gọi \`health.forget\`.
- **L2:** hẹn giờ của banner được dừng sau \`map.remove()\` (\`dispose\`), nên sự kiện phát ra khi gỡ map không tạo hẹn giờ mới.

Kết quả: Vitest 149 pass, \`vue-tsc\` và build sạch. Chrome trên production: tile nền lỗi hết từ đầu → banner bật và giữ; tile tải lại sau pan/zoom → tắt; mở trang bình thường → không có banner; lỗi giữa phiên → bật rồi tắt; lỗi layer → hồi phục khi có tile mới; gỡ layer đang lỗi, rời trang rồi quay lại → không lỗi trang.

**Giới hạn (đã biết, thấy rõ hơn khi đo):** khi chỉ một phần tile nền lỗi lúc mở trang, banner có thể tắt sau ~2,7 s nếu sự kiện cuối của lần tải đầu là một tile tải được (MapLibre không thử lại tile đã lỗi, nên không còn lỗi mới). Lần đo: 2/4 lần banner tắt, 2/4 lần giữ. Tương tự, lỗi của layer chỉ hết khi có tile mới của layer đó được request (quay lại đúng vùng các tile đã lỗi trong cache thì không có request nào).
