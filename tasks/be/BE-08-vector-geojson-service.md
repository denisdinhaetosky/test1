# BE-08: Vector Service: upload, kiểm tra và phục vụ GeoJSON (CR-04)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Backend |
| Ước lượng | 120m |
| Phụ thuộc | SH-02 |
| Spec | `map-viewer-upgrade-spec.md` §8, §9, §10, §11, §13 mục 9, 12, 14, §16 #12–#14 |

## Mô tả

As a map user, I want to upload a GeoJSON file and get clear feedback when it is invalid, so that valid points, lines and polygons can be shown on the map and invalid files never break the map.

Bối cảnh: MVP chỉ hỗ trợ GeoJSON theo RFC 7946 (WGS84, thứ tự lon/lat). MapLibre tự chiếu lon/lat, nên backend không chuyển sang EPSG:3857. Repo không có shapely; phần kiểm tra cấu trúc tự viết bằng Python thuần.

## Phạm vi

**Làm:**
1. Module mới `backend/app/services/vector.py`: đọc, kiểm tra, chuẩn hóa GeoJSON, tính bounds và metadata.
2. Storage cho vector: `storage/vectors/{uuid}/` gồm `original.<ext>` (byte gốc, ext là `geojson` hoặc `json`), `data.geojson` (FeatureCollection đã chuẩn hóa), `metadata.json`. Class `VectorStorage` (hoặc tham số hóa `Storage`), dùng lại `is_valid_id`, `write_bytes_atomic`.
3. Router mới `backend/app/api/vectors.py`: `POST /api/vectors`, `GET /api/vectors`, `GET /api/vectors/{id}`, `GET /api/vectors/{id}/data.geojson`; đăng ký trong `main.py` **trước** `mount_frontend`.
4. Config mới: `MAX_VECTOR_BYTES` (mặc định 50 MB = 50 × 1024²), `MAX_VECTOR_FEATURES` (100 000), `MAX_VECTOR_POSITIONS` (1 000 000).
5. Helper response dùng chung cho file (PNG, GeoJSON): mở rộng `api/responses.py` để nhận `media_type`.

**Không làm:**
- MVT, Shapefile, GeoPackage, KML, WMS, WMTS (spec §8).
- Chuyển tọa độ projected sang WGS84, đoán CRS.
- Kiểm tra winding, tự cắt, tính hợp lệ topology.
- Hỗ trợ dữ liệu qua kinh tuyến 180°.
- Xóa vector, sửa thuộc tính, attribute editor.

## Yêu cầu kỹ thuật

**Upload (theo thứ tự):**
1. Đuôi `.geojson` hoặc `.json` (không phân biệt hoa thường), nếu không → 400 `INVALID_FILE_TYPE`.
2. Đọc theo chunk, quá `MAX_VECTOR_BYTES` → 413 `FILE_TOO_LARGE`.
3. Decode UTF-8 (chấp nhận BOM), lỗi → 400 `INVALID_GEOJSON`.
4. `json.loads` với `parse_constant` từ chối `NaN`/`Infinity`. Lỗi parse hoặc `RecursionError` (lồng quá sâu) → 400 `INVALID_GEOJSON`.
5. Kiểm tra CRS, cấu trúc, tọa độ, giới hạn (bên dưới).
6. Lưu `original.<ext>`, `data.geojson`, cuối cùng `metadata.json`. Lỗi ở bất kỳ bước nào → xóa thư mục vector, không để lại dataset hỏng.

**CRS (spec §16 #12):**
- Không có member `crs`, hoặc `crs: null` → WGS84.
- `crs` dạng `{"type": "name", "properties": {"name": N}}` với N (so sánh không phân biệt hoa thường) thuộc: `urn:ogc:def:crs:OGC:1.3:CRS84`, `urn:ogc:def:crs:OGC::CRS84`, `CRS84`, `EPSG:4326`, `urn:ogc:def:crs:EPSG::4326`, `urn:ogc:def:crs:EPSG:4326`, `WGS84` → chấp nhận nếu tọa độ đúng phạm vi lon/lat.
- Mọi dạng khác (EPSG khác, kiểu `link`, cấu trúc lạ) → 422 `UNSUPPORTED_GEOJSON`, detail nêu CRS đã khai báo.
- Chỉ xét `crs` ở cấp gốc. `data.geojson` không giữ member `crs`.

**Cấu trúc:**
- Gốc là `FeatureCollection`, `Feature` hoặc một Geometry. Feature hoặc Geometry đơn lẻ được chuẩn hóa thành FeatureCollection.
- Feature: `type == "Feature"`, có key `geometry` (object hoặc `null`), `properties` là object hoặc `null` (giữ nguyên, không kiểm tra nội dung). `id` nếu có giữ nguyên.
- Geometry hỗ trợ: `Point`, `MultiPoint`, `LineString`, `MultiLineString`, `Polygon`, `MultiPolygon`.
- `GeometryCollection` → 422 `UNSUPPORTED_GEOJSON`. Kiểu lạ → 400 `INVALID_GEOJSON`.
- Position: mảng 2 hoặc 3 số hữu hạn (`bool` không tính là số). Số thứ 3 (độ cao) được chấp nhận, bỏ qua khi tính bounds.
- LineString ≥ 2 position. Ring của Polygon ≥ 4 position và điểm đầu bằng điểm cuối. Polygon có ít nhất 1 ring. Multi* là mảng các phần tử hợp lệ tương ứng (mảng rỗng được chấp nhận nhưng không có geometry để vẽ).
- Sai cấu trúc → 400 `INVALID_GEOJSON`, detail chỉ ra vị trí (ví dụ `features[3].geometry.coordinates[0]: ring must be closed`).

**Phạm vi tọa độ (spec §16 #14):**
- Lon trong [-180, 180], lat trong [-90, 90]. Ngoài phạm vi → 422 `UNSUPPORTED_GEOJSON`, detail gợi ý: file có thể dùng tọa độ projected (ví dụ UTM) hoặc bị đảo lon/lat.
- Giới hạn: không phát hiện được file bị đảo lon/lat nếu mọi kinh độ nằm trong ±90.

**Giới hạn độ phức tạp:** số feature > `MAX_VECTOR_FEATURES` hoặc tổng số position > `MAX_VECTOR_POSITIONS` → 413 `GEOJSON_TOO_COMPLEX`. Đếm trong lúc duyệt và dừng ngay khi vượt.

**Rỗng:** không có feature nào có geometry khác `null` với ít nhất một position → 422 `EMPTY_GEOJSON`.

**Metadata:**

```json
{
  "id": "uuid",
  "filename": "boundaries.geojson",
  "sizeBytes": 12345,
  "createdAt": "2026-12-28T08:00:00.000Z",
  "geometryTypes": ["MultiPolygon", "Polygon"],
  "featureCount": 12,
  "bounds": [105.6, 20.9, 105.9, 21.2],
  "dataUrl": "/api/vectors/<id>/data.geojson"
}
```

- `geometryTypes`: các kiểu có trong file, sắp xếp theo tên, không trùng.
- `featureCount`: tổng số feature, kể cả feature có `geometry: null`.
- `bounds`: min/max của mọi position, không tính feature `null`. Một điểm duy nhất → `west == east` và `south == north` (frontend xử lý khi zoom).
- `filename` chỉ lấy tên file (bỏ đường dẫn phía client, như `_basename` của upload raster).

**API:**
- `POST /api/vectors` → 201 `VectorMetadata`.
- `GET /api/vectors` → `{"items": [...]}`, mới nhất trước. Bỏ qua thư mục không phải UUID hoặc metadata hỏng.
- `GET /api/vectors/{id}` → metadata, hoặc 404 `VECTOR_NOT_FOUND` (kể cả ID sai định dạng UUID).
- `GET /api/vectors/{id}/data.geojson` → `Content-Type: application/geo+json`, `Cache-Control: public, max-age=86400`, `ETag`, hỗ trợ 304. Dữ liệu immutable theo ID.
- Handler là `def` (đọc và parse file chạy trong threadpool).

**Tương thích storage:** `Storage.list_metadata` chỉ đọc thư mục có tên UUID, nên `storage/vectors/` không xuất hiện trong danh sách raster. Phải có test chứng minh.

## Acceptance Criteria

- [x] AC1: GeoJSON hợp lệ có đủ 6 kiểu geometry và feature `null` → 201; metadata đúng `geometryTypes`, `featureCount`, `bounds`.
- [x] AC2: Feature đơn lẻ và Geometry đơn lẻ được chuẩn hóa thành FeatureCollection trong `data.geojson`.
- [x] AC3: Quy tắc CRS đúng: không `crs`, `crs: null`, CRS84/EPSG:4326 → chấp nhận; EPSG:3857, `link`, tên lạ → 422.
- [x] AC4: JSON hỏng, không phải UTF-8, `NaN`, sai cấu trúc, ring không khép, LineString 1 điểm → 400 `INVALID_GEOJSON` kèm vị trí lỗi.
- [x] AC5: Tọa độ ngoài phạm vi lon/lat (ví dụ UTM) → 422 `UNSUPPORTED_GEOJSON`; `GeometryCollection` → 422.
- [x] AC6: Rỗng → 422 `EMPTY_GEOJSON`; quá dung lượng → 413 `FILE_TOO_LARGE`; quá số feature hoặc position → 413 `GEOJSON_TOO_COMPLEX`.
- [x] AC7: Upload lỗi không để lại thư mục trong `storage/vectors/`.
- [x] AC8: List, get, data đúng contract; ID không tồn tại hoặc sai định dạng → 404 `VECTOR_NOT_FOUND`; data có `application/geo+json`, ETag, 304.
- [x] AC9: File gốc giữ nguyên byte; dữ liệu còn sau restart.
- [x] AC10: `GET /api/rasters` không liệt kê vector; test legacy pass.

## Test cases

GeoJSON test viết trực tiếp trong test (dict → bytes), không cần file mẫu.

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE08-01 | Auto | AC1 | FeatureCollection đủ 6 kiểu + 1 feature `null` | POST | 201; `geometryTypes` đủ 6, đã sắp xếp; `featureCount == 7`; `bounds` đúng |
| TC-BE08-02 | Auto | AC2 | Một `Feature`; một `Polygon` trần | POST từng file, GET `dataUrl` | `type == "FeatureCollection"`, 1 feature |
| TC-BE08-03 | Auto | AC3 | Không `crs`; `crs: null`; CRS84; `EPSG:4326` (không phân biệt hoa thường) | POST | 201 cả bốn; `data.geojson` không có `crs` |
| TC-BE08-04 | Auto | AC3 | `crs` EPSG:3857; `crs` kiểu `link`; tên lạ | POST | 422 `UNSUPPORTED_GEOJSON` |
| TC-BE08-05 | Auto | AC4 | JSON cắt giữa chừng; byte Latin-1; `NaN`; `{"type":"Foo"}`; ring 4 điểm không khép; LineString 1 điểm; position `[1]`; position `[true, 1]` | POST | 400 `INVALID_GEOJSON`; detail có vị trí |
| TC-BE08-06 | Auto | AC5 | Tọa độ `[500000, 1500000]`; `GeometryCollection` | POST | 422 `UNSUPPORTED_GEOJSON` |
| TC-BE08-07 | Auto | AC6 | `features: []`; mọi geometry `null` | POST | 422 `EMPTY_GEOJSON` |
| TC-BE08-08 | Auto | AC6 | Env `MAX_VECTOR_BYTES=1000` với file 2 KB; `MAX_VECTOR_FEATURES=2` với 3 feature; `MAX_VECTOR_POSITIONS=10` với 11 position | POST | 413 `FILE_TOO_LARGE`; 413 `GEOJSON_TOO_COMPLEX` (hai trường hợp) |
| TC-BE08-09 | Auto | AC7 | Các file lỗi ở trên | Sau mỗi POST lỗi, liệt kê `storage/vectors/` | Không có thư mục mới |
| TC-BE08-10 | Auto | AC8 | 2 vector đã upload | GET list; GET từng ID; GET `data.geojson` rồi GET lại với `If-None-Match` | List mới nhất trước; 200 + `application/geo+json` + ETag; 304 |
| TC-BE08-11 | Auto | AC8 | — | GET `/api/vectors/<uuid không tồn tại>`, `/api/vectors/abc`, `/api/vectors/abc/data.geojson` | 404 `VECTOR_NOT_FOUND` |
| TC-BE08-12 | Auto | AC9 | Upload thành công | So sha256 `original.geojson` với file gửi; tạo client mới (giả lập restart), GET | Bằng nhau; metadata và data còn nguyên |
| TC-BE08-13 | Auto | AC10 | 1 raster + 1 vector | GET `/api/rasters` | Chỉ có raster |
| TC-BE08-14 | Auto | AC1 | Tên file `C:\\fakepath\\a.GEOJSON`; file `.json` | POST | `filename == "a.GEOJSON"`; `.json` được nhận |
| TC-BE08-15 | Auto | AC10 | — | `docker compose run --rm backend pytest -q` | Toàn bộ test pass |
| TC-BE08-16 | Manual | AC1, AC3, AC5, AC6 | Các file GeoJSON mẫu của SH-02 | `curl -F file=@...` từng file | Kết quả đúng như bảng mẫu (hợp lệ 201, các file lỗi đúng mã) |

## Ghi chú / Rủi ro

- File 50 MB parse bằng `json` thuần có thể tốn vài trăm MB RAM. Chấp nhận cho demo; đo thời gian và RAM với file khoảng 50 MB và ghi lại.
- Bounds dùng min/max đơn giản, nên dữ liệu qua kinh tuyến 180° cho bounds rất rộng. Không hỗ trợ trong MVP.
- Range check không xác minh được CRS thật khi file khai báo sai (spec §8).

## Kết quả test

Ngày 2026-12-28. Tất cả đạt.

- `docker compose run --rm backend pytest -q`: **204 passed** (trước BE-08: 158; thêm `tests/test_vector.py` 46 test). TC-BE08-01..15 pass.
- Code: `services/vector.py` (kiểm tra, chuẩn hóa, giới hạn), `VectorStorage` trong `services/storage.py` (`storage/vectors/{uuid}/`), `api/vectors.py`, config `MAX_VECTOR_BYTES` / `MAX_VECTOR_FEATURES` / `MAX_VECTOR_POSITIONS`, router đăng ký trước `mount_frontend`. `api/responses.py` có thêm `file_response(path, request, media_type, cache_control)`; `png_file_response` gọi lại hàm này, header PNG legacy không đổi (test cũ pass).
- Quyết định nhỏ khi làm:
  - `GeoJSON root` chỉ giữ `type` và `features` sau chuẩn hóa (bỏ `crs`, `bbox`, `name` và member lạ). Mỗi feature giữ `type`, `properties`, `geometry`, `id` (nếu có).
  - `geometryTypes` chỉ gồm kiểu của geometry có ít nhất 1 position (`MultiPoint` rỗng không được tính). `featureCount` đếm cả feature `geometry: null`.
  - Số vô hạn như `1e999` bị từ chối ở bước kiểm tra position (400 `INVALID_GEOJSON`).
  - Nội dung lồng quá sâu (`RecursionError`) trả 400 `INVALID_GEOJSON`, có test.
- **TC-BE08-16 (Manual)**, `curl -F file=@storage/samples/...` tới backend dev:

  | File mẫu | Kết quả |
  |---|---|
  | `vector_mixed.geojson` | 201, bounds `[103.6, 1.36, 105.8, 21.3]` |
  | `vector_polygon_legacy_crs84.geojson` | 201, bounds `[103.55, 1.3, 103.85, 1.5]` |
  | `vector_invalid_json.geojson` | 400 `INVALID_GEOJSON` |
  | `vector_epsg3857_crs.geojson` | 422 `UNSUPPORTED_GEOJSON` (detail nêu CRS khai báo) |
  | `vector_utm_no_crs.geojson` | 422 `UNSUPPORTED_GEOJSON` (gợi ý tọa độ projected/đảo lon-lat) |
  | `vector_geometry_collection.geojson` | 422 `UNSUPPORTED_GEOJSON` |
  | `vector_empty.geojson` | 422 `EMPTY_GEOJSON` |

- **Đo file lớn** (script tạm gọi thẳng `process_vector_upload`, 90 000 LineString × 9 position, 810 000 position): file 44,6 MB; đọc + kiểm tra + lưu 3 file = **2,1 s**; RSS đỉnh của tiến trình tăng từ 290 MB lên 425 MB (**~135 MB thêm**, chưa tính bản sao `raw` đã có trong RAM trước đó). Chấp nhận cho demo. Chưa đo trường hợp sát giới hạn 1 000 000 position hoặc 50 MB đầy.
- Đã xóa dữ liệu test (`storage/vectors/`) sau khi kiểm tra.
