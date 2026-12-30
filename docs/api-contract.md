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
    "version": 1,
    "mode": "rgb",
    "bands": [1, 2, 3],
    "stretch": [{"min": 112, "max": 3051}, {"min": 98, "max": 2877}, {"min": 85, "max": 2650}]
  },
  "thumbnailUrl": "/api/rasters/3f2b.../thumbnail.png",
  "thumbnailWidth": 512,
  "thumbnailHeight": 512
}
```

- `createdAt`: UTC, ISO 8601, độ chính xác mili giây (để sắp xếp mới nhất trước ổn định khi upload liên tiếp).
- `crs`, `transform`, `nodata` có thể là `null` (TIFF thường).
- `nodata`: số, hoặc chuỗi `"nan"` / `"inf"` / `"-inf"` khi giá trị NoData không hữu hạn (JSON không có NaN/Infinity).
- `render.mode` ∈ `rgb | rgba | gray | fallback-gray | palette`.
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
| `min`, `max` | Đi cùng nhau; không được gửi với `palette` | Số thập phân hữu hạn (`12`, `-0.5`, `1e3`), \|x\| ≤ 1e38, `min < max`. Một mức chung cho mọi band (RGB cũng vậy) |
| `ramp` | Bắt buộc với `mode=ramp`, không được gửi với mode khác | Một `id` của `/api/render/ramps` |

- Sai bất kỳ điều kiện nào → 422 `INVALID_RENDER_PARAMS`, `detail` nêu tham số sai (không lộ đường dẫn hay stack trace). `mode=palette` trên raster không có bảng màu (band 1 `uint8`/`uint16` có colormap) cũng là 422.
- Thứ tự kiểm tra: raster tồn tại (404 `RASTER_NOT_FOUND`) → hiển thị được trên map (422 `RASTER_NOT_MAP_DISPLAYABLE`) → `z/x/y` (404 `TILE_OUT_OF_RANGE`) → tham số style (422).
- Cách vẽ (cùng `render.to_png` như tile mặc định; vùng NoData, mask, alpha, NaN luôn trong suốt):
  - `rgb`: 3 band cùng khoảng (`min`, `max`) → RGBA.
  - `gray`: 1 band, đen = `min`, trắng = `max`; `gray-inverted`: ngược lại.
  - `ramp`: 1 band, `min` → màu đầu dải, `max` → màu cuối dải (bảng 256 màu nội suy từ stop).
  - `palette`: màu theo bảng màu trong file, không stretch; lấy mẫu `nearest`.
- Không có `min`/`max`: dùng `metadata.render.stretch` nếu `mode` và `bands` đúng như lúc upload (`rgb`/`rgba` → `rgb` với `render.bands`; `gray`/`fallback-gray` → `gray` với `render.bands`; ngoài ra không có ngoại lệ, kể cả `gray-inverted` và `ramp` cùng band), ngược lại dùng P2–98 gộp của các band đang dùng (`presets.p2_98` của `/stats`, tính và cache khi cần).
- Resampling: `palette` dùng `nearest`; mode khác dùng như tile mặc định (kể cả quy tắc `MAX_AVERAGED_LEVELS`).
- Cache: tile có tham số style **không ghi cache đĩa** (không tạo file trong `cache/map-tiles/`). Header theo `v` như tile mặc định: `v` đúng `map.renderVersion` → `public, max-age=31536000, immutable` (URL đã chứa đủ tham số nên nội dung không đổi), thiếu hoặc lệch → `no-cache`. `ETag` tính theo nội dung ảnh (trả 304 khi `If-None-Match` khớp). Tile không giao với raster trả PNG trong suốt dùng chung, `ETag` `"empty-256"`.

---

# API contract — chọn vùng và tính NDVI (CR-09)

Nguồn: [spec CR-09 §5, §6](../specs/region-index-analysis-spec.md). Phần BE-11 (`fid`, danh sách feature) ở dưới; thông tin band (BE-12) ở dưới; tính chỉ số (BE-13) thêm sau.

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
{ "fid": 3, "label": "Thửa 3", "geometryType": "Polygon" }
```

- Chỉ feature `Polygon` và `MultiPolygon` (`geometryType` là một trong hai), theo thứ tự `fid` tăng dần. Feature `geometry: null`, điểm, đường không có trong danh sách. Không có polygon nào thì `items` là `[]`.
- `label`: giá trị của thuộc tính đầu tiên theo thứ tự `name`, `Name`, `NAME`, `ten`, `title` mà giá trị là chuỗi không rỗng (chuỗi chỉ có khoảng trắng bị bỏ qua); giữ nguyên chuỗi. Không có thì `null`.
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

## Mã lỗi mới (CR-09)

| Code | HTTP | Khi nào |
|---|---|---|
| `FEATURE_NOT_FOUND` | 404 | `fid` không có trong vector (dùng ở BE-13 khi chọn feature làm vùng) |
