# Raster Viewer — Yêu cầu và kiến trúc hệ thống

**Phạm vi:** MVP / Technical Demo  
**Mục đích:** Tài liệu bàn giao triển khai một ứng dụng web đơn giản để upload, xem trước và xem chi tiết dữ liệu raster TIFF/GeoTIFF.

## 1. Mục tiêu

Xây dựng ứng dụng web cho phép người dùng:

1. Upload file TIFF hoặc GeoTIFF.
2. Xem danh sách các file đã upload dưới dạng thumbnail.
3. Di chuột lên thumbnail để xem ảnh preview của tile tại vị trí con trỏ.
4. Chọn **View** trong tooltip/popover để mở một trang hoặc tab mới hiển thị tile đó ở độ phân giải gốc, đặt trong toàn bộ raster; người dùng cuộn hoặc kéo để xem vùng lân cận (CR-01).
5. Xem được cả TIFF thông thường không có CRS và GeoTIFF có thông tin địa không gian.

Ứng dụng tập trung vào raster processing, window reading, dynamic tiling và caching; không phải một hệ thống bản đồ GIS hoàn chỉnh.

## 2. Kiến trúc tổng thể

- System architecture: Client–Server.
- Backend architecture: Layered Monolith (một backend service).
- Communication: REST API qua HTTP; JSON cho metadata, PNG cho ảnh.
- Processing: Synchronous, on-demand đối với tile.
- Storage: Local filesystem; không sử dụng database.

```mermaid
flowchart TD
    Browser[Browser / Vue 3 SPA]
    API[FastAPI REST API]
    Raster[Raster Service]
    Thumb[Thumbnail Service]
    Tile[Tile Service]
    Storage[Storage and Cache Service]
    Processing[Rasterio / GDAL + NumPy + Pillow]
    FS[(Local Filesystem)]

    Browser <-->|HTTP: JSON / PNG| API
    API --> Raster
    API --> Thumb
    API --> Tile
    API --> Storage
    Raster --> Processing
    Thumb --> Processing
    Tile --> Processing
    Raster --> Storage
    Thumb --> Storage
    Tile --> Storage
    Processing -->|Read TIFF| FS
    Storage <--> FS
```

### 2.1. Technology stack

| Thành phần | Công nghệ |
| --- | --- |
| Backend language | Python |
| Backend framework | FastAPI |
| Application server | Uvicorn |
| Raster processing | Rasterio (dựa trên GDAL) |
| Pixel processing | NumPy |
| Image processing | Pillow |
| Frontend framework | Vue 3 |
| Frontend build tool | Vite |
| Frontend routing | Vue Router |
| HTTP client | Fetch API hoặc tương đương |
| File storage | Local filesystem |
| Metadata storage | JSON files |
| Cache | Local filesystem + HTTP browser cache |

**Lý do chọn Rasterio thay vì TiTiler:** cần đọc vùng ảnh trực tiếp theo tọa độ pixel, hỗ trợ cả TIFF không có CRS và tự kiểm soát logic render tile. TiTiler hướng tới API phục vụ bản đồ và không cần thiết với phạm vi demo. Không dùng TiTiler hoặc rio-tiler trong phiên bản này.

### 2.2. Backend responsibilities

- **API Layer:** nhận upload, trả metadata, thumbnail và tile, validate đầu vào.
- **Raster Service:** mở TIFF, đọc metadata và lựa chọn band/cách biểu diễn pixel.
- **Thumbnail Service:** tạo ảnh toàn raster ở độ phân giải thấp.
- **Tile Service:** xác định pixel window, đọc vùng dữ liệu cần thiết, render PNG theo output size.
- **Storage & Cache Service:** lưu file gốc, metadata, thumbnail và tile cache; truy xuất theo raster ID.

Các service có thể là Python modules/classes trong cùng một process, không phải các microservice độc lập.

## 3. Yêu cầu frontend

### 3.1. Gallery Page

- Cho phép chọn và upload file có đuôi .tif hoặc .tiff.
- Hiển thị trạng thái upload/xử lý và lỗi nếu file không hợp lệ.
- Hiển thị danh sách raster đã upload; mỗi item gồm thumbnail, tên file, kích thước raster và số band.
- Raster nhiều band hiển thị bằng fallback (chỉ band 1, xem §4.5) có nhãn cảnh báo "Chỉ hiển thị band 1 / N band" ở gallery và trang Detail (CR-03).
- Thumbnail giữ đúng tỷ lệ hình ảnh gốc.
- Không tải trước các tile chi tiết khi mở gallery.
- Không cần bản đồ nền, tọa độ bản đồ hoặc thư viện GIS frontend.

### 3.2. Hover Tile Preview

- Khi con trỏ nằm trên thumbnail, FE tính vị trí pixel tương ứng trên raster gốc.
- Xác định tile chứa pixel đó và đánh dấu vùng tile trên thumbnail.
- Gọi API lấy ảnh preview của tile với output size 128 px.
- Hiển thị ảnh preview trong tooltip/popover cùng tọa độ tile và nút **View** dạng button nổi bật, dễ nhận ra (CR-02).
- Click thẳng vào tile trên thumbnail hoặc vào ảnh preview trong popover cũng mở trang detail của tile đó ở tab mới, giống bấm View (CR-02).
- Tooltip phải cho phép di chuột vào và click View; tránh đóng ngay khi người dùng rời thumbnail để click.
- Delay khoảng 250 ms trước khi tải; không gửi lại request khi con trỏ vẫn nằm trong cùng tile.
- Hủy hoặc bỏ qua request cũ khi người dùng chuyển sang tile mới; không hiển thị kết quả đã lỗi thời.
- Có thể cache kết quả ở trình duyệt.

### 3.3. Tile Detail Page

- Click View (hoặc click tile, CR-02) mở trang/tab mới, ví dụ: `/rasters/{id}/tiles/{x}/{y}`.
- Dùng cùng raster ID và tile coordinates đã preview.
- Gọi chung Tile API với output size 512 px để hiển thị ở độ phân giải gốc (tile biên có thể nhỏ hơn).
- Trang là một khung nhìn (viewport) trên toàn bộ raster ở một mức zoom cố định, tỷ lệ 1:1 với pixel gốc. Các tile được ghép đúng vị trí; khung nhìn ban đầu căn giữa vào tile đã chọn và tile đó được đánh dấu bằng viền (CR-01).
- Chỉ tải các tile giao với khung nhìn, cộng 1 vòng tile xung quanh để tải sẵn. Khi người dùng cuộn (chuột, trackpad, thanh cuộn, bàn phím) hoặc kéo chuột để pan, tải tiếp các tile vừa lọt vào khung nhìn. Không tải toàn bộ raster gốc, không sinh trước toàn bộ tile.
- URL giữ nguyên tile ban đầu khi cuộn. Không zoom nhiều cấp độ.
- Có thể hiển thị tên raster, tọa độ tile, pixel window và thông báo lỗi tải ảnh.

## 4. Raster processing và Tile strategy

### 4.1. Phân biệt khái niệm

| Khái niệm | Ý nghĩa |
| --- | --- |
| TIFF internal tile / block | Cách lưu trữ dữ liệu vật lý bên trong TIFF. Có thể là tiles hoặc strips. |
| Overview | Phiên bản raster có độ phân giải thấp hơn, có thể tồn tại sẵn trong TIFF. |
| Thumbnail | Ảnh PNG thu nhỏ của toàn bộ raster, dùng ở gallery. |
| Application tile | Vùng raster được ứng dụng chia theo pixel coordinates, độc lập với internal tile/block. |
| Web map tile | Tile theo Tile Matrix Set và hệ tọa độ bản đồ. Không sử dụng trong MVP. |

Không giả định TIFF nào cũng có thumbnail hoặc overview. Nếu có overview phù hợp, Rasterio/GDAL có thể tận dụng khi đọc giảm độ phân giải. Nếu không, tạo thumbnail bằng resampling từ raster gốc.

### 4.2. Thông số mặc định

| Tham số | Giá trị |
| --- | --- |
| Source tile size | 512 × 512 pixels trên raster gốc |
| Thumbnail max dimension | 512 px, giữ đúng aspect ratio |
| Tooltip output size | 128 px, tối đa mỗi chiều |
| Detail output size | 512 px, tối đa mỗi chiều |
| Hover delay | 250 ms |
| Output format | PNG |
| Zoom level | Một level cố định; không cần đưa z vào API |

Các giá trị được phép cấu hình thay vì hard-code ở nhiều nơi. Tooltip và Detail **cùng mức z, cùng vùng raster, khác output size**; Detail ghép thêm các tile lân cận cùng mức z (CR-01). Không triển khai nhiều zoom level ở MVP.

### 4.3. Mapping thumbnail → original pixel → tile

Quy ước: x là cột, y là hàng; gốc tọa độ (0, 0) tại góc trên bên trái raster.

Với con trỏ trên phần ảnh thực sự được render (không tính padding/letterbox):

```text
pixelX = floor(mouseX / displayedImageWidth  × rasterWidth)
pixelY = floor(mouseY / displayedImageHeight × rasterHeight)

tileX = floor(pixelX / sourceTileSize)
tileY = floor(pixelY / sourceTileSize)

tileColumns = ceil(rasterWidth  / sourceTileSize)
tileRows    = ceil(rasterHeight / sourceTileSize)
```

Clamp hoặc validate tọa độ để chúng luôn thuộc ảnh gốc. FE cần nhận tile size từ backend để thống nhất cách chia tile.

Ví dụ raster 4096 × 4096 có 8 × 8 application tiles. Tile (4, 2) biểu diễn vùng pixel bắt đầu từ (2048, 1024). Tooltip và Detail đều đọc vùng đó.

### 4.4. Window Reading

```python
from rasterio.windows import Window

col_off = tile_x * tile_size
row_off = tile_y * tile_size

width = min(tile_size, src.width - col_off)
height = min(tile_size, src.height - row_off)

window = Window(col_off, row_off, width, height)
```

- Validate chỉ số tile trước khi tạo window; không chấp nhận tọa độ âm hoặc ngoài raster.
- Dùng Rasterio window reading để chỉ yêu cầu vùng pixel cần xử lý.
- Với preview, có thể đọc/resample window trực tiếp sang output size phù hợp.
- Tile sát biên phải được crop đúng kích thước, giữ tỷ lệ, không kéo giãn hoặc bắt buộc upscale.
- Lưu ý: số byte thực tế được đọc phụ thuộc internal block/strip layout của TIFF. Window reading không đảm bảo chỉ đọc đúng số byte tương ứng window.

### 4.5. Render ảnh PNG

Pipeline chung:

1. Chọn band cần hiển thị.
2. Đọc raster data của toàn ảnh ở độ phân giải giảm (thumbnail) hoặc window (tile).
3. Chuyển các giá trị pixel sang dạng hiển thị được (RGB/RGBA hoặc grayscale).
4. Xử lý NoData/mask/alpha nếu có; giữ nguyên tỷ lệ ảnh.
5. Encode thành PNG và trả về/lưu cache.

Cần đảm bảo thumbnail, tooltip và detail dùng cùng quy tắc chọn band, render, thang giá trị/màu; tránh mỗi tile tự normalize theo min/max riêng làm lệch màu giữa các vùng. Có thể lưu thông tin render vào metadata. Không sửa dữ liệu pixel của TIFF gốc.

**Mặc định render đề xuất cho MVP:** RGB/RGBA chuẩn nếu xác định được từ color interpretation; ảnh một band dùng grayscale; dữ liệu ngoài 8-bit cần stretch/normalize nhất quán theo raster, loại NoData khỏi phép tính. Nếu palette hoặc cấu hình band đặc biệt chưa được hỗ trợ, trả lỗi rõ ràng hoặc có fallback được ghi nhận. Không giả định mọi GeoTIFF nhiều band đều là ảnh RGB; chưa yêu cầu giao diện chọn band, false color hoặc colormap chuyên biệt.

Fallback hiện tại: raster nhiều band không có đủ R/G/B theo color interpretation được hiển thị bằng band 1 dạng grayscale (`render.mode = fallback-gray`); giao diện báo rõ điều này cho người dùng (CR-03).

## 5. API design

Base prefix: `/api`. Các URL bên dưới là contract đề xuất, áp dụng nhất quán giữa FE và BE.

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| POST | /api/rasters | Upload một file TIFF/GeoTIFF qua multipart/form-data, field file |
| GET | /api/rasters | Trả danh sách raster và metadata cần thiết cho gallery |
| GET | /api/rasters/{id} | Trả metadata một raster |
| GET | /api/rasters/{id}/thumbnail.png | Trả thumbnail PNG |
| GET | /api/rasters/{id}/tiles/{x}/{y}.png?size=128 | Trả tile tooltip |
| GET | /api/rasters/{id}/tiles/{x}/{y}.png?size=512 | Trả tile detail |

Tooltip và Detail sử dụng cùng endpoint; tham số size quyết định kích thước ảnh đầu ra. Chỉ chấp nhận các output size được hỗ trợ (mặc định 128 và 512), tránh request kích thước tùy ý quá lớn.

Ví dụ metadata response (các giá trị mang tính minh họa):

```json
{
  "id": "abc123",
  "filename": "satellite.tif",
  "width": 4096,
  "height": 4096,
  "bandCount": 3,
  "dtypes": ["uint16", "uint16", "uint16"],
  "crs": "EPSG:4326",
  "blockShapes": [[256, 256], [256, 256], [256, 256]],
  "overviews": [2, 4, 8],
  "tileSize": 512,
  "tileColumns": 8,
  "tileRows": 8,
  "thumbnailUrl": "/api/rasters/abc123/thumbnail.png"
}
```

CRS có thể là null đối với TIFF thông thường. Backend nên đọc thêm transform, NoData, masks/alpha, scale/offset và color interpretation khi có liên quan đến việc xử lý hoặc hiển thị. Không yêu cầu reprojection.

Response upload trả metadata raster sau khi tạo thumbnail thành công. API ảnh trả Content-Type: image/png. Trả lỗi HTTP phù hợp cho file không hợp lệ, raster không tồn tại, tile tọa độ ngoài phạm vi hoặc output size không được hỗ trợ.

## 6. Storage và caching

### 6.1. Local filesystem

Mỗi raster có một ID duy nhất (ví dụ UUID). File upload gốc được giữ nguyên.

```text
storage/
└── {raster_id}/
    ├── original.tif
    ├── metadata.json
    ├── thumbnail.png
    └── cache/
        └── tiles/
            └── {x}_{y}/
                ├── 128.png
                └── 512.png
```

- Không lưu raster vào SQLite hoặc database.
- Cache key được thể hiện bằng đường dẫn file: raster ID + tile x/y + output size.
- Cache value là nội dung file PNG, không cần key-value store riêng.
- Nếu sau này thêm cấu hình band/render, cần đưa thông tin đó hoặc render version vào cache key.
- Cache hit: trả trực tiếp PNG đã lưu.
- Cache miss: tạo tile on-demand, ghi PNG và trả về.
- Không bắt buộc TTL tự động trong bản demo.
- Khi ghi cache, tránh để concurrent requests đọc file đang ghi dở (ví dụ ghi file tạm rồi atomic rename).

### 6.2. Performance

- Thumbnail được tạo một lần khi upload (eager generation).
- Tile chỉ tạo khi có request (lazy generation).
- Tận dụng overview nếu có.
- Không chuyển toàn bộ TIFF sang PNG fullsize; không sinh trước toàn bộ tile.
- HTTP browser cache: dùng Cache-Control và ETag phù hợp.
- Raster processing là công việc blocking; backend cần tránh block async event loop không cần thiết (ví dụ dùng sync handler hoặc threadpool phù hợp).
- Lưu file gốc bằng luồng/chunk phù hợp; không giữ toàn bộ file upload lớn trong RAM.
- Giới hạn kích thước upload và tài nguyên xử lý có thể cấu hình, xác thực file bằng khả năng mở/đọc của raster driver thay vì chỉ tin phần mở rộng.
- Giới hạn dung lượng upload mặc định 750 MB (CR-02). Giao diện ghi rõ giới hạn cạnh ô chọn file và từ chối file vượt giới hạn ngay trên trình duyệt, trước khi gửi; backend vẫn kiểm tra lại.

## 7. Data flows

### 7.1. Upload

```mermaid
flowchart TD
    A[User uploads TIFF] --> B[Validate and save original]
    B --> C[Extract metadata and render settings]
    C --> D[Generate thumbnail PNG]
    D --> E[Save metadata and thumbnail]
    E --> F[Return metadata / thumbnail URL]
    F --> G[Update gallery]
```

### 7.2. Tile request (tooltip hoặc detail)

```mermaid
flowchart TD
    A[Request raster ID, x, y, size] --> B[Validate request]
    B --> C{Cache hit?}
    C -->|Yes| H[Return PNG]
    C -->|No| D[Calculate pixel window]
    D --> E[Window read and render]
    E --> F[Resample / encode PNG]
    F --> G[Write cache]
    G --> H
```

## 8. Deployment

### Development

- FE: Vue + Vite development server, mặc định port 5173.
- BE: FastAPI + Uvicorn, mặc định port 8000.
- Sử dụng Vite proxy cho /api hoặc cấu hình CORS phù hợp.

### Demo deployment

- Chạy build FE bằng `npm run build` để tạo `frontend/dist/` (HTML, JavaScript, CSS và assets).
- FastAPI có thể serve trực tiếp các static file đã build; API tiếp tục dùng prefix /api.
- Đảm bảo các route SPA (bao gồm detail page mở trực tiếp) được trả về index.html mà không intercept API routes.
- Không cần Node.js server riêng để chạy Vue trong deployment; Vue SPA thực thi trên trình duyệt.
- Sử dụng persistent local filesystem cho file TIFF, metadata, thumbnail và cache.

## 9. Ngoài phạm vi MVP

Không triển khai các thành phần sau trừ khi có yêu cầu bổ sung:

- Database, Redis, external cache store.
- Message queue, background worker, microservices.
- Authentication/Authorization.
- OpenLayers, Leaflet, Web Map Tile Matrix Set hoặc bản đồ nền.
- TiTiler, rio-tiler.
- Multi-level Tile Pyramid, zoom nhiều cấp độ. (Pan ở một mức zoom cố định trong trang Detail được thêm bởi CR-01.)
- Reprojection, geospatial overlay, vector processing.
- Bắt buộc chuyển TIFF/GeoTIFF sang Cloud Optimized GeoTIFF (COG).
- Cloud object storage.
- Chuyển toàn bộ raster sang ảnh PNG fullsize.
- Giao diện cấu hình band, colormap, thống kê hoặc phân tích GIS nâng cao.

## 10. Tiêu chí nghiệm thu

- [ ] Upload thành công TIFF RGB thông thường không có CRS và GeoTIFF hợp lệ có CRS.
- [ ] File TIFF gốc được lưu nguyên vẹn; metadata và thumbnail tồn tại sau khi restart ứng dụng.
- [ ] Gallery hiển thị đúng thumbnail và tỷ lệ ảnh; không tải tile detail trước khi người dùng yêu cầu.
- [ ] Hover đúng vị trí thumbnail truy xuất tile tương ứng; không request thêm khi vẫn ở cùng tile.
- [ ] Tooltip hiển thị đúng ảnh preview (mặc định 128 px) và có thể click View (button nổi bật); click tile trên thumbnail hoặc ảnh preview cũng mở trang detail (CR-02).
- [ ] View mở trang/tab mới, hiển thị cùng vùng raster ở độ phân giải gốc (tối đa 512 px mỗi tile), căn giữa vào tile đã chọn; chỉ tải tile trong khung nhìn (+1 vòng) và tải tiếp khi cuộn/kéo (CR-01).
- [ ] Tile biên được xử lý đúng với raster có width/height không chia hết cho tile size.
- [ ] File một band, dữ liệu 16-bit hoặc có NoData được render theo quy tắc đã chọn hoặc trả lỗi hỗ trợ rõ ràng; không crash.
- [ ] Hai request cùng raster ID, x, y và size tái sử dụng được file cache, không tạo lại tile không cần thiết.
- [ ] Request size/tọa độ tile không hợp lệ và upload file không hợp lệ được xử lý bằng lỗi rõ ràng.
- [ ] FE và BE chạy được ở development; bản build FE có thể được serve từ FastAPI.
- [ ] Có README hướng dẫn cài dependencies, cấu hình, chạy development và build/deploy demo.
- [ ] Có test tối thiểu cho tính tile window, tile biên, upload/metadata, render và cache hit.

## 11. Ghi chú bàn giao

Kiến trúc, stack, phạm vi chính, chiến lược cache, tile level và output size ở trên là các quyết định đã thống nhất. Các chi tiết như band/render fallback, HTTP status cụ thể, giới hạn upload, cấu hình proxy, cơ chế atomic write và test là đề xuất kỹ thuật để người triển khai hoàn thiện MVP an toàn và nhất quán; không yêu cầu mở rộng phạm vi sang một GIS tile server hoàn chỉnh.

Ưu tiên giải pháp đơn giản, dễ đọc và dễ chạy local. Không cần tối ưu hoặc bổ sung hạ tầng vượt ra ngoài nhu cầu demo.

## 12. Lịch sử thay đổi

| CR | Ngày | Nội dung | Mục bị ảnh hưởng |
| --- | --- | --- | --- |
| CR-01 | 2026-12-28 | Trang Detail thành khung nhìn trên toàn raster ở tỷ lệ 1:1: căn giữa và đánh dấu tile đã chọn, chỉ tải tile trong khung nhìn + 1 vòng, tải tiếp khi cuộn/kéo chuột, URL giữ nguyên. Một mức zoom; không đổi Backend/API. | §1, §3.3, §4.2, §9, §10 |
| CR-02 | 2026-12-28 | Giới hạn upload mặc định 750 MB, ghi rõ trên UI và kiểm tra ngay trên trình duyệt trước khi gửi. Nút View dạng button nổi bật. Click tile trên thumbnail hoặc ảnh preview mở trang detail như View. | §3.2, §3.3, §6.2, §10 |
| CR-03 | 2026-12-28 | Nhãn cảnh báo "Chỉ hiển thị band 1 / N band" cho raster `fallback-gray` ở gallery và trang Detail. Không đổi quy tắc render, Backend hay API. | §3.1, §4.5 |
