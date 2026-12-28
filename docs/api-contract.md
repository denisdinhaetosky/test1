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
| `FILE_TOO_LARGE` | 413 | Vượt `MAX_UPLOAD_BYTES` |
| `RASTER_TOO_LARGE` | 413 | Width hoặc height vượt `MAX_RASTER_DIMENSION` |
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
