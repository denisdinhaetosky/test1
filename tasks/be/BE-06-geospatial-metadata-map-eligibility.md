# BE-06: Metadata địa lý, điều kiện hiển thị trên map, zoom range, tính bù raster cũ (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 90m |
| Phụ thuộc | SH-02, BE-05 |
| Spec | `map-viewer-upgrade-spec.md` §6.1, §6.2, §9 (ví dụ metadata), §13 mục 3, 4, 7, 12, §16 #7–#10 |

## Mô tả

As a map user, I want each raster to tell me whether it can be placed on the map, where it is in WGS84 and which zoom levels have meaningful tiles, so that the frontend can add it at the right place or explain why it cannot.

Bối cảnh:
- `extract_metadata` hiện lưu `crs`, `transform`, `overviews` nhưng chưa có bounds WGS84. Điều kiện "có định vị" hiện là `crs is not None or not transform.is_identity`. Map cần **cả hai** điều kiện.
- MapLibre cần `bounds` [west, south, east, north] trong WGS84 để đặt `source.bounds` và `fitBounds`. Vĩ độ phải nằm trong miền Web Mercator (±85.051129).
- `storage/` đang có raster upload trước CR-04, chưa có các field mới. Theo spec §16 #10: tính bù khi đọc, không viết script migration.

## Phạm vi

**Làm:**
1. Module mới `backend/app/services/geo.py`: tính thông tin bản đồ từ dataset đang mở.
2. Gọi trong upload (`upload.py`) và lưu vào metadata.
3. Tính bù cho metadata thiếu field hoặc có `map.renderVersion` cũ: trong `GET /api/rasters/{id}` và `GET /api/rasters`.
4. Config mới `MAP_MAX_ZOOM` (mặc định 22).
5. Hằng số `MAP_RENDER_VERSION = 1` và hàm dựng chuỗi version `r{render.version}-m{MAP_RENDER_VERSION}`.
6. Pytest fixture cho raster có CRS: EPSG:4326, EPSG:3857, EPSG:32648, chỉ có GCP, có CRS nhưng transform identity, qua kinh tuyến 180°, phủ vùng cực.
7. Cập nhật `docs/api-contract.md` nếu bảng mã lý do khác bản ở SH-02.

**Không làm:**
- Endpoint map tile và render tile (BE-07).
- Đoán vị trí cho TIFF không có CRS, tự gán EPSG:4326 hoặc EPSG:3857 (spec §6.1).
- Hỗ trợ dữ liệu qua kinh tuyến 180° hoặc georeferencing phi affine (GCP, RPC).
- Thay đổi field legacy (`tileSize` 512, `tileColumns`, `tileRows`, `render`, `thumbnailUrl`...).

## Yêu cầu kỹ thuật

**Quy tắc `mapDisplayable` (kiểm tra theo thứ tự, gặp lỗi đầu tiên thì dừng):**

| # | Điều kiện | `mapReason.code` |
|---|---|---|
| 1 | `src.crs is None` và file có GCP (`src.gcps[0]` không rỗng) | `GCPS_NOT_SUPPORTED` |
| 2 | `src.crs is None` | `NO_CRS` |
| 3 | `src.transform.is_identity` | `NO_GEOTRANSFORM` |
| 4 | Tính bounds WGS84 lỗi, hoặc kết quả không hữu hạn | `REPROJECTION_FAILED` |
| 5 | `west > east` sau khi biến đổi (qua kinh tuyến 180°) | `CROSSES_ANTIMERIDIAN` |
| 6 | Sau khi cắt vĩ độ về ±85.051129, `south >= north` hoặc `west >= east` | `OUTSIDE_WEB_MERCATOR` |

- `mapReason.detail` là câu tiếng Anh ngắn (cùng quy ước với `detail` của lỗi API), không chứa đường dẫn nội bộ. Frontend tự đổi `code` sang tiếng Việt.
- CRS kiểu `LOCAL_CS` hoặc CRS không có định nghĩa đầy đủ sẽ lỗi ở bước 4 → `REPROJECTION_FAILED`.

**Bounds:**
- `sourceBounds`: `list(src.bounds)` trong CRS gốc.
- `geographicBounds`: bounds WGS84 tính bằng phép biến đổi tọa độ có làm dày cạnh, **không** giả định bounds gốc là lon/lat. Dùng `rio_tiler.io.Reader(path).geographic_bounds` hoặc `rasterio.warp.transform_bounds(src.crs, "EPSG:4326", *src.bounds, densify_pts=21)`. Chọn một cách, ghi lý do. Ưu tiên rio-tiler để khớp với cách BE-07 đọc tile.
- `map.bounds`: `geographicBounds` sau khi cắt kinh độ về [-180, 180] và vĩ độ về [-85.051129, 85.051129]. Làm tròn 7 chữ số thập phân.
- Raster không hiển thị được: `geographicBounds` có thể vẫn có (khi lỗi ở bước 5–6) hoặc `null`.

**Zoom range:**
- `minZoom = 0` (spec §16 #5).
- `maxZoom` = zoom gốc của raster trên lưới WebMercatorQuad 256 px, tính bằng `Reader.maxzoom` của rio-tiler (hoặc công thức tương đương từ độ phân giải sau khi chiếu sang EPSG:3857). Sau đó giới hạn về `[0, MAP_MAX_ZOOM]`.
- Ghi `maxZoom` của các fixture vào "Kết quả test" để kiểm tra hợp lý (ví dụ ảnh 10 m/pixel → khoảng z 14).

**Object `map`** (chỉ khi `mapDisplayable = true`):

```json
{
  "bounds": [w, s, e, n],
  "tileMatrixSet": "WebMercatorQuad",
  "scheme": "xyz",
  "tileSize": 256,
  "minZoom": 0,
  "maxZoom": 14,
  "renderVersion": "r1-m1",
  "tileUrlTemplate": "/api/rasters/{id}/map-tiles/{z}/{x}/{y}.png?v=r1-m1"
}
```

- `{id}` được thay bằng ID thật; `{z}`, `{x}`, `{y}` giữ nguyên dạng chữ để MapLibre thay.
- `renderVersion` = `f"r{metadata['render']['version']}-m{MAP_RENDER_VERSION}"`.
- Field mới khác ở top-level: `sourceBounds`, `geographicBounds`, `scales` (`list(src.scales)`), `offsets` (`list(src.offsets)`), `maskFlags` (tên các flag của từng band, ví dụ `[["nodata"]]`), `mapDisplayable`, `mapReason`.

**Đặt code:**
- `geo.py`: `compute_map_info(src, path, raster_id, render_version, settings) -> dict` trả các field mới. Không import FastAPI.
- `upload.py`: gọi sau `extract_metadata` (dataset đã mở lại sau bước overview của BE-05), gộp vào metadata trước khi ghi.
- Tính bù: hàm `ensure_map_metadata(storage, metadata, settings) -> dict` trong `geo.py` hoặc một service nhỏ. Điều kiện chạy: thiếu key `mapDisplayable`, hoặc `map` khác `null` mà `map.renderVersion` khác version hiện tại. Mở file gốc (chỉ đọc header và tính bounds), cập nhật metadata, `storage.save_metadata` (ghi atomic, đã có). Nếu mở file lỗi: `mapDisplayable = false`, `REPROJECTION_FAILED`, vẫn lưu để không thử lại mãi.
- API `get_raster` và `list_rasters` gọi `ensure_map_metadata` cho từng item. Handler vẫn là `def` (chạy trong threadpool).
- Hai request cùng tính bù một raster: cả hai cùng ghi một nội dung, ghi atomic nên kết quả đúng. Chấp nhận.

**Config:** `map_max_zoom: int` từ env `MAP_MAX_ZOOM`, mặc định 22. BE-07 dùng để kiểm tra z.

**Fixture (`backend/tests/conftest.py`):** sinh bằng rasterio như các fixture hiện có, không commit file nhị phân.
- `geotiff_4326_tif`: dùng lại `geotiff_rgb_tif` nếu đã là EPSG:4326 có bounds rõ.
- `geotiff_3857_tif`: RGB nhỏ (ví dụ 512×512) quanh Hà Nội, origin như mẫu SH-02.
- `geotiff_utm_tif`: dùng lại `gray_uint16_nodata_tif` nếu có CRS UTM; nếu không, tạo mới EPSG:32648.
- `gcps_only_tif`: không có CRS và transform, có GCP.
- `crs_identity_transform_tif`: có CRS, transform identity.
- `antimeridian_tif`: EPSG:4326, từ lon 179,5 tới 180,5.
- `polar_tif`: EPSG:4326, lat 86 → 89 (nằm hẳn ngoài ±85.0511).
- `global_4326_tif`: lon -180..180, lat -90..90 (kiểm tra cắt về ±85.051129).

## Acceptance Criteria

- [ ] AC1: GeoTIFF EPSG:4326, EPSG:3857, UTM → `mapDisplayable = true`; `geographicBounds` đúng vị trí đã biết (sai số < 1e-4 độ); có `map` đúng cấu trúc.
- [ ] AC2: TIFF không CRS → `mapDisplayable = false`, `NO_CRS`, `map = null`; vẫn upload và xem được trong legacy.
- [ ] AC3: GCP-only, CRS + transform identity, qua kinh tuyến 180°, vùng cực → đúng mã lý do tương ứng.
- [ ] AC4: Raster toàn cầu → `map.bounds` có vĩ độ ±85.051129, `geographicBounds` giữ ±90.
- [ ] AC5: `maxZoom` tính theo độ phân giải từng raster, nằm trong `[0, MAP_MAX_ZOOM]`; ảnh có độ phân giải cao hơn cho `maxZoom` lớn hơn.
- [ ] AC6: `tileUrlTemplate` chứa đúng ID, giữ nguyên `{z}/{x}/{y}`, có `?v=` bằng `renderVersion`.
- [ ] AC7: Metadata cũ thiếu field mới → GET trả đủ field và file `metadata.json` được cập nhật; GET lần hai không mở lại file gốc.
- [ ] AC8: Đổi `MAP_RENDER_VERSION` → GET tính lại `map` với version mới.
- [ ] AC9: Field legacy và API legacy không đổi (test cũ pass).
- [ ] AC10: Metadata còn nguyên sau khi khởi động lại server (đọc từ đĩa).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE06-01 | Auto | AC1, AC6 | `geotiff_4326_tif` | Upload; đọc metadata | `mapDisplayable: true`; `geographicBounds` khớp transform; `map.tileUrlTemplate` = `/api/rasters/<id>/map-tiles/{z}/{x}/{y}.png?v=r1-m1` |
| TC-BE06-02 | Auto | AC1 | `geotiff_3857_tif`, `geotiff_utm_tif` | Upload; so `geographicBounds` với `transform_bounds` tính độc lập | Khớp (< 1e-4 độ); quanh Hà Nội và Campuchia |
| TC-BE06-03 | Auto | AC2 | `rgb_nocrs_tif` | Upload | 201; `mapDisplayable: false`; `mapReason.code == "NO_CRS"`; `map is None`; tile legacy vẫn 200 |
| TC-BE06-04 | Auto | AC3 | `gcps_only_tif`, `crs_identity_transform_tif`, `antimeridian_tif`, `polar_tif` | Upload từng file | `GCPS_NOT_SUPPORTED`, `NO_GEOTRANSFORM`, `CROSSES_ANTIMERIDIAN`, `OUTSIDE_WEB_MERCATOR` |
| TC-BE06-05 | Auto | AC4 | `global_4326_tif` | Upload | `map.bounds == [-180, -85.051129, 180, 85.051129]`; `geographicBounds[1] == -90` |
| TC-BE06-06 | Auto | AC5 | Hai fixture cùng vùng, pixel 10 m và 1 m | Upload | `maxZoom` của ảnh 1 m lớn hơn khoảng 3; cả hai ≤ 22 |
| TC-BE06-07 | Auto | AC5 | Env `MAP_MAX_ZOOM=10`, ảnh 1 m | Upload | `maxZoom == 10` |
| TC-BE06-08 | Auto | AC7 | Upload xong, xóa các field mới khỏi `metadata.json` (giả lập dữ liệu cũ) | GET `/api/rasters/{id}` hai lần, spy hàm mở file | Lần 1 có đủ field, file trên đĩa được cập nhật; lần 2 không mở file gốc |
| TC-BE06-09 | Auto | AC7 | Như trên với 2 raster | GET `/api/rasters` | Cả hai item có đủ field |
| TC-BE06-10 | Auto | AC8 | Upload xong; patch `MAP_RENDER_VERSION = 2` | GET | `map.renderVersion == "r1-m2"`, URL có `?v=r1-m2` |
| TC-BE06-11 | Auto | AC7 | Metadata cũ, file gốc bị xóa | GET | 200; `mapDisplayable: false`, `REPROJECTION_FAILED`; không có stack trace |
| TC-BE06-12 | Auto | AC9 | — | `docker compose run --rm backend pytest -q` | Toàn bộ test cũ pass |
| TC-BE06-13 | Manual | AC7, AC10 | Backend dev với các raster đã có trong `storage/` | `curl /api/rasters`; restart container; `curl` lại | Raster cũ có CRS → `mapDisplayable: true`; raster không CRS → `NO_CRS`; kết quả giống nhau sau restart |

## Ghi chú / Rủi ro

- Lần đầu list sau khi nâng cấp phải mở mọi file gốc (chỉ header, khoảng vài ms mỗi file). Có khoảng 11 raster nên chấp nhận được.
- `Reader.maxzoom` có thể khác một mức so với công thức tự viết; dùng giá trị rio-tiler để khớp với tile thực tế.
- Không xóa hay sửa raster nào có sẵn trong `storage/`. Đó là dữ liệu người dùng đã upload để nghiệm thu.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
