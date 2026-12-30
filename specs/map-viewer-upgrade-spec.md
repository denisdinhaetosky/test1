# Map Viewer — Đặc tả nâng cấp Raster Viewer MVP

**Ngày:** 28/12/2026  
**Mục đích:** Tài liệu bàn giao triển khai bản nâng cấp project test Raster Viewer hiện có, phục vụ nghiên cứu và thử nghiệm Web GIS theo công nghệ của dự án chính.  
**Phạm vi:** MVP/technical demo, không xây dựng một GIS platform đầy đủ.

Tài liệu này bổ sung và thay đổi phạm vi của `raster-viewer-spec.md` phiên bản trước. Những chức năng cũ không được yêu cầu thay đổi vẫn phải hoạt động. Người triển khai cần đọc code hiện tại trước khi sửa, tái sử dụng các service phù hợp và không viết lại project từ đầu. Đây là đặc tả yêu cầu, không phải mô tả xác nhận code hiện có đã được kiểm tra.

## 1. Mục tiêu

1. Homepage mới hiển thị basemap bằng MapLibre GL JS.
2. Upload GeoTIFF có georeferencing và hiển thị raster đúng vị trí địa lý trên bản đồ.
3. Upload, hiển thị vector GeoJSON.
4. Có thể hiển thị đồng thời nhiều raster và vector; thay đổi thứ tự layer (Move Up/Down).
5. Hỗ trợ zoom in/out, pan và zoom đến phạm vi dữ liệu.
6. Giữ nguyên chức năng Raster Viewer cũ trên route riêng, bao gồm TIFF không có CRS, thumbnail, hover preview và pixel tile detail.

Không yêu cầu tự động gán vị trí địa lý cho TIFF không có thông tin định vị.

## 2. Quyết định kỹ thuật đã thống nhất

| Thành phần | Quyết định |
| --- | --- |
| System architecture | Client–Server |
| Backend architecture | Layered Monolith; cùng một FastAPI application |
| Frontend | Vue 3, Vite, Vue Router, MapLibre GL JS |
| Basemap | OpenFreeMap, style Positron; frontend tải trực tiếp |
| Map projection | Web Mercator (EPSG:3857) |
| Tile Matrix Set | WebMercatorQuad |
| Tile coordinate scheme | XYZ (z/x/y), origin top-left |
| Web map tile output | 256 × 256 px, PNG, hỗ trợ alpha/mask |
| Tile generation | On-demand, nhiều zoom level |
| Reprojection | On-demand; không bắt buộc tạo raster EPSG:3857 trung gian |
| Raster processing cũ | Rasterio/GDAL + NumPy/Pillow như hiện tại |
| Web Map Tile Service mới | rio-tiler (rasterio-based Reader) |
| API | FastAPI, giữ API contract do project quản lý |
| TiTiler | Không sử dụng trong MVP này |
| Vector | GeoJSON theo RFC 7946, WGS84 (longitude, latitude) |
| Storage | Local filesystem; giữ nguyên file gốc |
| Metadata | JSON files |
| Cache | File-based + browser HTTP cache |
| Giao diện | Homepage mới; chuyển Raster Viewer cũ sang route riêng |

Lý do chọn MapLibre: dự án chính đang sử dụng MapLibre, các chức năng MVP đều được hỗ trợ và kiến thức thu được có thể áp dụng vào dự án chính.

Lý do bổ sung rio-tiler: dự án đã có FastAPI, storage, cache, upload và quản lý raster ID. rio-tiler bổ sung đúng lớp xử lý web map tile (bounds, tile grid, đọc dữ liệu, reprojection, mask, resampling) mà không cần thay thế kiến trúc API hiện tại. Không dùng TiTiler chỉ vì chưa cần bộ API GIS tổng quát. Rasterio vẫn là thư viện xử lý raster cấp thấp của project.

## 3. Phân biệt phạm vi cũ và mới

| Chủ đề | Raster Viewer cũ | Map Viewer mới |
| --- | --- | --- |
| Hệ tọa độ | Pixel coordinates riêng của từng ảnh | Lưới tile theo Web Mercator |
| Tile indices | x/y, một level cố định | z/x/y, nhiều level |
| Vùng tile nguồn | 512 × 512 pixels gốc, crop ở biên | Phạm vi địa lý của XYZ tile tại z |
| Kích thước output | 128 px preview và 512 px detail | Luôn 256 × 256 px |
| CRS | Có thể không có | Bắt buộc georeferencing hợp lệ để overlay |
| Reprojection | Không | Có |
| Vector | Không | GeoJSON |
| Layer management | Không | Raster và vector cùng một danh sách |
| Cache | Pixel tile theo x/y/size | Web tile theo raster ID, render version, z/x/y |

**Hai loại tile độc lập.** Không sửa API pixel tile cũ thành API XYZ và không tái sử dụng nhầm cache giữa hai loại tile. Cùng giá trị x/y không biểu diễn cùng một vùng dữ liệu.

## 4. Kiến trúc

```mermaid
flowchart TD
    FE["Vue 3 SPA / MapLibre"] --> BASE["OpenFreeMap"]
    FE --> API["FastAPI REST API"]
    API --> RS["Raster Service"]
    API --> TH["Thumbnail Service (existing)"]
    API --> PT["Pixel Tile Service (existing)"]
    API --> MT["Web Map Tile Service (new)"]
    API --> VS["Vector Service (new)"]
    RS --> RAS["Rasterio / NumPy / Pillow"]
    TH --> RAS
    PT --> RAS
    MT --> RIO["rio-tiler"]
    RIO --> RAS
    RAS --> GDAL["GDAL"]
    RS --> SC["Storage & Cache Service"]
    TH --> SC
    PT --> SC
    MT --> SC
    VS --> SC
    SC --> FS[("Local Filesystem")]
```

Các service là module/class trong cùng backend application; không yêu cầu thêm process, server hay microservice. FE development chạy bằng Vite với proxy /api hoặc CORS phù hợp; deployment demo tiếp tục dùng FastAPI phục vụ Vue build static nếu project cũ đang dùng phương án này.

## 5. Frontend

### 5.1. Routes

- `/`: homepage mới, Map Viewer sạch, không sử dụng gallery cũ làm trang chủ.
- `/raster-viewer`: chuyển Raster Viewer/gallery hiện có sang đây.
- Pixel tile detail cũ: giữ nguyên hành vi mở trang/tab chi tiết; có thể chuyển vào route con `/raster-viewer/rasters/:id/tiles/:x/:y`. Nếu đổi URL cũ, cập nhật tất cả liên kết nội bộ và cân nhắc redirect tương thích.

Giao diện legacy giữ upload TIFF/GeoTIFF, thumbnail, hover delay, preview và detail như trước; preview/detail cùng vùng pixel nguồn, chỉ khác output size. Không bắt buộc redesign phần legacy.

### 5.2. Map Viewer

- Bản đồ chiếm phần lớn viewport; có vùng điều khiển/quản lý dataset và layer gọn gàng.
- Khởi tạo MapLibre GL JS với projection Mercator; dùng OpenFreeMap Positron mặc định.
- Basemap hiển thị ngay khi mở trang dù chưa có dataset.
- Hỗ trợ zoom in/out, pan; không bắt buộc pitch, globe, 3D hay xoay bản đồ.
- Có thể upload raster và vector; hiển thị tiến trình/trạng thái xử lý hoặc lỗi upload.
- Cho phép chọn dataset đã lưu để thêm vào map. Mặc định đề xuất: sau upload thành công, tự thêm dataset có thể hiển thị vào map và fit bounds; không tự động thêm toàn bộ dataset cũ khi mở homepage.
- Basemap luôn nằm dưới các overlay; không tham gia Move Up/Down.
- Giữ attribution của OpenFreeMap/OSM, xử lý lỗi mạng/basemap; không proxy/cache basemap tại FastAPI.
- Style URL cấu hình được; mặc định Positron. Kiểm tra style endpoint hiện hành khi tích hợp.
- CR-05: người dùng đổi được basemap (vector, raster, không nền) trên giao diện; xem §17.
- Khởi tạo map sau khi DOM sẵn sàng, thao tác source/layer sau khi style load; giải phóng MapLibre instance và event listeners khi unmount.

Không yêu cầu thiết kế UI chính xác tới từng pixel. Ưu tiên dễ sử dụng, ít thao tác, không làm lại toàn bộ ứng dụng chỉ để đổi giao diện.

### 5.3. Layer Management

Layer trong danh sách UI là **logical layer** (một dataset raster hoặc vector), không nhất thiết là một MapLibre style-layer vật lý.

Mỗi logical layer cần:
- ID ổn định, dataset ID, tên, loại raster/vector, source ID và danh sách style-layer ID thuộc logical layer.
- Thứ tự hiển thị; lớp đứng trên trong panel phải được render trên lớp đứng dưới.
- Move Up/Down giữa mọi loại overlay, kể cả raster-vs-vector.
- Toggle visibility, đổi opacity (0–1), remove khỏi map.
- Zoom to layer bằng geographic bounds.
- Remove layer chỉ gỡ khỏi map, không xóa file trên disk.
- Một GeoJSON có thể chứa Point/LineString/Polygon, cần nhiều style-layer (circle, line, fill, outline). Khi reorder, ẩn/hiện hoặc remove phải thao tác cả nhóm và duy trì thứ tự nội bộ của nhóm.
- Dùng một nguồn state Vue thống nhất cho layer state và đồng bộ với MapLibre (không dùng CSS z-index để reorder map layers).
- Không tạo trùng source/layer khi add lại cùng dataset; mặc định một logical layer cho một dataset. Xóa style-layer trước khi remove source.

Mặc định cho MVP: danh sách layer/visibility/opacity/order tồn tại trong frontend session, không yêu cầu lưu cấu hình workspace lên backend hoặc khôi phục sau refresh. Dataset đã upload vẫn tồn tại sau restart server.

## 6. Raster Service

### 6.1. Upload và metadata

Tái sử dụng upload TIFF/GeoTIFF hiện tại và lưu file gốc, thumbnail, metadata. Không chuyển đổi toàn bộ file sang PNG hoặc EPSG:3857 khi upload.

Bổ sung metadata:
- Source CRS, affine transform, source bounds và source dimensions.
- Geographic bounds theo WGS84: [west, south, east, north], dùng cho MapLibre source bounds và fitBounds.
- Band count, dtype, color interpretation, NoData, mask/alpha, scale/offset, overview, thông tin cần thiết để render.
- Cờ `mapDisplayable` và lý do nếu file không thể đưa lên map.
- Tile URL template, tile size, min/max tile zoom, render profile/version cho raster có vị trí hợp lệ.

GeoTIFF source CRS có thể khác EPSG:3857 (ví dụ EPSG:4326 hoặc UTM). Kiểm tra thông tin định vị và transform có thể sử dụng; có CRS không đồng nghĩa file đã được georeference đầy đủ. Tính geographic bounds bằng phép biến đổi tọa độ thích hợp (không chỉ giả định bounds của source là lon/lat). Phạm vi phải giao với miền Web Mercator hợp lệ. Các ca đặc biệt như dữ liệu qua antimeridian hoặc georeferencing phi affine chưa bắt buộc hỗ trợ MVP; báo lỗi rõ ràng nếu chưa xử lý đúng.

TIFF không có CRS/georeferencing: vẫn upload và xem trong legacy viewer, không add vào map. Không đoán vị trí, không tự gán EPSG:4326 hoặc EPSG:3857. Hiển thị thông báo rõ ràng.

Metadata của dataset cũ thiếu các trường mới: bổ sung/backfill từ file gốc khi cần; không xóa hoặc buộc upload lại tất cả file cũ. Giữ ID và API cũ tương thích.

### 6.2. Zoom range

- Tile level z là level của Tile Matrix Set, không đồng nhất tuyệt đối với camera zoom MapLibre (camera cũng phụ thuộc source tileSize).
- `minZoom = 0` ban đầu theo thống nhất; khi xử lý dataset rất lớn, đo hiệu năng zoom thấp trước khi điều chỉnh.
- Tính max tile zoom riêng theo độ phân giải nguồn trong target CRS, dựa trên giá trị rio-tiler cung cấp hoặc công thức tương đương cho grid 256 px; không lấy một maxZoom tùy ý cho mọi raster.
- Có thể giới hạn phạm vi demo bằng config (đề xuất tối đa z=22), validate zoom trong API. MapLibre source maxzoom phản ánh level tile cuối có ý nghĩa; camera có thể overzoom mà không yêu cầu tile chi tiết hơn dữ liệu nguồn.
- Tận dụng internal overview nếu có. Không bắt buộc chuyển input sang COG hay generate overview trước trong MVP.

### 6.3. Render profile

Giữ nguyên tinh thần của MVP cũ: render RGB/RGBA phù hợp color interpretation; single band có thể grayscale; dữ liệu ngoài 8-bit cần stretch/rescale theo một profile nhất quán toàn raster, không normalize từng tile độc lập.
- Chọn band, dải stretch, colormap (nếu hỗ trợ), NoData, mask/alpha và các option ảnh hưởng output ở mức dataset/render profile.
- Dùng chung quy tắc màu giữa thumbnail, pixel viewer và map tiles trong khả năng triển khai hợp lý.
- Bilinear cho RGB/dữ liệu liên tục khi reprojection; nearest cho dữ liệu categorical, mask. Mặc định/override có thể cấu hình theo loại dữ liệu. Không giả định mọi TIFF nhiều band đều là RGB.
- Với dtype/palette/band layout chưa hỗ trợ, có fallback được ghi nhận hoặc thông báo rõ ràng, không tạo ảnh sai ngầm.
- Kết quả PNG chỉ phục vụ hiển thị; giữ nguyên dữ liệu scientific/original TIFF. Chưa yêu cầu truy xuất giá trị pixel gốc từ map, chọn band hay tính NDVI qua UI.

## 7. Web Map Tile Service

### 7.1. API và tile grid

WebMercatorQuad chuẩn XYZ, 256 × 256 pixel output, z là level, origin top-left; x tăng về phía đông, y tăng về phía nam.

```http
GET /api/rasters/{id}/map-tiles/{z}/{x}/{y}.png
```

- Validate ID, z/x/y và phạm vi tile matrix (0 <= x,y < 2^z); không chấp nhận đường dẫn file/URL tùy ý từ client.
- Resolve ID sang file gốc trong storage.
- PNG trả về luôn đúng kích thước 256 × 256 kể cả tile sát biên raster. Phần ngoài footprint và NoData phải trong suốt, không crop khiến ảnh lệch vị trí.
- Đề xuất: với XYZ hợp lệ nhưng không giao raster, trả tile transparent 256 × 256, HTTP 200 (tận dụng source bounds để giảm request rỗng); tile matrix index/ID không hợp lệ phải trả lỗi rõ ràng.
- Tile bên trong phạm vi bounds nhưng không giao dữ liệu hữu hiệu cũng phải hiển thị trong suốt.

### 7.2. Pipeline

```mermaid
flowchart TD
    A["Request: id, z, x, y"] --> B["Validate + resolve dataset/render profile"]
    B --> C{"File cache hit?"}
    C -->|Yes| H["Return cached PNG"]
    C -->|No| D["Check tile bounds/intersection"]
    D --> E["rio-tiler Reader.tile(x,y,z, tilesize=256)"]
    E --> F["Reprojection/read/resampling to tile grid"]
    F --> G["Render consistent PNG + alpha"]
    G --> I["Atomic cache write"]
    I --> H
```

rio-tiler Reader thực hiện tính bounds, kiểm tra/đọc vùng dữ liệu và reprojection/resampling trong pipeline. Không cần tự thực hiện một lần reprojection toàn file trước rồi bắt rio-tiler xử lý lại. Không thay đổi source TIFF. Dataset đã nằm trong EPSG:3857 vẫn cần align đúng tile grid và resample nếu cần.

Ví dụ minh họa với ảnh RGB 8-bit đã chọn đúng band; không phải đoạn triển khai đầy đủ:

```python
from rio_tiler.io import Reader

with Reader(path) as src:
    tile = src.tile(x, y, z, tilesize=256)
    png = tile.render(img_format="PNG")
```

Thực tế cần bổ sung kiểm tra tile intersection/TileOutsideBounds, band selection, rescale theo render profile, resampling method/reproject method thích hợp, mask/alpha và error handling; không copy ví dụ trên cho mọi loại TIFF. Sử dụng phiên bản ổn định tương thích của Rasterio/GDAL, rio-tiler và các dependency; pin versions và ghi vào README/lockfile.

### 7.3. Kết nối từ MapLibre

Frontend lấy `tileUrlTemplate` (URL cùng origin hoặc URL HTTP đúng deployment) từ raster metadata hoặc dựng theo contract backend, sau đó đăng ký raster source và raster style-layer.

Ví dụ cấu hình nguồn:

```javascript
map.addSource("raster-123", {
  type: "raster",
  tiles: [tileUrlTemplate],
  scheme: "xyz",
  tileSize: 256,
  bounds: geographicBounds,
  minzoom: minZoom,
  maxzoom: maxZoom
});

map.addLayer({
  id: "layer-raster-123",
  type: "raster",
  source: "raster-123",
  paint: { "raster-opacity": 1 }
});
```

Không cần TileJSON endpoint riêng ở MVP nếu metadata + URL template đã đủ cho MapLibre. Không tự tính tile z/x/y ở frontend khi pan/zoom; MapLibre lựa chọn và request các tile cần thiết.

## 8. Vector Service

Chỉ hỗ trợ GeoJSON trong MVP. Không có yêu cầu MVT, Shapefile, GeoPackage, KML, WMS, WMTS.

- Upload GeoJSON qua multipart file; validate JSON và cấu trúc geometry/feature, giới hạn kích thước và độ phức tạp phù hợp demo.
- Hỗ trợ Point, LineString, Polygon, các kiểu Multi tương ứng trong Feature/FeatureCollection. Có thể normalize GeoJSON Geometry/Feature thành FeatureCollection nếu hợp lệ.
- Chấp nhận WGS84 theo RFC 7946 (longitude, latitude). Không đưa tọa độ projected (ví dụ UTM) vào GeoJSON rồi mặc nhiên hiểu là WGS84. Kiểm tra tọa độ hữu hạn/phạm vi, báo lỗi dạng không hỗ trợ; range check không thể tự xác minh CRS thật nếu file khai báo sai.
- Tính geographic bounds từ geometry; xử lý empty geometry/collection có thông báo phù hợp.
- Giữ file gốc, metadata lưu local disk; cung cấp endpoint GeoJSON.
- Frontend thêm GeoJSON source vào MapLibre, tạo circle cho point, line cho line, fill/outline cho polygon; filter theo geometry type khi file có nhiều loại. Dùng màu/style đơn giản, không yêu cầu attribute editor hoặc vector analytics.
- MapLibre tự chiếu tọa độ lon/lat để hiển thị; backend không cần convert GeoJSON chuẩn sang EPSG:3857.

## 9. REST API contract

Prefix: /api. Giữ toàn bộ API hiện tại của legacy viewer. Tên endpoint mới dưới đây là contract đề xuất thống nhất để triển khai (có thể điều chỉnh theo convention code hiện có, phải cập nhật frontend/README đồng bộ).

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| POST | /api/rasters | Upload TIFF/GeoTIFF (file) — giữ nguyên, bổ sung metadata |
| GET | /api/rasters | List raster đã upload |
| GET | /api/rasters/{id} | Metadata |
| GET | /api/rasters/{id}/thumbnail.png | Thumbnail legacy |
| GET | /api/rasters/{id}/tiles/{x}/{y}.png?size=128 | Preview pixel tile legacy |
| GET | /api/rasters/{id}/tiles/{x}/{y}.png?size=512 | Detail pixel tile legacy |
| GET | /api/rasters/{id}/map-tiles/{z}/{x}/{y}.png | Web map tile mới |
| POST | /api/vectors | Upload GeoJSON (file) |
| GET | /api/vectors | List vector |
| GET | /api/vectors/{id} | Vector metadata |
| GET | /api/vectors/{id}/data.geojson | Nội dung GeoJSON |

Ví dụ metadata raster bổ sung (các giá trị là minh họa, không hardcode):

```json
{
  "id": "raster-123",
  "filename": "satellite.tif",
  "width": 4096,
  "height": 4096,
  "bandCount": 3,
  "crs": "EPSG:32648",
  "mapDisplayable": true,
  "map": {
    "bounds": [105.6, 20.9, 105.9, 21.2],
    "tileMatrixSet": "WebMercatorQuad",
    "scheme": "xyz",
    "tileSize": 256,
    "minZoom": 0,
    "maxZoom": 14,
    "tileUrlTemplate": "/api/rasters/raster-123/map-tiles/{z}/{x}/{y}.png",
    "renderVersion": "v1"
  }
}
```

Các trường metadata legacy (thumbnailUrl, tileSize theo pixel grid, tileColumns, tileRows, v.v.) giữ nguyên, các trường map tile đặt trong object map để tránh nhầm kích thước tile 512 cũ với 256 mới. `map = null` nếu không thể đưa lên bản đồ.

Ví dụ metadata vector:

```json
{
  "id": "vector-123",
  "filename": "boundaries.geojson",
  "geometryTypes": ["Polygon", "MultiPolygon"],
  "featureCount": 12,
  "bounds": [105.6, 20.9, 105.9, 21.2],
  "dataUrl": "/api/vectors/vector-123/data.geojson"
}
```

Trả Content-Type image/png đối với PNG và application/geo+json (hoặc application/json hợp lệ) đối với GeoJSON. Sử dụng status code phù hợp: 400/422 cho dữ liệu/parameter không hợp lệ hoặc không hỗ trợ, 404 cho ID không tồn tại; lỗi xử lý nội bộ phải được log và báo rõ, không expose path nội bộ.

## 10. Storage & Cache

Giữ nguyên local filesystem và metadata JSON của project cũ, tránh migration không cần thiết. Cấu trúc minh họa nếu storage cũ đang là storage/{raster_id}/:

```text
storage/
  {raster_id}/
    original.tif
    metadata.json
    thumbnail.png
    cache/
      tiles/                   # legacy pixel tiles (giữ nguyên layout)
        {x}_{y}/
          128.png
          512.png
      map-tiles/               # mới, độc lập
        {render_version}/
          {z}/{x}/{y}.png
  vectors/
    {vector_id}/
      original.geojson
      metadata.json
```

Cấu trúc thật có thể khác tùy code cũ; không đổi đường dẫn nguồn đã có nếu không cần. Nếu đặt vectors tại subfolder mới, code list raster phải bỏ qua folder không phải dataset raster.

- Cache key của web tiles tối thiểu gồm raster ID, render version, TMS/tile size (có thể thể hiện qua render version cố định), z/x/y. File gốc immutable sau upload; nếu hỗ trợ thay file cùng ID phải invalidate cache.
- Render version/hash phải thay đổi khi profile band/stretch/resampling/NoData hay output format/size thay đổi. Không trả nhầm tile cache sau khi đổi cách render. Nếu render profile có thể thay đổi, URL/cache HTTP cũng phải version hóa hoặc revalidate phù hợp.
- Cache hit: trả bytes, không mở file raster để processing lại.
- Cache miss: sinh tile khi cần; tránh đọc file cache ghi dở (ghi temp rồi atomic rename). Có thể coalesce request cùng cache key nếu cần, không yêu cầu Redis lock.
- Browser cache: Cache-Control và ETag phù hợp dữ liệu immutable/versioned; không áp dụng unconditional long TTL cho tile URL có thể thay đổi.
- Không generate trước toàn bộ tile pyramid, không yêu cầu tự động TTL/eviction cho MVP; ghi chú cache có thể phát triển dung lượng và cách dọn thủ công.
- Không lưu dữ liệu vào database, không bắt buộc COG, object storage hay external tile cache.

## 11. An toàn, hiệu năng và phạm vi

- Raster/GDAL processing là blocking; dùng sync FastAPI handler hoặc threadpool phù hợp như project cũ. Không giữ dataset handle dùng đồng thời qua các request nếu không đảm bảo thread safety; đóng reader sau xử lý.
- Validate file thực tế bằng parser/driver, không chỉ dựa vào extension; giới hạn upload, dimension, band count và tài nguyên xử lý ở mức config.
- Resolve dataset ID từ storage, không tin filename/đường dẫn/URL do client cung cấp; ngăn path traversal và không mở tùy ý file local/remote.
- Window reading không đảm bảo lượng byte I/O bằng đúng pixel window vì phụ thuộc internal block/strip và overview. Nếu hiệu năng chưa tốt với GeoTIFF lớn không có overview, đo và báo nguyên nhân; COG/overview là cải tiến sau nếu cần.
- Dataset là immutable trong MVP; remove layer khỏi map không xóa dữ liệu. Authentication, user/workspace persistence, database và background job không thuộc phạm vi.
- Chưa làm band picker, colormap editor, NDVI, pixel identify/measurement, draw/edit vector, MVT, 3D/terrain, offline basemap, multi-CRS map view hoặc dịch vụ map server chuẩn đầy đủ.

## 12. Kế hoạch triển khai

1. Kiểm tra repo hiện tại, xác định route/service/storage và các chức năng legacy cần bảo toàn.
2. Tách route legacy; tạo homepage MapLibre + basemap, kiểm tra zoom/pan.
3. Bổ sung raster metadata geospatial, validate display eligibility, bounds, zoom range và backfill dữ liệu cũ.
4. Tích hợp rio-tiler Web Map Tile Service, endpoint XYZ, PNG alpha và file cache; test tile riêng trước khi tích hợp map.
5. Kết nối raster source MapLibre, fit bounds, thử ảnh ở CRS khác nhau.
6. Bổ sung GeoJSON upload/metadata/source và style-layer cho các kiểu geometry.
7. Xây Layer Manager, reorder giữa cả raster/vector, visibility, opacity, remove, zoom to layer.
8. Regression test legacy, integration test upload/map/cache, README và build/deploy demo.

## 13. Tiêu chí nghiệm thu

- [ ] Homepage mới mở trực tiếp hiển thị MapLibre + OpenFreeMap; zoom/pan hoạt động, basemap attribution không mất.
- [ ] Raster Viewer cũ truy cập qua route riêng; upload, thumbnail, hover preview 128 px, detail 512 px cùng vùng pixel và tile cache vẫn hoạt động.
- [ ] TIFF không có CRS vẫn xem được ở legacy, không bị hiển thị sai vị trí trên map.
- [ ] Upload GeoTIFF có CRS EPSG:3857 và ít nhất một CRS khác (ví dụ EPSG:4326 hoặc UTM); overlay nằm đúng vị trí, xác minh bằng ground feature hoặc fixture có bounds đã biết.
- [ ] MapLibre request XYZ khi pan/zoom; API trả PNG 256 × 256 px, đúng phạm vi địa lý, không lệch hoặc xuất hiện seam rõ rệt do render/stretch không nhất quán.
- [ ] Tile một phần ngoài raster, NoData và mask/alpha được render transparent, basemap bên dưới nhìn thấy đúng; tile ngoài raster không crash.
- [ ] Metadata min/max zoom theo từng raster hợp lý; map overzoom mà không sinh vô hạn tile ở level vượt maxzoom của source.
- [ ] File một band, ảnh RGB, dữ liệu nhiều bit được render theo profile nhất quán hoặc báo không hỗ trợ rõ ràng.
- [ ] Upload GeoJSON có point, line, polygon/multi; hiển thị đúng vị trí; hỗ trợ file chứa nhiều geometry type. JSON lỗi, CRS/tọa độ không hợp lệ hoặc dataset rỗng có feedback phù hợp.
- [ ] Có thể thêm đồng thời ít nhất 2 raster và 1 vector; Move Up/Down thay đổi đúng thứ tự render giữa các loại, nhóm style-layer của vector không bị tách. Basemap ở dưới cùng.
- [ ] Visibility, opacity, zoom-to-layer và remove layer hoạt động; remove không xóa dataset gốc; không tạo trùng source/layer.
- [ ] File upload, metadata, cache và khả năng mở dữ liệu đã lưu còn tồn tại sau restart server.
- [ ] Cache hit cùng raster/render profile/z/x/y tái sử dụng PNG đã lưu; cache pixel tile legacy và cache XYZ không bị lẫn; cache write không tạo file hỏng khi request cạnh tranh.
- [ ] ID, z/x/y sai, file lỗi hoặc dữ liệu quá giới hạn được validate; không tùy ý mở path từ request.
- [ ] FE/BE chạy development, build SPA thành công, direct navigation và refresh đúng route trong demo deployment; có README hướng dẫn cấu hình basemap, chạy app và test.
- [ ] Có test tự động tối thiểu cho metadata/CRS/bounds, tile matrix validation, reprojection với fixture, tile biên transparency, cache hit, vector upload/validation và regression pixel tiles.

Không yêu cầu threshold hiệu năng tuyệt đối chưa được benchmark. Báo lại thời gian tạo tile cache miss/hit trên ít nhất một raster representative để có cơ sở tối ưu tiếp nếu có thể.

## 14. Các mặc định đề xuất (không phải quyết định cứng)

Những phần chưa được chỉ định chính xác: route con của pixel detail, layout cụ thể của layer panel, tọa độ/zoom khởi tạo map, auto-add và fit bounds sau upload, màu mặc định vector, giới hạn kích thước file, mức z tối đa toàn hệ thống, cache eviction, version dependency, status code cụ thể. Các mặc định nêu ở trên đủ để triển khai MVP; có thể điều chỉnh hợp lý theo code hiện tại và ghi lại trong README. Không mở rộng phạm vi thành quản lý project/workspace, server tile chuẩn tổng quát hoặc production GIS nếu chưa được yêu cầu.

## 15. Tài liệu kỹ thuật tham khảo

- MapLibre GL JS: https://maplibre.org/maplibre-gl-js/docs/
- MapLibre Style Spec — Sources: https://maplibre.org/maplibre-style-spec/sources/
- OpenFreeMap Quick Start: https://openfreemap.org/quick_start/
- rio-tiler: https://cogeotiff.github.io/rio-tiler/
- Rasterio — Virtual Warping: https://rasterio.readthedocs.io/en/stable/topics/virtual-warping.html
- Morecantile / tile grids: https://developmentseed.org/morecantile/
- GeoJSON RFC 7946: https://datatracker.ietf.org/doc/html/rfc7946
- TiTiler (chỉ tham khảo, không đưa vào stack MVP): https://developmentseed.org/titiler/

## 16. Quyết định đã chốt (28/12/2026)

Các quyết định dưới đây bổ sung hoặc thay thế mặc định ở các mục trên. Task tương ứng nằm trong `tasks/` (CR-04, xem `tasks/README.md` §7.3).

| # | Chủ đề | Quyết định | Mục liên quan |
| --- | --- | --- | --- |
| 1 | Basemap | Dùng OpenFreeMap công khai, không tự host, không proxy. Demo không dùng dữ liệu nhạy cảm. Style URL cấu hình bằng biến build-time `VITE_BASEMAP_STYLE_URL`. CR-05 (29/12/2026) thêm bộ chọn basemap trên giao diện, biến này thành mục "Nền cấu hình" (§17) | §2, §5.2, §17 |
| 2 | Giới hạn upload raster | `MAX_UPLOAD_BYTES` mặc định 5 GB (5 × 1024³ byte), thay mức 750 MB của CR-02. Bỏ giới hạn 50 000 px mỗi chiều: `MAX_RASTER_DIMENSION` mặc định `0` = không giới hạn, vẫn bật lại được qua env | §11 |
| 3 | Tiến độ upload | Thanh tiến độ hai giai đoạn: % byte đã gửi (XHR `upload.onprogress`), sau đó trạng thái "Đang xử lý…" không có %. Có nút Hủy. Không thêm background job hay API mới | §5.2 |
| 4 | Legacy | Chỉ giữ lại, không làm thêm. Chấp nhận legacy chậm khi map đang tải tile. Vẫn chạy test có sẵn để phát hiện hỏng code dùng chung | §1.6, §13 |
| 5 | Zoom và overview | `minZoom = 0`. Khi upload, raster chưa có overview và cạnh dài hơn 1024 px được tạo overview ngoài `original.tif.ovr` (file gốc không đổi) | §6.2 |
| 6 | Màu tile bản đồ | rio-tiler chỉ đọc và reproject. Tô màu dùng lại pipeline hiện có (`render.to_png` với `metadata.render`: band, stretch P2–P98, palette, mask), nên thumbnail, tile legacy và tile bản đồ cùng quy tắc màu | §6.3, §7.2 |
| 7 | Version và HTTP cache | URL tile có version: `…/map-tiles/{z}/{x}/{y}.png?v={map.renderVersion}`. `v` trùng version hiện tại → cache dài hạn `immutable`; thiếu hoặc lệch → `no-cache` + ETag. Version bản đồ có dạng `r{render.version}-m{MAP_RENDER_VERSION}`, nên sửa pipeline bản đồ không làm mất cache legacy | §10 |
| 8 | Điều kiện hiển thị trên map | Cần CRS và affine transform hợp lệ, tính được bounds WGS84 và reproject được. Loại kèm mã lý do: không CRS, không transform, chỉ có GCP, reproject lỗi, qua kinh tuyến 180°, nằm ngoài miền Web Mercator | §6.1 |
| 9 | Bounds | Lưu bounds WGS84 gốc. `map.bounds` được cắt về vĩ độ ±85.051129 và kinh độ ±180 | §6.1 |
| 10 | Raster cũ | Tính bù trường `map` khi đọc metadata (chỉ đọc header), không có script migration. Raster nào không tính được thì chỉ dùng trong legacy | §6.1 |
| 11 | Lỗi endpoint map tile | 404 `TILE_OUT_OF_RANGE` khi z/x/y ngoài lưới hoặc z > `MAP_MAX_ZOOM` (mặc định 22). 422 `RASTER_NOT_MAP_DISPLAYABLE` khi raster không đưa lên map được. Tile hợp lệ nhưng không giao raster → PNG trong suốt 256 × 256, HTTP 200 | §7.1, §9 |
| 12 | CRS của GeoJSON | Không có member `crs` (hoặc `crs: null`) → WGS84. `crs` kiểu cũ là WGS84/EPSG:4326/CRS84 → chấp nhận nếu tọa độ đúng thứ tự lon/lat. CRS khác hoặc không nhận diện được → từ chối | §8 |
| 13 | Giới hạn GeoJSON | Tối đa 50 MB, 100 000 feature, 1 000 000 tọa độ (cấu hình qua env). Từ chối `GeometryCollection`. Chấp nhận feature có `geometry: null` (không vẽ, không tính bounds). Kiểm tra ring polygon (≥ 4 điểm, khép kín). Không kiểm tra winding hay tự cắt. Không hỗ trợ dữ liệu qua kinh tuyến 180°. Không còn geometry nào → báo dataset rỗng | §8 |
| 14 | Thứ tự lon/lat | Tọa độ đầu phải trong [-180, 180], tọa độ sau trong [-90, 90]. Giới hạn: không phát hiện được file bị đảo lon/lat ở vùng có kinh độ trong ±90 | §8 |
| 15 | Thứ tự với basemap | Overlay nằm trên toàn bộ basemap, kể cả nhãn (phương án A). Muốn xem nhãn thì giảm opacity | §5.2, §5.3 |
| 16 | Route legacy | Gallery ở `/raster-viewer`, detail ở `/raster-viewer/rasters/:id/tiles/:x/:y`. URL cũ `/rasters/:id/tiles/:x/:y` redirect sang URL mới. z chỉ có trong API tile bản đồ, không có route frontend nào chứa z | §5.1 |
| 17 | Mặc định UI | Khung nhìn ban đầu toàn thế giới (zoom khoảng 1,5). Panel bên trái gồm upload, dataset đã lưu và layer. Upload thành công → tự thêm lên map và fit bounds. Raster không hiển thị được → nút "Thêm" bị tắt kèm lý do. Vector dùng bảng 6 màu xoay vòng | §5.2, §14 |
| 18 | Kiểm thử | Logic layer tách thành module thuần để test bằng Vitest. Phần MapLibre kiểm bằng script `playwright-core` với Chrome trên máy, cài ngoài repo (không thêm E2E vào repo) | §13 |
| 19 | Dependency | `rio-tiler~=9.6.1` (dry-run tương thích với các pin hiện tại), `maplibre-gl` 6.x | §7.2 |

## 17. CR-05 — Đổi basemap (29/12/2026)

Yêu cầu bị sót trong sprint 2: người dùng chọn được bản đồ nền trên giao diện, gồm cả basemap vector (style MapLibre) và raster (tile XYZ). Chỉ sửa frontend; backend, API contract và storage không đổi. Task: FE-12, FE-13, FE-14, INT-03 (xem `tasks/README.md` §7.4).

### 17.1. Danh mục basemap

Danh mục cố định trong code (`frontend/src/lib/basemaps.ts`). Ngày 29/12/2026 mọi URL dưới đây đều trả HTTP 200.

| id | Tên hiển thị | Loại | Nguồn |
| --- | --- | --- | --- |
| `configured` | Nền cấu hình | vector | `VITE_BASEMAP_STYLE_URL`; chỉ có khi biến này được đặt, và khi đó là nền mặc định |
| `positron` | Positron (sáng) | vector | `https://tiles.openfreemap.org/styles/positron`; mặc định khi không đặt biến |
| `liberty` | Liberty | vector | `https://tiles.openfreemap.org/styles/liberty` |
| `bright` | Bright | vector | `https://tiles.openfreemap.org/styles/bright` |
| `dark` | Dark (tối) | vector | `https://tiles.openfreemap.org/styles/dark` |
| `osm` | OpenStreetMap | raster | `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, 256 px, `maxzoom` 19, attribution "© OpenStreetMap contributors" (link tới `https://www.openstreetmap.org/copyright`) |
| `none` | Không nền | none | Style chỉ có một layer `background` màu xám nhạt `#f3f4f6`, không request ra ngoài |

Không đưa vào: Esri World Imagery và EOX Sentinel-2 cloudless (dùng thương mại cần license trả phí). OSM Standard chỉ dùng cho demo: chính sách tile của OSM cho phép xem tương tác từ trình duyệt nhưng cấm prefetch/offline, không có SLA và có thể chặn không báo trước. Mọi basemap công khai đều thấy vùng đang xem và IP người dùng; triển khai cho khách hàng thì dùng nguồn tự host (qua `VITE_BASEMAP_STYLE_URL`).

### 17.2. Trường của một mục basemap

| Trường | Áp dụng | Mặc định | Quy tắc |
| --- | --- | --- | --- |
| `id` | tất cả | — | Duy nhất trong danh mục |
| `name` | tất cả | — | Tên hiển thị tiếng Việt |
| `kind` | tất cả | — | `vector` \| `raster` \| `none` |
| `styleUrl` | vector | — | URL `http`/`https`; mục có sẵn trong code dùng `https` |
| `tiles` | raster | — | Mảng URL `https`, mỗi URL có `{z}`, `{x}`, `{y}` hoặc `{quadkey}`. MapLibre không hỗ trợ `{s}`: subdomain liệt kê thành nhiều URL |
| `tileSize` | raster | 256 | 256 hoặc 512 |
| `scheme` | raster | `xyz` | `xyz` hoặc `tms` |
| `minzoom` / `maxzoom` | raster | 0 / 19 | Số nguyên, 0 ≤ `minzoom` ≤ `maxzoom` ≤ 22. Zoom sâu hơn `maxzoom` thì MapLibre phóng tile có sẵn, không request thêm |
| `attribution` | raster | — | Bắt buộc, không rỗng |
| `bounds` | raster | không có | `[west, south, east, north]` WGS84, tuỳ chọn |

Basemap raster được dựng thành style JSON trong code: một source `basemap-raster` và một layer cùng tên. ID của source/layer basemap không được bắt đầu bằng `src-` (tiền tố dành cho overlay, xem `isOverlaySourceId`).

### 17.3. Cơ chế đổi nền

- Đổi nền bằng `map.setStyle(style, { diff: false })`. Khi có sự kiện `style.load`, app thêm lại mọi overlay từ state layer (source, style-layer, ẩn/hiện, opacity, thứ tự). Overlay luôn nằm trên toàn bộ basemap như §16 #15.
- Không dùng `transformStyle`: với MapLibre 6.23.1, khi style trước chưa tải xong thì lần đổi sau chờ `style.load` của style đó (`src/ui/map.ts`, `_updateStyle`), nên một style lỗi làm treo mọi lần đổi sau.
- `ready` của map chuyển `false` khi bắt đầu đổi nền và `true` khi có `style.load`. Thao tác layer trong lúc đó chỉ đổi state, được áp khi style mới tải xong. Thao tác camera (`zoomTo`) không cần style nên chạy ngay.
- Chỉ nền được chọn sau cùng có hiệu lực: style cũ bị MapLibre gỡ ngay khi gọi `setStyle` mới, sự kiện của style đã gỡ không tới map.
- Camera (tâm, zoom) giữ nguyên: MapLibre chỉ áp `center`/`zoom` của style khi camera chưa từng bị đổi, mà map được khởi tạo với `center`/`zoom` riêng.
- Đổi nền không khoá upload, không khoá bộ chọn, không prefetch tile của nền chưa chọn.

### 17.4. Lỗi, trạng thái và ghi nhớ

- **Nền vector không tải được style** (lỗi không có `sourceId` trong lúc style chưa tải xong, hoặc quá `BASEMAP_LOAD_TIMEOUT_MS` = 15 s): tự chuyển sang `none` để overlay vẫn hiện. Banner: Không tải được bản đồ nền "{tên}". Đang hiển thị không nền. Bộ chọn hiện "Không nền". Lựa chọn tự động này **không** ghi vào `localStorage`, nên lần tải trang sau thử lại nền người dùng đã chọn. Áp dụng cả khi mở trang.
- **Nền tải được style nhưng lỗi tile** (raster hoặc vector): giữ nền, chỉ hiện banner theo cơ chế hiện có (`basemapStatus`), banner ghi tên nền. Không tự chuyển nền.
- Không tự quay về nền trước đó.
- Mỗi lần người dùng đổi nền: xoá banner cũ, reset trạng thái lỗi và bộ hẹn giờ của basemap.
- Trong lúc style đang tải: dòng trạng thái "Đang tải bản đồ nền…".
- Lựa chọn của người dùng lưu trong `localStorage`, key `mapViewer.basemap`. Id không có trong danh mục, hoặc `localStorage` không dùng được → dùng nền mặc định, không báo lỗi. Hai tab không đồng bộ với nhau.
- Attribution luôn hiện đầy đủ (`attributionControl: { compact: false }`) và đổi theo nền.

### 17.5. Giao diện

- Ô chọn `<select>` gốc có nhãn "Bản đồ nền", đặt cuối mục Layer trong sidebar (basemap luôn ở dưới cùng). Hai nhóm `<optgroup>` "Vector" và "Raster", mục "Không nền" nằm cuối, ngoài nhóm.
- Đổi lựa chọn là đổi nền ngay, kể cả khi dùng phím mũi tên.
- Trạng thái tải dùng `role="status"`; banner lỗi giữ `role="alert"` như hiện tại.
- Bảng màu vector giữ nguyên (§16 #17). Nếu khó nhìn trên nền Dark hay OSM thì ghi vào README là giới hạn đã biết.

### 17.6. Kịch bản phải kiểm tra

| # | Kịch bản | Kết quả mong đợi |
| --- | --- | --- |
| K1 | Đổi nền liên tục (bấm nhanh, giữ phím mũi tên trên ô chọn) | Chỉ nền chọn sau cùng hiển thị; overlay đủ, đúng thứ tự; không lỗi console; banner không kẹt |
| K2 | Đổi nền khi upload đang gửi và khi đang xử lý | Upload không bị ảnh hưởng; dataset mới được thêm lên map |
| K3 | Upload xong đúng lúc style đang đổi | Layer mới xuất hiện khi style tải xong; map vẫn zoom tới dataset mới |
| K4 | Ẩn/hiện, opacity, Lên/Xuống, gỡ layer trong lúc đổi nền | State cuối được áp đúng; layer đã gỡ không quay lại |
| K5 | Nền vector có style lỗi (lúc đổi và lúc mở trang) | Tự chuyển "Không nền", overlay hiện, banner nêu tên nền; tải lại trang thì thử lại nền đã chọn |
| K6 | Nền lỗi tile (chặn host tile) | Banner nêu tên nền; không tự chuyển nền; overlay không bị ảnh hưởng |
| K7 | Đổi nền khi đang pan hoặc `flyTo` | Camera không nhảy về tâm hay zoom của style |
| K8 | Nền OSM ở zoom 20–22 | Không có request tile z > 19; nền vẫn hiển thị (phóng tile) |
| K9 | Tải lại trang; id đã lưu không còn; `localStorage` bị chặn | Nền đã chọn được khôi phục; hai trường hợp sau dùng nền mặc định, không lỗi |
| K10 | Chuyển sang trang legacy trong lúc đổi nền, rồi quay lại | Không lỗi console, không còn timer/listener của map cũ |
| K11 | Hai tab chọn hai nền khác nhau | Tab ghi sau thắng khi tải lại; chấp nhận, không đồng bộ |

### 17.7. Tiêu chí nghiệm thu CR-05

- [x] 1. Ô chọn liệt kê đúng danh mục §17.1 (có "Nền cấu hình" khi đặt `VITE_BASEMAP_STYLE_URL`); nền mặc định đúng.
- [x] 2. Đổi qua lại vector ↔ raster ↔ không nền: nền đổi; overlay giữ thứ tự, ẩn/hiện, opacity; basemap dưới cùng; camera giữ nguyên.
- [x] 3. Attribution đúng theo nền, luôn hiện đầy đủ.
- [x] 4. Lựa chọn được nhớ sau khi tải lại trang; id không hợp lệ hoặc `localStorage` bị chặn → nền mặc định.
- [x] 5. Lỗi style → tự chuyển "Không nền", overlay vẫn hiện, banner nêu tên, không ghi lựa chọn tự động; lỗi tile → chỉ banner.
- [x] 6. Kịch bản K1–K10 (§17.6) đạt; K11 đúng như mô tả.
- [x] 7. Basemap raster không request tile vượt `maxzoom`.
- [x] 8. Ô chọn có nhãn, dùng được bằng bàn phím; trạng thái tải và banner được trình đọc màn hình đọc (`role`).
- [x] 9. Backend, API và storage không đổi; nghiệm thu lại MVP §10 và Map Viewer §13 vẫn đạt.
- [x] 10. Test tự động cho danh mục (kiểm tra hợp lệ, dựng style, đọc/ghi lựa chọn), bộ điều khiển đổi nền và việc thêm lại overlay.

### 17.8. Quyết định đã chốt (29/12/2026)

| # | Chủ đề | Quyết định |
| --- | --- | --- |
| 1 | Cơ chế | `setStyle(…, { diff: false })` + thêm lại overlay từ state khi `style.load` (phương án B); không dùng `transformStyle` |
| 2 | Cấu hình danh mục | Cố định trong code; `VITE_BASEMAP_STYLE_URL` thành mục "Nền cấu hình" và là mặc định nếu được đặt. Không có endpoint cấu hình |
| 3 | Nguồn | OpenFreeMap Positron/Liberty/Bright/Dark, OSM Standard (chỉ demo), "Không nền". Bỏ Esri và EOX |
| 4 | Ghi nhớ | `localStorage`; lựa chọn tự động khi lỗi không được ghi |
| 5 | Lỗi style | Tự chuyển "Không nền", cả lúc mở trang; không tự quay về nền trước |
| 6 | Attribution | Luôn hiện đầy đủ (`compact: false`), theo chính sách tile của OSM |
| 7 | Màu vector | Giữ bảng 6 màu; khó nhìn trên nền tối thì ghi vào giới hạn đã biết |
| 8 | Giao diện | `<select>` gốc cuối mục Layer, nhóm Vector/Raster, "Không nền" cuối. **Thay bởi CR-06** ([`map-viewer-redesign-spec.md`](map-viewer-redesign-spec.md) §7.5): picker nổi có ảnh xem trước, cùng nhóm và thứ tự; hành vi đổi nền không đổi |
| 9 | Không làm | Người dùng tự nhập URL nền, opacity của basemap, nhãn nằm trên overlay, đổi màu vector theo nền, đồng bộ giữa tab, khoá upload/bộ chọn khi đổi nền, prefetch |
