# API contract — Raster Viewer MVP

Nguồn: [spec §5](../specs/raster-viewer-spec.md), [SH-01](../tasks/shared/SH-01-setup-repo-docker-contract.md).

Base prefix `/api`. JSON dùng camelCase.

## Endpoint

| Method | Endpoint | Thành công | Lỗi có thể có |
|---|---|---|---|
| GET | `/api/health` | 200 `{"status":"ok"}` | — |
| POST | `/api/rasters` (multipart, field `file`) | 201 `RasterMetadata` | 400, 413, 422 |
| GET | `/api/rasters` | 200 `{"items": RasterMetadata[]}` (mới nhất trước) | — |
| GET | `/api/rasters/{id}` | 200 `RasterMetadata` | 404 |
| GET | `/api/rasters/{id}/thumbnail.png` | 200 `image/png` | 404 |
| GET | `/api/rasters/{id}/tiles/{x}/{y}.png?size=128\|512` | 200 `image/png` | 404, 422 |

## `RasterMetadata`

```json
{
  "id": "3f2b...uuid",
  "filename": "satellite.tif",
  "sizeBytes": 12345678,
  "createdAt": "2026-12-25T08:00:00.000Z",
  "width": 4096,
  "height": 4096,
  "bandCount": 3,
  "dtypes": ["uint16", "uint16", "uint16"],
  "crs": "EPSG:4326",
  "transform": [0.0001, 0, 103.6, 0, -0.0001, 1.47],
  "nodata": null,
  "colorInterp": ["red", "green", "blue"],
  "blockShapes": [[256, 256], [256, 256], [256, 256]],
  "overviews": [2, 4, 8],
  "tileSize": 512,
  "tileColumns": 8,
  "tileRows": 8,
  "outputSizes": [128, 512],
  "render": {
    "version": 2,
    "mode": "rgb",
    "bands": [1, 2, 3],
    "source": "colorInterp",
    "stretch": [{"min": 112, "max": 3051}, {"min": 98, "max": 2877}, {"min": 85, "max": 2650}]
  },
  "thumbnailUrl": "/api/rasters/3f2b.../thumbnail.png?v=2",
  "thumbnailWidth": 512,
  "thumbnailHeight": 512
}
```

- `createdAt`: UTC, ISO 8601, độ chính xác mili giây (để sắp xếp mới nhất trước ổn định khi upload liên tiếp).
- `crs`, `transform`, `nodata` có thể là `null` (TIFF thường).
- `nodata`: số, hoặc chuỗi `"nan"` / `"inf"` / `"-inf"` khi giá trị NoData không hữu hạn (JSON không có NaN/Infinity).
- `render.mode` ∈ `rgb | rgba | gray | fallback-gray | palette`.
- `render.version` = 2 từ CR-12 (BE-19); raster upload trước đó giữ 1 cho đến khi chạy script tính lại (BE-20) và vẫn phục vụ bình thường theo quy tắc cũ (không có `render.source`). `thumbnailUrl` có `?v={render.version}` để thumbnail mới không bị trình duyệt dùng ảnh cũ; endpoint bỏ qua query.
- `render.source` (CR-12): `colorInterp` | `description` | `wavelength` | `bandOrder` khi `mode` là `rgb`/`rgba`, `null` với mode khác. Quy tắc chọn R/G/B của ảnh nhiều band, theo thứ tự (spec [CR-12 §4.1](../specs/default-render-mode-spec.md)):
  1. `colorInterp` của band là `red`/`green`/`blue`;
  2. tên band (chữ thường, gộp khoảng trắng) đúng bằng `red`/`green`/`blue`;
  3. `CENTRAL_WAVELENGTH_UM` (domain `IMAGERY`) trong blue 0,45–0,52, green 0,52–0,60, red 0,62–0,69 µm;
  4. `bandOrder`: ≥ 3 band không phải alpha, lấy 3 band đầu tiên làm R, G, B (giao diện ghi nhãn "màu ghép theo thứ tự band").

  Một mức chỉ được dùng khi chỉ ra **đúng một band cho mỗi màu** và 3 band khác nhau (một band nằm đúng biên 0,52 thuộc cả blue và green nên mức wavelength bị bỏ qua); không trộn kết quả của hai mức. Band `alpha` không bao giờ là màu và làm `mode` thành `rgba`. Còn lại (1 band: `palette`/`gray` như cũ; 2 band hoặc ít hơn 3 band không phải alpha: `fallback-gray` band 1). Không đoán theo mã band (`B4`…). `indexBandSuggestion` không đổi.
- `render.stretch` là `null` khi không stretch (uint8 hoặc palette).

## Định dạng lỗi

Áp dụng cho mọi lỗi, kể cả lỗi validation của FastAPI:

```json
{ "detail": "Tile (9, 0) is outside the raster grid (8 x 8).", "code": "TILE_OUT_OF_RANGE" }
```

| Code | HTTP | Khi nào |
|---|---|---|
| `INVALID_FILE_TYPE` | 400 | Đuôi file không phải `.tif`/`.tiff` |
| `INVALID_RASTER` | 400 | GDAL không mở được, hoặc driver khác `GTiff` |
| `FILE_TOO_LARGE` | 413 | Vượt `MAX_UPLOAD_BYTES` (mặc định 5 GB từ CR-04; trước đó 750 MB) |
| `RASTER_TOO_LARGE` | 413 | Width hoặc height vượt `MAX_RASTER_DIMENSION`. Chỉ xảy ra khi biến này > 0; mặc định `0` = không giới hạn (CR-04) |
| `UNSUPPORTED_RASTER` | 422 | Mở được nhưng không render được (ví dụ dtype complex) |
| `INVALID_REQUEST` | 422 | Thiếu field `file`, tham số sai kiểu |
| `UNSUPPORTED_SIZE` | 422 | `size` không thuộc `outputSizes` |
| `RASTER_NOT_FOUND` | 404 | ID không tồn tại hoặc sai định dạng UUID |
| `TILE_OUT_OF_RANGE` | 404 | `x`/`y` âm hoặc ngoài lưới tile |
| `NOT_FOUND` | 404 | Đường dẫn `/api/*` không tồn tại (không trả `index.html`) |
| `METHOD_NOT_ALLOWED` | 405 | Đường dẫn có tồn tại nhưng không hỗ trợ method của request |
| `INTERNAL_ERROR` | 500 | Lỗi không lường trước; không trả stack trace |

## Header ảnh

`Content-Type: image/png`, `Cache-Control: public, max-age=86400`, có `ETag`.

---

# API contract — Map Viewer (CR-04)

Nguồn: [spec Map Viewer §9, §16](../specs/map-viewer-upgrade-spec.md), [SH-02](../tasks/shared/SH-02-map-viewer-deps-contract-samples.md). Phần legacy ở trên giữ nguyên. Bảng mã lý do và các giá trị ví dụ dưới đây chốt chính thức ở BE-06; nếu BE-06 đổi thì cập nhật file này trong cùng commit.

## Endpoint mới

| Method | Endpoint | Thành công | Lỗi có thể có |
|---|---|---|---|
| GET | `/api/rasters/{id}/map-tiles/{z}/{x}/{y}.png?v=...` | 200 `image/png` 256 × 256 | 404, 422 |
| POST | `/api/vectors` (multipart, field `file`) | 201 `VectorMetadata` | 400, 413, 422 |
| GET | `/api/vectors` | 200 `{"items": VectorMetadata[]}` (mới nhất trước) | — |
| GET | `/api/vectors/{id}` | 200 `VectorMetadata` | 404 |
| GET | `/api/vectors/{id}/data.geojson` | 200 `application/geo+json` (FeatureCollection đã chuẩn hóa) | 404 |

Tile bản đồ là lưới XYZ `WebMercatorQuad`, `z` từ 0 đến `MAP_MAX_ZOOM` (mặc định 22). Tile hợp lệ nhưng không giao với raster trả PNG trong suốt 256 × 256, HTTP 200.

## Field mới của `RasterMetadata`

Field legacy giữ nguyên. Các field dưới đây được thêm vào cùng object:

```json
{
  "sourceBounds": [500000.0, 1484640.0, 520480.0, 1500000.0],
  "geographicBounds": [104.99, 13.42, 105.18, 13.56],
  "scales": [1.0],
  "offsets": [0.0],
  "maskFlags": [["nodata"]],
  "overviewsExternal": false,
  "mapDisplayable": true,
  "mapReason": null,
  "map": {
    "bounds": [104.99, 13.42, 105.18, 13.56],
    "tileMatrixSet": "WebMercatorQuad",
    "scheme": "xyz",
    "tileSize": 256,
    "minZoom": 0,
    "maxZoom": 14,
    "renderVersion": "r1-m1",
    "tileUrlTemplate": "/api/rasters/{id}/map-tiles/{z}/{x}/{y}.png?v=r1-m1"
  }
}
```

- `sourceBounds`: bounds trong CRS gốc (`null` khi raster không có CRS hoặc transform). `geographicBounds`: bounds WGS84 (lon/lat), chưa cắt, làm tròn 7 chữ số; `null` khi không tính được (không có CRS/transform, hoặc lỗi reproject).
- `map.bounds`: `geographicBounds` đã cắt về vĩ độ ±85.051129 và kinh độ ±180.
- `map.maxZoom`: zoom gốc của raster trên lưới WebMercatorQuad 256 px (`Reader.maxzoom` của rio-tiler), giới hạn về `[0, MAP_MAX_ZOOM]` (mặc định 22). `minZoom` luôn là 0.
- `maskFlags`: tên flag của từng band theo GDAL, ví dụ `all_valid`, `nodata`, `per_dataset`, `alpha`.
- `map.renderVersion` có dạng `r{render.version}-m{MAP_RENDER_VERSION}` và là giá trị của query `v`.
- `mapDisplayable = false` → `map = null` và `mapReason = {"code": "...", "detail": "..."}`.
- `mapReason.code` (đã chốt ở BE-06). Kiểm tra theo thứ tự này, gặp lỗi đầu tiên thì dừng: `GCPS_NOT_SUPPORTED` (không CRS nhưng có GCP), `NO_CRS`, `NO_GEOTRANSFORM`, `REPROJECTION_FAILED`, `CROSSES_ANTIMERIDIAN`, `OUTSIDE_WEB_MERCATOR`.
- `overviewsExternal = true` khi overview nằm trong file `original.tif.ovr` do backend tạo khi upload (file gốc không đổi). Khi đó `overviews` liệt kê các mức trong file `.ovr`.
- Raster được upload trước CR-04 được tính bù các field trên khi đọc metadata.

## `VectorMetadata`

```json
{
  "id": "uuid",
  "filename": "boundaries.geojson",
  "sizeBytes": 12345,
  "createdAt": "2026-12-28T08:00:00.000Z",
  "geometryTypes": ["MultiPolygon", "Polygon"],
  "featureCount": 12,
  "bounds": [105.6, 20.9, 105.9, 21.2],
  "featureIds": "fid-v1",
  "dataUrl": "/api/vectors/{id}/data.geojson"
}
```

`featureIds` thêm ở CR-09, xem [phần CR-09](#api-contract--chọn-vùng-và-tính-ndvi-cr-09).

- `geometryTypes`: các kiểu geometry có trong file, đã sắp xếp.
- `featureCount`: số feature trong file, kể cả feature có `geometry: null`.
- `bounds`: min/max đơn giản của mọi tọa độ, không tính feature `geometry: null`.

## Giới hạn GeoJSON

Cấu hình qua env: `MAX_VECTOR_BYTES` (50 MB), `MAX_VECTOR_FEATURES` (100 000), `MAX_VECTOR_POSITIONS` (1 000 000). Quy tắc kiểm tra ở spec §8 và §16 #12–#14.

## Mã lỗi mới

Cùng định dạng lỗi `{ "detail", "code" }` như phần legacy.

| Code | HTTP | Khi nào |
|---|---|---|
| `RASTER_NOT_MAP_DISPLAYABLE` | 422 | Gọi map tile cho raster có `mapDisplayable = false` |
| `TILE_OUT_OF_RANGE` | 404 | (dùng lại) `z` < 0, `z` > `MAP_MAX_ZOOM`, hoặc `x`/`y` ngoài `[0, 2^z)` |
| `VECTOR_NOT_FOUND` | 404 | ID vector không tồn tại hoặc sai định dạng UUID |
| `INVALID_FILE_TYPE` | 400 | (dùng lại) vector không có đuôi `.geojson` hoặc `.json` |
| `INVALID_GEOJSON` | 400 | Không phải JSON UTF-8 hợp lệ, hoặc sai cấu trúc GeoJSON |
| `UNSUPPORTED_GEOJSON` | 422 | `GeometryCollection`, CRS không hỗ trợ, tọa độ ngoài phạm vi lon/lat |
| `EMPTY_GEOJSON` | 422 | Không có geometry nào để hiển thị |
| `FILE_TOO_LARGE` | 413 | (dùng lại) vượt `MAX_UPLOAD_BYTES` (raster, mặc định 5 GB) hoặc `MAX_VECTOR_BYTES` (vector) |
| `GEOJSON_TOO_COMPLEX` | 413 | Vượt `MAX_VECTOR_FEATURES` hoặc `MAX_VECTOR_POSITIONS` |
| `RASTER_TOO_LARGE` | 413 | (dùng lại) chỉ khi `MAX_RASTER_DIMENSION` > 0; mặc định `0` = không giới hạn |

## Header ảnh map tile

`Content-Type: image/png`, có `ETag`.

- `v` trùng `map.renderVersion` hiện tại → `Cache-Control: public, max-age=31536000, immutable`.
- Thiếu `v` hoặc lệch → `Cache-Control: no-cache` (trình duyệt hỏi lại bằng ETag). Server vẫn trả tile của version hiện tại.

Header ảnh legacy (`public, max-age=86400`) giữ nguyên.

---

# API contract — chỉnh hiển thị raster khi xem (CR-07)

Nguồn: [spec CR-07 §6](../specs/raster-style-control-spec.md). Phần BE-09 (thống kê và danh sách ramp) ở dưới; tham số style trên map tile thêm ở BE-10.

## Endpoint mới (BE-09)

| Method | Endpoint | Thành công | Lỗi có thể có |
|---|---|---|---|
| GET | `/api/rasters/{id}/stats?bands=1,2,3` | 200 `RasterStats` | 404, 422 |
| GET | `/api/render/ramps` | 200 `{"items": Ramp[]}` | — |

### `GET /api/rasters/{id}/stats`

- `bands`: 1 đến 3 số nguyên trong `1..bandCount`, cách nhau dấu phẩy, không khoảng trắng, không số 0 đứng đầu. Được lặp: server gộp giá trị mỗi band một lần, nên `bands` trong response là danh sách đã sắp xếp và bỏ trùng (`3,1,1` → `[1, 3]`). Thiếu, rỗng, sai định dạng, số band ngoài khoảng hoặc quá 3 số → 422 `INVALID_RENDER_PARAMS`. Raster không tồn tại → 404 `RASTER_NOT_FOUND` (kiểm tra trước).
- Tính trên ảnh đọc thu nhỏ (cạnh dài `THUMBNAIL_MAX_SIZE`, resampling `average`, dùng overview nếu có), chỉ lấy pixel hợp lệ (NoData, mask, alpha, NaN, giá trị không hữu hạn), gộp mọi band trong `bands`. Kết quả là **ước lượng**: trung bình hoá làm min/max thật có thể nằm ngoài khoảng này.
- Cache JSON ở `storage/{id}/cache/stats/s{STATS_VERSION}/{bands}.json` (ví dụ `1-2-3.json`); tính lại khi tăng `STATS_VERSION`. Raster cũ không cần migration.
- Header: `Content-Type: application/json`, `Cache-Control: no-cache`, có `ETag` (trả 304 khi `If-None-Match` khớp).

```json
{
  "bands": [1, 2, 3],
  "dtype": "uint16",
  "hasColormap": false,
  "estimated": true,
  "validCount": 251904,
  "min": 12.0, "max": 4071.0,
  "mean": 1180.4, "std": 402.7,
  "presets": {
    "minmax": {"min": 12.0, "max": 4071.0},
    "p2_98": {"min": 301.0, "max": 2950.0},
    "mean_std2": {"min": 374.9, "max": 1985.8}
  },
  "histogram": {"min": 12.0, "max": 4071.0, "counts": [0, 3, 18, "... 128 số nguyên"]}
}
```

| Field | Ý nghĩa |
|---|---|
| `dtype` | Kiểu dữ liệu của band đầu trong `bands` |
| `hasColormap` | Band 1 có bảng màu trong file (chỉ `uint8`/`uint16`); frontend dùng để báo khi chọn Palette |
| `validCount` | Số pixel hợp lệ trong ảnh thu nhỏ, tính một lần cho mỗi band trong `bands` |
| `presets.minmax` | min và max của dữ liệu gộp |
| `presets.p2_98` | Percentile 2 và 98 của dữ liệu gộp |
| `presets.mean_std2` | `mean ± 2·std`, cắt trong [min, max] |
| `histogram` | 128 bin đều trên [`min`, `max`]; tổng `counts` = `validCount` |

Ca biên: không có pixel hợp lệ → `validCount: 0`, `min: 0`, `max: 1`, `mean: 0`, `std: 0`, mọi preset `{"min": 0, "max": 1}`, `counts` toàn 0. Dữ liệu hằng số (`min == max`) → `max = min + 1`, cả ở `min`/`max` lẫn từng preset (giống `compute_stretch`).

### `GET /api/render/ramps`

```json
{"items": [{"id": "viridis", "name": "Viridis", "stops": [[0, "#440154"], [0.111, "#482878"], "…", [1, "#fde725"]]}]}
```

- Thứ tự cố định: `viridis` (mặc định của mode Color ramp), `inferno`, `terrain`, `spectral`, `rdylgn`. `stops` là các điểm màu `[vị trí 0..1, "#rrggbb"]`, vị trí tăng dần; frontend nội suy tuyến tính để vẽ dải xem trước, backend nội suy thành bảng 256 màu khi render (BE-10).
- `spectral` và `rdylgn`: min = đỏ, max = xanh (dương/lá).
- `Cache-Control: public, max-age=3600`.

## Mã lỗi mới (CR-07)

| Code | HTTP | Khi nào |
|---|---|---|
| `INVALID_RENDER_PARAMS` | 422 | Tham số `bands` của `/stats` sai (BE-09); tham số style của map tile sai (BE-10) |

## Tham số style trên map tile (BE-10)

`GET /api/rasters/{id}/map-tiles/{z}/{x}/{y}.png?v=…&mode=…&bands=…&min=…&max=…&ramp=…`

Không có tham số style nào → hành vi, header và cache đĩa **giống hệt trước CR-07**. Tham số lạ không thuộc bảng dưới (ví dụ `size`) bị bỏ qua như trước.

| Tham số | Điều kiện | Giá trị hợp lệ |
|---|---|---|
| `mode` | Bắt buộc khi có bất kỳ tham số style nào | `rgb`, `gray`, `gray-inverted`, `palette`, `ramp` |
| `bands` | Bắt buộc với mọi mode trừ `palette` (không được gửi với `palette`, luôn band 1) | `rgb`: đúng 3 số (đỏ, xanh lá, xanh dương, được trùng); mode khác: đúng 1 số. Mỗi số nguyên dương trong `1..bandCount`, không số 0 đứng đầu |
| `min`, `max` | Đi cùng nhau; không được gửi với `palette` | Số thập phân hữu hạn (`12`, `-0.5`, `1e3`), \|x\| ≤ 1e38. **Một số** (áp cho mọi band) **hoặc đúng bằng số band trong `bands`** (RGB: 3 số, mode khác: 1 số) cách nhau dấu phẩy, ví dụ `bands=3,2,1&min=301,280,250&max=2950,2700,2400`. `min` và `max` phải cùng số phần tử; **từng cặp** `min < max` (CR-11, BE-18) |
| `ramp` | Bắt buộc với `mode=ramp`, không được gửi với mode khác | Một `id` của `/api/render/ramps` |

- Sai bất kỳ điều kiện nào → 422 `INVALID_RENDER_PARAMS`, `detail` nêu tham số sai (không lộ đường dẫn hay stack trace). `mode=palette` trên raster không có bảng màu (band 1 `uint8`/`uint16` có colormap) cũng là 422.
- Thứ tự kiểm tra: raster tồn tại (404 `RASTER_NOT_FOUND`) → hiển thị được trên map (422 `RASTER_NOT_MAP_DISPLAYABLE`) → `z/x/y` (404 `TILE_OUT_OF_RANGE`) → tham số style (422).
- Cách vẽ (cùng `render.to_png` như tile mặc định; vùng NoData, mask, alpha, NaN luôn trong suốt):
  - `rgb`: 3 band, mỗi band một khoảng (`min`, `max`) theo thứ tự `bands`; một số cho cả ba band thì dùng chung khoảng → RGBA.
  - `gray`: 1 band, đen = `min`, trắng = `max`; `gray-inverted`: ngược lại.
  - `ramp`: 1 band, `min` → màu đầu dải, `max` → màu cuối dải (bảng 256 màu nội suy từ stop).
  - `palette`: màu theo bảng màu trong file, không stretch; lấy mẫu `nearest`.
- Không có `min`/`max`: dùng `metadata.render.stretch` nếu `mode` và `bands` đúng như lúc upload (`rgb`/`rgba` → `rgb` với `render.bands`; `gray`/`fallback-gray` → `gray` với `render.bands`; ngoài ra không có ngoại lệ, kể cả `gray-inverted` và `ramp` cùng band), ngược lại dùng **P2–98 của từng band** (`presets.p2_98` của `/stats?bands=N` cho mỗi band, tính và cache khi cần; CR-11 đổi từ P2–98 gộp). Hệ quả: URL không có `min`/`max` của tổ hợp khác lúc upload đổi nội dung mà URL không đổi, nên trình duyệt đã tải URL đó trước CR-11 có thể còn ảnh cũ (tile có style là `immutable`); chỉ gặp trong lúc chờ thống kê, tải lại cứng để xoá.
- Resampling: `palette` dùng `nearest`; mode khác dùng như tile mặc định (kể cả quy tắc `MAX_AVERAGED_LEVELS`).
- Cache: tile có tham số style **không ghi cache đĩa** (không tạo file trong `cache/map-tiles/`). Header theo `v` như tile mặc định: `v` đúng `map.renderVersion` → `public, max-age=31536000, immutable` (URL đã chứa đủ tham số nên nội dung không đổi), thiếu hoặc lệch → `no-cache`. `ETag` tính theo nội dung ảnh (trả 304 khi `If-None-Match` khớp). Tile không giao với raster trả PNG trong suốt dùng chung, `ETag` `"empty-256"`.

---

# API contract — chọn vùng và tính NDVI (CR-09)

Nguồn: [spec CR-09 §5, §6](../specs/region-index-analysis-spec.md). Phần BE-11 (`fid`, danh sách feature) ở dưới; thông tin band (BE-12) và tính chỉ số trong vùng (BE-13).

## Định danh feature `fid` (BE-11)

- Mỗi feature trong `data.geojson` có `id` là **số nguyên `fid`** (0, 1, 2… theo thứ tự trong file lúc upload), cố định về sau; không bao giờ gán lại.
- `id` gốc của feature trong file upload (chuỗi hoặc số, có thể trùng hoặc thiếu) nằm ở foreign member `sourceId` của feature (giữ nguyên giá trị và kiểu; feature không có `id` thì không có `sourceId`). `properties` và `geometry` không đổi. `original.*` không đổi.
- `FeatureCollection` trong `data.geojson` có thêm `"featureIds": "fid-v1"` (đánh dấu đã đánh số, để một file không bị đánh số hai lần).
- `VectorMetadata.featureIds = "fid-v1"` khi dataset đã được đánh số. Mọi dataset trả về từ API đều có field này.
- Dataset upload trước CR-09 được đánh số **một lần** khi có request đầu tiên đọc nó (`GET /api/vectors`, `GET /api/vectors/{id}`, `GET /api/vectors/{id}/data.geojson`, `GET /api/vectors/{id}/features`): ghi lại `data.geojson` nguyên tử rồi lưu metadata. Nhiều request đồng thời chỉ đánh số một lần. Lỗi đọc/ghi tạm thời không lưu trạng thái, lần sau thử lại (request đó vẫn trả metadata như cũ, không có `featureIds`).
- `data.geojson` của dataset cũ đổi nội dung nên `ETag` đổi một lần. Header vẫn là `public, max-age=86400`: trình duyệt đã tải bản cũ trước CR-09 có thể giữ bản thiếu `id` tới 24 giờ (tải lại cứng để lấy bản mới).
- MapLibre trả `feature.id` = `fid` cho `queryRenderedFeatures` (không bật `generateId`/`promoteId`).

## Endpoint mới (BE-11)

| Method | Endpoint | Thành công | Lỗi có thể có |
|---|---|---|---|
| GET | `/api/vectors/{id}/features?geometry=polygon` | 200 `{"items": VectorFeatureItem[]}` | 404, 422 |

`VectorFeatureItem`:

```json
{ "fid": 3, "label": "Thửa 3", "geometryType": "Polygon", "bbox": [105.0, 20.0, 105.5, 20.5] }
```

- Chỉ feature `Polygon` và `MultiPolygon` (`geometryType` là một trong hai), theo thứ tự `fid` tăng dần. Feature `geometry: null`, điểm, đường không có trong danh sách. Không có polygon nào thì `items` là `[]`.
- `label`: giá trị của thuộc tính đầu tiên theo thứ tự `name`, `Name`, `NAME`, `ten`, `title` mà giá trị là chuỗi không rỗng (chuỗi chỉ có khoảng trắng bị bỏ qua); giữ nguyên chuỗi. Không có thì `null`.
- `bbox` (BE-14): `[west, south, east, north]` của feature, WGS84 lon/lat, gồm mọi phần của MultiPolygon, bỏ độ cao của vị trí 3D. Frontend dùng để lọc raster phủ vùng (FE-30); không dùng thay hình học khi tính.
- `geometry` mặc định `polygon`; giá trị khác (kể cả rỗng) → 422 `INVALID_REQUEST`. Vector không tồn tại hoặc ID sai định dạng → 404 `VECTOR_NOT_FOUND`.
- Nếu dataset cũ không đọc/ghi được lúc đánh số → 500 `INTERNAL_ERROR` (thử lại được).

## Field mới của `RasterMetadata` (BE-12)

```json
{
  "bandInfo": [
    { "band": 1, "description": "blue", "colorInterp": "gray", "wavelengthUm": null, "scale": 1.0, "offset": 0.0 },
    { "band": 3, "description": "red", "colorInterp": "undefined", "wavelengthUm": 0.665, "scale": 0.0001, "offset": -0.1 }
  ],
  "indexBandSuggestion": { "red": 3, "nir": 4, "source": { "red": "description", "nir": "description" } }
}
```

- `bandInfo`: một mục mỗi band (`band` bắt đầu từ 1). `description`: tên band trong file, `null` nếu không có hoặc chỉ có khoảng trắng. `colorInterp`: như `RasterMetadata.colorInterp` (chữ thường; có thể là `nir` với GDAL ≥ 3.10, rasterio 1.5 có kiểu này). `wavelengthUm`: `CENTRAL_WAVELENGTH_UM` của band (metadata domain `IMAGERY`, GDAL ≥ 3.10), `null` nếu không có. `scale`, `offset`: giá trị GDAL của band (mặc định 1 và 0); trùng với `scales`, `offsets` (CR-04).
- `indexBandSuggestion`: `red`, `nir` là số band (từ 1) hoặc `null`; `source.red`, `source.nir` là `colorInterp` | `description` | `wavelength` | `null`. Chỉ lặp lại điều file ghi, không đoán.
  - Mỗi vai trò độc lập, kiểm theo thứ tự `colorInterp` → `description` → `wavelength`; nguồn đầu tiên có band khớp quyết định. Nếu nguồn đó khớp **nhiều hơn một** band thì vai trò là `null` và không thử nguồn sau (một file ghi "Red" hai lần không rõ hơn nhờ bước sóng).
  - `colorInterp`: `red` → Red, `nir` → NIR.
  - `description`: khớp cả chuỗi sau khi bỏ khoảng trắng thừa, không phân biệt hoa thường: Red = `red`; NIR = `nir`, `near infrared`, `near-infrared`. `Red Edge`, `Red (665 nm)`, `Near_Infrared` không khớp.
  - `wavelength` (µm, gồm hai đầu): Red 0,62–0,69; NIR 0,76–0,90.
  - Không bao giờ dùng mã band (`B4`, `B04`, `B8`…) hay số thứ tự band.
- Ảnh RGB thường có `red` (từ `colorInterp`) và `nir = null`: không đủ để tính NDVI.
- Raster upload trước CR-09 được bổ sung hai field này một lần khi đọc metadata (`GET /api/rasters`, `GET /api/rasters/{id}`; chỉ đọc header). File không đọc được vĩnh viễn (mất file, không phải TIFF) được lưu với `bandInfo: []` và gợi ý toàn `null`; lỗi đọc tạm thời chỉ trả cho request đó, không lưu.

## `POST /api/rasters/{id}/analysis/index` (BE-13)

Tính thống kê của một chỉ số (hiện chỉ `ndvi`) trong một vùng, từ **giá trị gốc** của file (không phải ảnh tile đã stretch). Không cache, không ghi vào storage.

Request (JSON, tối đa 10 MB; vượt → 413 `FILE_TOO_LARGE`; không phải JSON hoặc không phải object → 422 `INVALID_ANALYSIS_PARAMS`):

```json
{
  "index": "ndvi",
  "bands": { "red": 3, "nir": 4 },
  "scaling": { "nir": { "scale": 0.0001, "offset": -0.1 } },
  "region": { "type": "geometry", "geometry": { "type": "Polygon", "coordinates": [[[13.40, 48.25], [13.42, 48.25], [13.42, 48.26], [13.40, 48.25]]] } }
}
```

- `index`: `"ndvi"` (`(NIR − Red) / (NIR + Red)`, khoảng lý thuyết [−1, 1]).
- `bands`: đúng hai khoá `red`, `nir`; số nguyên (không phải `true`, chuỗi hay số thực) trong `1..bandCount`, khác nhau.
- `scaling` (tuỳ chọn): khoá là `red` và/hoặc `nir`; mỗi mục cần cả `scale` (hữu hạn, khác 0) và `offset` (hữu hạn). **Ghi đè thay hoàn toàn** giá trị scale/offset của file cho band đó (không cộng dồn). Không có ghi đè thì dùng giá trị của file (`bandInfo[].scale/offset`); file khai scale 0 hoặc không hữu hạn thì phải gửi `scaling` cho band đó (422 `INVALID_ANALYSIS_PARAMS`). Giá trị vật lý = giá trị thô × scale + offset, áp đúng một lần; NoData so trên giá trị thô.
- `region` là một trong hai:
  - `{ "type": "geometry", "geometry": Polygon | MultiPolygon }`: WGS84, thứ tự lon/lat, ring đóng ≥ 4 vị trí (2 hoặc 3 số hữu hạn), tối đa `MAX_ANALYSIS_VERTICES` đỉnh cho cả vùng, không có cạnh vắt qua kinh tuyến 180 (độ chênh lon giữa hai đỉnh liên tiếp > 180). Ring đầu là ngoài, các ring sau là lỗ.
  - `{ "type": "vectorFeature", "vectorId": "…", "fid": 5 }`: geometry lấy từ `data.geojson` đã lưu theo `fid` (dataset cũ được đánh số khi cần, xem BE-11); `fid` là số nguyên ≥ 0.
- Không kiểm tra polygon tự cắt. Vùng vẽ bằng terra-draw được chặn tự cắt ở frontend; feature tự cắt trong dataset cho kết quả theo quy tắc rasterize của GDAL và diện tích geodesic có thể sai.

Cách tính:

- Vùng được thêm đỉnh trên các cạnh (mỗi đoạn ≤ 1/100 cạnh dài của bbox vùng, tối đa thêm 10 000 đỉnh) rồi chuyển sang CRS của raster; chỉ đọc cửa sổ bao vùng của hai band.
- Pixel thuộc vùng khi **tâm pixel** nằm trong polygon (lỗ bị loại). Pixel hợp lệ: thuộc vùng, không NoData/mask ở cả hai band (theo mask của GDAL: NoData, alpha, mask), giá trị hữu hạn, `NIR + Red ≠ 0`.
- Cửa sổ lớn hơn `MAX_ANALYSIS_PIXELS` được đọc thu nhỏ (`nearest`, GDAL dùng overview nếu có): `resolution.estimated = true`, `decimation` = hệ số thu nhỏ mỗi chiều (số nguyên ≥ 2); các con số là ước lượng.
- Raster phải có CRS và geotransform hướng bắc lên (không xoay, không lật); khác → 422 `RASTER_NOT_GEOREFERENCED`.

Response 200:

```json
{
  "index": "ndvi", "rasterId": "…",
  "bands": { "red": 3, "nir": 4 },
  "scaling": { "red": { "scale": 1.0, "offset": 0.0, "source": "file" }, "nir": { "scale": 0.0001, "offset": -0.1, "source": "override" } },
  "region": { "type": "vectorFeature", "vectorId": "…", "fid": 5, "geometry": { "type": "Polygon", "coordinates": [[[13.40, 48.25], [13.42, 48.25], [13.42, 48.26], [13.40, 48.25]]] }, "regionAreaM2": 152340.2, "validAreaM2": 149900.0, "coverage": 1.0 },
  "pixels": { "inRegion": 1523, "valid": 1499, "nodata": 24, "zeroDenominator": 0 },
  "resolution": { "pixelSizeX": 10.0, "pixelSizeY": 10.0, "unit": "metre", "decimation": 1, "estimated": false },
  "zones": { "min": -1, "max": 1, "step": 0.1, "decimation": 1, "estimated": false,
             "geojson": { "type": "FeatureCollection", "features": [ { "type": "Feature", "id": 15, "geometry": { "type": "MultiPolygon", "coordinates": ["…"] }, "properties": { "zone": 15, "min": 0.5, "max": 0.6, "mid": 0.55, "pixels": 1204 } } ] } },
  "stats": { "min": -0.12, "max": 0.86, "mean": 0.54, "median": 0.58, "std": 0.17, "p10": 0.29, "p90": 0.74 },
  "outOfRange": 0,
  "histogram": { "min": -1, "max": 1, "counts": [0, 0, "… 100 số nguyên"] },
  "classes": [ { "id": "water", "min": null, "max": 0.0, "count": 12, "percent": 0.8 }, "…" ]
}
```

- `region`: luôn có `type` và `geometry`; với `vectorFeature` có thêm `vectorId`, `fid`. `geometry` (CR-10, BE-15) là GeoJSON `Polygon` | `MultiPolygon` cùng kiểu với vùng nhận được (nguồn `geometry`: geometry đã gửi; nguồn `vectorFeature`: geometry gốc của feature trong `data.geojson`), WGS84, toạ độ 2 chiều (toạ độ thứ ba bị bỏ), giữ thứ tự đỉnh và lỗ, **trước** khi thêm đỉnh. Payload tăng theo số đỉnh (tối đa `MAX_ANALYSIS_VERTICES`). `regionAreaM2`: diện tích geodesic WGS84 của vùng (trừ lỗ; cạnh là đường geodesic giữa các đỉnh). `validAreaM2`: tổng diện tích các pixel hợp lệ (CRS chiếu: diện tích pixel từ transform và đơn vị CRS; CRS địa lý: diện tích geodesic từng hàng pixel). `coverage` = diện tích các pixel thuộc vùng nằm trong raster (kể cả NoData) ÷ `regionAreaM2`, tối đa 1 (gần đúng).
- `pixels`: `inRegion = valid + nodata + zeroDenominator`. `nodata` gồm pixel bị mask ở một trong hai band và pixel có giá trị không hữu hạn (NaN, hoặc tràn số khi scale ghi đè quá lớn).
- `resolution`: `pixelSizeX`, `pixelSizeY` là kích thước pixel của **file** (đơn vị CRS; `unit` là `degree` hoặc tên đơn vị tuyến tính như `metre`), không đổi khi đọc thu nhỏ.
- `zones` (CR-10, BE-16): vùng chia thành polygon theo dải giá trị để vẽ layer kết quả. `min`, `max`, `step`: khoảng và bề rộng dải của chỉ số (NDVI: −1, 1, 0,1 → 20 dải `zone` 0…19). `geojson` là FeatureCollection, mỗi dải **có pixel** một feature `MultiPolygon` (`id` = `zone`, WGS84, 2 chiều, 7 chữ số thập phân), sắp theo `zone` tăng dần; pixel liền nhau (4 hướng) cùng dải gộp thành một polygon, có lỗ. `properties`: `zone`, `min` (gồm), `max` (không gồm, riêng dải cuối gồm), `mid`, `pixels` (số pixel của dải trên lưới đã dùng). Dải của giá trị `v`: `clamp(floor((v − min)/step + 1e-5), 0, 19)` trên giá trị `float32` (dung sai cho giá trị nằm đúng biên); giá trị ngoài khoảng vào dải đầu/cuối. Pixel ngoài vùng, NoData, mẫu số 0 hoặc không hữu hạn không có polygon. Hình theo biên pixel (dạng bậc thang); viền vùng chính xác là `region.geometry`. `decimation`: hệ số thu nhỏ của lưới dải so với pixel của file (≥ 1; gồm cả `resolution.decimation`), `estimated = decimation > 1`. Lưới dải bị thưa theo hệ số nguyên khi có hơn `MAX_ZONE_PIXELS` pixel, rồi thô gấp đôi cho tới khi polygon có không quá `MAX_ZONE_VERTICES` đỉnh; các số liệu khác của response không phụ thuộc lưới dải. Không có `zones` trong body lỗi.
- `stats`: trên pixel hợp lệ; `std` là độ lệch chuẩn tổng thể (ddof = 0); phân vị nội suy tuyến tính. Giá trị trung gian lưu `float32`, sai số ≤ 1e-7.
- `outOfRange`: số pixel hợp lệ có giá trị ngoài [−1, 1] (thường do scale/offset sai). `histogram`: 100 bin đều trên [−1, 1], giá trị ngoài khoảng dồn vào bin đầu hoặc cuối.
- `classes`: tỷ lệ theo ngưỡng tham khảo trên pixel hợp lệ, mỗi pixel thuộc đúng một lớp, `percent` là 0–100, `min` gồm, `max` không gồm, `null` là không giới hạn: `water` (< 0), `bare` (0 đến < 0,2), `sparse` (0,2 đến < 0,5), `dense` (≥ 0,5).

Lỗi (định dạng lỗi hiện có). Thứ tự kiểm tra: raster (404) → tham số (422) → vùng (422, 404 vector/feature) → raster có georeference → vùng giao raster → pixel hợp lệ:

| Code | HTTP | Khi nào |
|---|---|---|
| `RASTER_NOT_FOUND`, `VECTOR_NOT_FOUND` | 404 | Không có raster hoặc vector (ID sai định dạng cũng là 404) |
| `FEATURE_NOT_FOUND` | 404 | Không có `fid` trong vector |
| `INVALID_ANALYSIS_PARAMS` | 422 | `index` lạ, `bands`/`scaling`/`region` sai dạng hoặc sai giá trị, body không phải JSON object |
| `INVALID_REGION` | 422 | Geometry không phải Polygon/MultiPolygon, ring hở hoặc thiếu đỉnh, toạ độ ngoài lon/lat, quá `MAX_ANALYSIS_VERTICES`, vắt qua kinh tuyến 180 |
| `FEATURE_NOT_POLYGON` | 422 | Feature được chọn không có geometry hoặc không phải Polygon/MultiPolygon |
| `RASTER_NOT_GEOREFERENCED` | 422 | Raster không có CRS hoặc transform, hoặc bị xoay/lật |
| `REGION_OUTSIDE_RASTER` | 422 | Vùng không giao raster, hoặc không chuyển được sang CRS của raster |
| `NO_VALID_PIXELS` | 422 | Không có pixel hợp lệ (toàn NoData hoặc mẫu số 0, hoặc vùng không chứa tâm pixel nào) |
| `FILE_TOO_LARGE` | 413 | (dùng lại) body lớn hơn 10 MB |
| `INTERNAL_ERROR` | 500 | File gốc của raster không đọc được (thông báo không lộ đường dẫn) |

Cấu hình qua env: `MAX_ANALYSIS_PIXELS` (mặc định 25 000 000: số pixel tối đa đọc cho một lần tính), `MAX_ANALYSIS_VERTICES` (mặc định 100 000), `MAX_ZONE_PIXELS` (mặc định 1 000 000: số pixel tối đa của lưới lập polygon theo dải), `MAX_ZONE_VERTICES` (mặc định 150 000: số đỉnh tối đa của các polygon theo dải).

## `POST /api/rasters/{id}/analysis/index/pixel` (BE-17, CR-10)

Giá trị chỉ số của **một pixel** dưới một điểm, đọc từ file gốc (không đọc thu nhỏ). Dùng cho popup khi click layer kết quả.

Request (JSON, body tối đa 10 MB như `analysis/index`):

```json
{ "index": "ndvi", "bands": { "red": 3, "nir": 4 },
  "scaling": { "red": { "scale": 1, "offset": 0 }, "nir": { "scale": 0.0001, "offset": -0.1 } },
  "point": { "lon": 105.0042, "lat": 20.7931 } }
```

- `index`, `bands`, `scaling`: kiểm tra và hiểu như ở `analysis/index` (`scaling` tuỳ chọn; một role có trong `scaling` thì thay scale/offset của file, không cộng thêm).
- `point`: đúng hai khoá `lon`, `lat`; số hữu hạn (không phải `true`/`false`, chuỗi, NaN, Infinity), `lon` trong −180…180, `lat` trong −90…90 (gồm hai đầu), WGS84.

Response 200:

```json
{ "index": "ndvi", "status": "ok", "value": 0.5432, "zone": { "zone": 15, "min": 0.5, "max": 0.6, "mid": 0.55 },
  "pixel": { "col": 210, "row": 38 }, "outOfRange": false }
```

- `status`: `ok`; `nodata` (pixel bị mask ở một trong hai band, hoặc giá trị không hữu hạn); `zeroDenominator` (mẫu số 0); `outsideRaster` (điểm không rơi vào pixel nào của raster, hoặc không chuyển được sang CRS của raster; **không phải lỗi**, vẫn 200).
- Khác `ok` thì `value` và `zone` là `null`, `outOfRange` là `false`; `pixel` chỉ có khi điểm nằm trong raster.
- `value`: cùng công thức và cùng kiểu `float32` với tính vùng, nên bằng giá trị của pixel đó trong `analysis/index` (ví dụ −0,2 trả `-0.20000000298023224`; frontend làm tròn khi hiển thị). `zone`: cùng hàm chia dải với `zones` của `analysis/index`, `min`/`max`/`mid` như `properties` của feature dải. `outOfRange` = `true` khi `value` ngoài [−1, 1] (khi đó `zone` là dải đầu hoặc cuối).
- Điểm nằm đúng trên biên giữa hai pixel thuộc pixel bên dưới và bên phải (`floor` của toạ độ pixel). `pixel.col`, `pixel.row` đếm từ 0 ở góc trên trái.
- Không kiểm tra điểm có nằm trong vùng đã tính hay không. Không ghi storage.

Lỗi (dùng mã đã có của `analysis/index`): `RASTER_NOT_FOUND` 404, `INVALID_ANALYSIS_PARAMS` 422 (gồm `index`, `bands`, `scaling`, `point` sai, body không phải JSON object), `RASTER_NOT_GEOREFERENCED` 422 (không có CRS/geotransform, hoặc raster bị xoay/cắt/lưu từ dưới lên), `FILE_TOO_LARGE` 413, `INTERNAL_ERROR` 500 (file gốc không đọc được; thông báo không lộ đường dẫn).

## Mã lỗi mới (CR-09)

| Code | HTTP | Khi nào |
|---|---|---|
| `FEATURE_NOT_FOUND` | 404 | `fid` không có trong vector |
| `INVALID_ANALYSIS_PARAMS`, `INVALID_REGION`, `FEATURE_NOT_POLYGON`, `RASTER_NOT_GEOREFERENCED`, `REGION_OUTSIDE_RASTER`, `NO_VALID_PIXELS` | 422 | Xem bảng lỗi của `POST /api/rasters/{id}/analysis/index` |
