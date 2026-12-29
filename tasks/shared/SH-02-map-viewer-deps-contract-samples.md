# SH-02: Dependency, API contract và dữ liệu mẫu cho Map Viewer (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 45m |
| Phụ thuộc | — (MVP Raster Viewer đã xong, commit `29de76a`) |
| Spec | `map-viewer-upgrade-spec.md` §2, §7.2, §9, §12 bước 1, §13 mục 4, §16 #1, #7, #11, #19 |

## Mô tả

As a developer starting the Map Viewer upgrade, I want the new dependencies pinned, the API contract written down and sample datasets with known locations ready, so that every following task builds against the same contract and test data.

Bối cảnh: CR-04 thêm trang chủ Map Viewer (MapLibre + OpenFreeMap), tile XYZ do rio-tiler sinh, upload GeoJSON và quản lý layer. Raster Viewer cũ chuyển sang `/raster-viewer`. Task này chỉ chuẩn bị nền: dependency, tài liệu contract, file mẫu. Chưa viết logic.

## Phạm vi

**Làm:**
1. Backend: thêm `rio-tiler~=9.6.1` vào `backend/requirements.txt`, rebuild image dev, chạy pytest để chắc không có gì hỏng.
2. Frontend: `npm install maplibre-gl@^6` (6.23.1 tại 2026-12-28), commit `package.json` + `package-lock.json`. Lockfile chính thức là `package-lock.json` (npm), không dùng pnpm.
3. Cập nhật `docs/api-contract.md` cho các endpoint, field và mã lỗi mới (chi tiết bên dưới).
4. Mở rộng `backend/scripts/make_samples.py`: thêm raster EPSG:3857 và các file GeoJSON mẫu (hợp lệ và lỗi).

**Không làm:**
- Logic backend hay frontend (thuộc BE-05..FE-11).
- Pytest fixture cho raster có CRS (BE-06 thêm khi cần).
- TiTiler, TileJSON endpoint (spec §2, §7.3).

## Yêu cầu kỹ thuật

**Dependency:**
- Dry-run ngày 2026-12-28 trong container `python:3.13-slim`: `rio-tiler 9.6.1` cài được cùng `rasterio~=1.5.2`, `numpy~=2.5.5`, không xung đột. rio-tiler kéo thêm `pyproj`, `morecantile`, `numexpr`, `color-operations`, `cachetools` và khoảng 25 gói `pystac-ext-*`, nên image lớn hơn. Ghi kích thước image trước/sau vào "Kết quả test".
- Dùng ký hiệu `~=` như các dòng hiện có.
- Sau khi đổi `requirements.txt`: `docker compose build backend`. Container dev đang chạy của người dùng (`test-backend-1`, `test-frontend-1`) không được dừng; dùng `docker compose run --rm backend ...` để test.
- Frontend chạy trong container dùng anonymous volume cho `node_modules`. Báo người dùng cần `docker compose build frontend` (hoặc `up --build`) để có `maplibre-gl`. Trước khi cài lại `node_modules` trên host, kiểm tra xem người dùng có đang dùng nó không.

**API contract (`docs/api-contract.md`):** thêm một mục "Map Viewer (CR-04)", giữ nguyên toàn bộ phần legacy.

| Method | Endpoint | Thành công | Lỗi |
|---|---|---|---|
| GET | `/api/rasters/{id}/map-tiles/{z}/{x}/{y}.png?v=...` | 200 `image/png` 256 × 256 | 404, 422 |
| POST | `/api/vectors` (multipart, field `file`) | 201 `VectorMetadata` | 400, 413, 422 |
| GET | `/api/vectors` | 200 `{"items": VectorMetadata[]}` (mới nhất trước) | — |
| GET | `/api/vectors/{id}` | 200 `VectorMetadata` | 404 |
| GET | `/api/vectors/{id}/data.geojson` | 200 `application/geo+json` (FeatureCollection đã chuẩn hóa) | 404 |

Field mới của `RasterMetadata` (field legacy giữ nguyên):

```json
{
  "sourceBounds": [500000.0, 1484640.0, 520480.0, 1500000.0],
  "geographicBounds": [104.99, 13.42, 105.18, 13.56],
  "scales": [1.0], "offsets": [0.0], "maskFlags": [["nodata"]],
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

- `mapDisplayable = false` → `map = null`, `mapReason = {"code": "...", "detail": "..."}`.
- Mã `mapReason.code`: `NO_CRS`, `NO_GEOTRANSFORM`, `GCPS_NOT_SUPPORTED`, `REPROJECTION_FAILED`, `CROSSES_ANTIMERIDIAN`, `OUTSIDE_WEB_MERCATOR`.
- Các giá trị chỉ là ví dụ. Bảng mã chính thức chốt ở BE-06; nếu BE-06 đổi thì cập nhật contract trong cùng commit.

`VectorMetadata`:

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

Mã lỗi mới:

| Code | HTTP | Khi nào |
|---|---|---|
| `RASTER_NOT_MAP_DISPLAYABLE` | 422 | Gọi map tile cho raster có `mapDisplayable = false` |
| `TILE_OUT_OF_RANGE` | 404 | (dùng lại) z < 0, z > `MAP_MAX_ZOOM`, hoặc x/y ngoài `[0, 2^z)` |
| `VECTOR_NOT_FOUND` | 404 | ID vector không tồn tại hoặc sai định dạng UUID |
| `INVALID_FILE_TYPE` | 400 | (dùng lại) vector không có đuôi `.geojson` hoặc `.json` |
| `INVALID_GEOJSON` | 400 | Không phải JSON UTF-8 hợp lệ, hoặc sai cấu trúc GeoJSON |
| `UNSUPPORTED_GEOJSON` | 422 | `GeometryCollection`, CRS không hỗ trợ, tọa độ ngoài phạm vi lon/lat |
| `EMPTY_GEOJSON` | 422 | Không có geometry nào để hiển thị |
| `FILE_TOO_LARGE` | 413 | (dùng lại) vượt `MAX_UPLOAD_BYTES` (raster) hoặc `MAX_VECTOR_BYTES` (vector) |
| `GEOJSON_TOO_COMPLEX` | 413 | Vượt `MAX_VECTOR_FEATURES` hoặc `MAX_VECTOR_POSITIONS` |

Header ảnh map tile: `Content-Type: image/png`, `ETag`. `v` trùng version hiện tại → `Cache-Control: public, max-age=31536000, immutable`; thiếu hoặc lệch → `Cache-Control: no-cache`. Header legacy giữ nguyên.

**Dữ liệu mẫu (`make_samples.py`):** thêm vào cùng thư mục output (`storage/samples`):

| File | Nội dung | Vị trí đã biết |
|---|---|---|
| `geotiff_rgb_3857_1024.tif` | RGB uint8, EPSG:3857, có ô màu theo tile như các mẫu khác | Quanh Hà Nội: origin `from_origin(11_760_000, 2_420_000, 20, 20)` (khoảng 105,64°E, 21,23°N) |
| `vector_mixed.geojson` | FeatureCollection: Point, MultiPoint, LineString, MultiLineString, Polygon (có lỗ), MultiPolygon, một feature `geometry: null` | Phủ lên vùng của 3 raster có CRS (Singapore, Campuchia, Hà Nội) |
| `vector_polygon_legacy_crs84.geojson` | Polygon, có `"crs": {"type":"name","properties":{"name":"urn:ogc:def:crs:OGC:1.3:CRS84"}}` | Bao quanh raster EPSG:4326 |
| `vector_invalid_json.geojson` | JSON hỏng (cắt giữa chừng) | — |
| `vector_epsg3857_crs.geojson` | `crs` EPSG:3857, tọa độ mét | — (phải bị từ chối) |
| `vector_utm_no_crs.geojson` | Không có `crs`, tọa độ UTM (500000, 1500000) | — (phải bị từ chối vì ngoài phạm vi) |
| `vector_geometry_collection.geojson` | Một `GeometryCollection` | — (phải bị từ chối) |
| `vector_empty.geojson` | `{"type":"FeatureCollection","features":[]}` | — (phải bị từ chối) |

- Mẫu raster sẵn có: `geotiff_rgb_2048_overviews.tif` (EPSG:4326, Singapore, có overview), `geotiff_uint16_nodata_2048x1536.tif` (EPSG:32648, có NoData), `large_rgb_6000x6000_about_100MB.tif` (không CRS, không overview), `rgb_1000x700.tif` (không CRS).
- Các số trong bảng là đề xuất; khi viết code, kiểm tra lại bounds WGS84 của mẫu 3857 và ghi số thật vào "Kết quả test" (INT-02 dùng để kiểm tra vị trí).
- Không commit file nhị phân hay GeoJSON sinh ra (vẫn sinh bằng script, như quy ước cũ).

## Acceptance Criteria

- [x] AC1: `rio-tiler` được pin trong `requirements.txt`; image backend build được; `import rio_tiler` chạy được trong container; pytest hiện có vẫn pass.
- [x] AC2: `maplibre-gl` 6.x có trong `package.json` và `package-lock.json`; `npm run build` và `npm run test` pass.
- [x] AC3: `docs/api-contract.md` có đủ endpoint, field, mã lỗi và quy tắc header ở trên; phần legacy không đổi.
- [x] AC4: `make_samples.py` sinh thêm 1 raster EPSG:3857 và 7 file GeoJSON đúng như bảng.
- [x] AC5: Bounds WGS84 của mẫu 3857 được tính bằng rasterio và ghi lại.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH02-01 | Auto | AC1 | Đã build lại image | `docker compose run --rm backend python -c "import rio_tiler; print(rio_tiler.__version__)"` | In `9.6.x` |
| TC-SH02-02 | Auto | AC1 | Như trên | `docker compose run --rm backend pytest -q` | Pass, số test bằng trước (112) |
| TC-SH02-03 | Auto | AC2 | Đã `npm install` | `cd frontend && npm run test && npm run build` | Pass |
| TC-SH02-04 | Auto | AC4, AC5 | — | `docker compose run --rm backend python scripts/make_samples.py`, sau đó đọc mẫu 3857 bằng rasterio (`transform_bounds` sang EPSG:4326) | Có đủ file mới; bounds nằm quanh Hà Nội |
| TC-SH02-05 | Manual | AC3 | — | Đọc lại `docs/api-contract.md` so với spec §9, §16 | Đủ và khớp |

## Ghi chú / Rủi ro

- Nếu image lớn hơn nhiều vì pystac, vẫn chấp nhận cho demo. Ghi con số vào README ở INT-02.
- `pip install` cần mạng tới PyPI, `npm install` cần mạng tới npm registry.
- Không dừng các container dev đang chạy của người dùng.

## Kết quả test

Ngày 2026-12-28. Tất cả đạt.

| TC | Kết quả |
|---|---|
| TC-SH02-01 | Pass. `docker compose build backend` xong; `import rio_tiler` in `9.6.1`. Image backend: 542 MB → 604 MB (+62 MB) |
| TC-SH02-02 | Pass. `docker compose run --rm backend pytest -q`: 112 passed |
| TC-SH02-03 | Pass. `npm run test`: 71 passed; `npm run build` thành công. `maplibre-gl` ^6.23.1 trong `package.json` và `package-lock.json` (npm, không pnpm). Đã build thử `docker compose build frontend`: `node_modules/maplibre-gl` có trong image |
| TC-SH02-04 | Pass. `make_samples.py` sinh thêm `geotiff_rgb_3857_1024.tif` và 7 file `vector_*.geojson`. Đọc lại bằng rasterio/json: 2 file hợp lệ có 8 và 1 feature, `vector_invalid_json` gây `JSONDecodeError`, `vector_empty` có 0 feature, `vector_epsg3857_crs` có `crs` EPSG:3857 |
| TC-SH02-05 | Pass. `docs/api-contract.md` có mục "Map Viewer (CR-04)": 5 endpoint, field mới của `RasterMetadata`, `VectorMetadata`, giới hạn GeoJSON, 9 mã lỗi, quy tắc header map tile. Phần legacy không đổi |

**Bounds WGS84 của raster mẫu (AC5, tính bằng `rasterio.warp.transform_bounds`, `densify_pts=21`)** — INT-02 dùng để kiểm tra vị trí:

| File | CRS | Bounds WGS84 [west, south, east, north] |
|---|---|---|
| `geotiff_rgb_3857_1024.tif` | EPSG:3857 | [105.6419, 21.0641, 105.8259, 21.2357] (Hà Nội) |
| `geotiff_rgb_2048_overviews.tif` | EPSG:4326 | [103.6, 1.2652, 103.8048, 1.47] (Singapore) |
| `geotiff_uint16_nodata_2048x1536.tif` | EPSG:32648 | [105.0, 13.4295, 105.1893, 13.5685] (Campuchia) |

Ghi chú:
- Cần `docker compose build frontend` (hoặc `up --build`) để container dev có `maplibre-gl`; mình đã build sẵn image `test-frontend`.
- Host không có Python trong PATH nên mọi lệnh Python chạy qua `docker compose run --rm backend`.
- File mẫu sinh vào `storage/samples` (không commit).
