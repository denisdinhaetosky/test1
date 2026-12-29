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
  "dataUrl": "/api/vectors/{id}/data.geojson"
}
```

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
