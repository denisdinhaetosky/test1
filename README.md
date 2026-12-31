# Map Viewer và Raster Viewer

Ứng dụng web gồm hai phần độc lập:

- **Map Viewer** (trang chủ `/`): bản đồ MapLibre với basemap OpenFreeMap. Upload GeoTIFF có định vị (hiển thị đúng vị trí bằng tile XYZ 256 px sinh theo yêu cầu) và GeoJSON; quản lý layer (thứ tự, ẩn/hiện, độ đục, zoom tới, gỡ); chọn vùng và tính NDVI trong vùng (tab **Phân tích**); kết quả hiện trên bản đồ thành layer tô màu theo giá trị, click xem giá trị từng pixel.
- **Raster Viewer** (`/raster-viewer`, bản đầu tiên của dự án): upload TIFF/GeoTIFF, xem trước từng tile 128 px bằng cách di chuột lên thumbnail, và xem chi tiết tile ở độ phân giải gốc. Không phụ thuộc vào định vị, nên xem được cả TIFF không có CRS.

- Yêu cầu: [specs/raster-viewer-spec.md](specs/raster-viewer-spec.md) (Raster Viewer), [specs/map-viewer-upgrade-spec.md](specs/map-viewer-upgrade-spec.md) (Map Viewer), [specs/region-index-analysis-spec.md](specs/region-index-analysis-spec.md) (chọn vùng và NDVI)
- API: [docs/api-contract.md](docs/api-contract.md)
- Kế hoạch và kết quả nghiệm thu: [tasks/README.md](tasks/README.md)

## Cách hoạt động

```text
Trình duyệt (Vue 3 + Vite + Tailwind + MapLibre)  ──/api──▶  FastAPI + Rasterio + rio-tiler  ──▶  storage/ (đĩa cục bộ)
        └── tile basemap ──▶ OpenFreeMap (bên thứ ba, trực tiếp từ trình duyệt)
```

Hai loại tile độc lập, có cache riêng:

| | Raster Viewer (`/raster-viewer`) | Map Viewer (`/`) |
|---|---|---|
| Lưới tile | Lưới pixel của raster, `TILE_SIZE` = 512 px gốc | Lưới XYZ `WebMercatorQuad`, 256 px |
| API | `/api/rasters/{id}/tiles/{x}/{y}.png?size=128\|512` | `/api/rasters/{id}/map-tiles/{z}/{x}/{y}.png?v=…` |
| Điều kiện | Mọi TIFF render được | Raster có CRS + affine transform và reproject được (`mapDisplayable`) |
| Cache | `storage/{id}/cache/tiles/` | `storage/{id}/cache/map-tiles/` |

### Map Viewer

1. **Upload:** panel bên trái nhận `.tif/.tiff` (tối đa 5 GB) và `.geojson/.json` (tối đa 50 MB), có thanh tiến độ và nút Hủy. Dữ liệu đúng loại và đủ điều kiện được thêm lên bản đồ và zoom tới ngay.
2. **Dataset đã lưu:** danh sách raster và vector, mới nhất trước. Mở trang không tự thêm layer nào. Raster không hiển thị được trên bản đồ (không CRS, GCP, qua kinh tuyến 180°, ngoài vĩ độ ±85,05°…) có nút tắt và lý do.
3. **Layer:** layer mới nằm trên cùng; Lên/Xuống đổi thứ tự vẽ giữa raster và vector, bản đồ nền luôn ở dưới. Gỡ layer không xóa dataset. Layer chỉ tồn tại trong phiên: tải lại trang thì danh sách layer trống.
4. **Tile bản đồ:** rio-tiler chỉ đọc và reproject vùng của tile; màu lấy từ cùng quy tắc render và stretch P2–P98 của thumbnail, nên tile liền nhau không lệch màu và khớp với Raster Viewer. Vùng ngoài raster, NoData và alpha trong suốt. URL tile có `?v=r{render.version}-m{MAP_RENDER_VERSION}`: đúng version thì trình duyệt cache `immutable`.
5. **Overview ngoài:** raster chưa có overview và cạnh dài hơn 1024 px được tạo `original.tif.ovr` khi upload (file gốc không đổi), để tile zoom thấp không phải đọc cả file.
6. **Bản đồ nền:** ô "Bản đồ nền" ở cuối mục Layer đổi giữa basemap vector, raster và "Không nền" mà không mất layer (xem mục Basemap).
7. **Cài đặt (CR-11):** nút bánh răng ở đầu panel, trước nút đổi theme. Hiện có một mục "Chuyển vị trí": **Chuyển ngay** (mặc định, bản đồ tới nơi mới ngay) hoặc **Bay** (hiệu ứng thu nhỏ rồi phóng tới, đi xa có thể mất vài giây). Lựa chọn áp cho cả năm chỗ phóng tới (Zoom tới layer, sau khi thêm dataset, sau khi upload, nút phóng tới raster của tab Phân tích, phóng tới vùng/feature), nhớ trong trình duyệt (`localStorage` khóa `mapViewer.cameraMotion`); giá trị lạ hoặc storage bị chặn thì dùng "Chuyển ngay". Khung nhìn (padding, zoom tối đa) không đổi theo lựa chọn. Trình duyệt bật "giảm chuyển động" thì "Bay" cũng chuyển ngay.
8. **Style raster và stretch:** mở dòng layer raster để đổi Mode (RGB, Gray, Gray đảo ngược, Palette, Color ramp), band, ramp và **Stretch**. Stretch là cách kéo giãn giá trị pixel về màu hiển thị: giá trị từ Min trở xuống là đen, từ Max trở lên là trắng (hoặc màu cuối của ramp), ở giữa chia đều. Câu mô tả dưới ô Stretch giải thích preset đang chọn:
   - **Mặc định:** khoảng tính lúc upload (bỏ 2% pixel tối nhất và 2% sáng nhất của từng band; ảnh 8-bit giữ nguyên giá trị gốc). Chỉ có khi mode và band đang là của lúc upload.
   - **Min–Max:** từ giá trị nhỏ nhất đến lớn nhất; vài pixel quá sáng hoặc quá tối có thể làm ảnh nhạt.
   - **P2–98:** bỏ 2% pixel tối nhất và 2% sáng nhất.
   - **Mean ± 2σ:** trung bình cộng và trừ hai độ lệch chuẩn.
   - **Tùy chỉnh:** chỉ hiện khi bạn đã kéo thanh trượt hoặc gõ số. "Không stretch" đang tạm ẩn.
9. **Stretch theo từng band (CR-11):** ở mode RGB mỗi kênh (R, G, B) có khoảng Min–Max riêng. Hàng "Chỉnh" chọn kênh đang chỉnh (histogram, thanh trượt và ô số là của kênh đó); chọn một preset thì cả ba kênh được đặt lại theo thống kê của band mình, kéo tay chỉ đổi kênh đang chọn và preset thành "Tùy chỉnh". Thống kê lấy riêng từng band (một request mỗi band, server cache), nên màu ảnh RGB có thể khác bản trước CR-11 (trước đây ba band dùng chung một khoảng); khớp với "Mặc định" lúc upload. Chỉ các mode một band không có hàng "Chỉnh".

### Chọn vùng và tính NDVI (tab Phân tích)

1. **Vùng:** mở tab **Phân tích**, toolbar vẽ hiện ở mép phải bản đồ (dưới nút zoom). Vẽ **hình chữ nhật** (bấm hai góc) hoặc **polygon** (bấm từng đỉnh; kết thúc bằng Enter, bấm đúp hoặc bấm lại đỉnh đầu; Esc huỷ). Nút sửa cho kéo đỉnh, nút thùng rác xoá vùng đang chọn. Vẽ được nhiều vùng; mỗi lần tính dùng một vùng chọn trong danh sách. Polygon tự cắt bị từ chối khi vẽ.
2. **Hoặc feature của vector:** chọn nguồn "Feature của vector", chọn layer GeoJSON đang hiện có Polygon/MultiPolygon, rồi chọn feature trong danh sách (tối đa 1 000 mục; nhiều hơn thì nhập `fid`) hoặc bấm "Chọn trên bản đồ" rồi click polygon. Server tính trên **hình học gốc đã lưu** theo `fid`, không dùng hình học đã cắt theo tile của bản đồ.
3. **Raster:** chỉ raster đang có trên bản đồ, hiển thị được và có từ 2 band. Khi đã chọn vùng, danh sách chỉ còn raster có khung bao giao với vùng (phủ nhiều nhất trước, phủ một phần ghi "(phủ ≈ x %)"); chọn vùng ở nơi khác thì raster tự chuyển và có thông báo.
4. **Band Red/NIR:** điền sẵn chỉ khi file đủ thông tin (kiểu màu của band, tên band `red`/`nir`…, hoặc bước sóng). Không đủ thông tin thì để trống, người dùng tự chọn; ứng dụng không đoán theo thứ tự band của cảm biến.
5. **Scale/offset:** giá trị thật = raw × scale + offset. Mặc định lấy từ tag của file (GDAL `scale`/`offset`; file không có tag thì 1 và 0). Nếu file thiếu tag mà dữ liệu là số nguyên đã nhân hệ số (ví dụ reflectance × 10 000), mở "Scale/offset" → "Ghi đè" và nhập giá trị cho từng band; giá trị nhập **thay** giá trị của file, không nhân thêm. Kết quả ghi rõ scale/offset đã dùng và nguồn ("từ file" hoặc "ghi đè").
6. **Kết quả:** tính từ giá trị gốc của file (không từ ảnh hiển thị), bỏ NoData và pixel có NIR + Red = 0. Hiện Mean, Median, Min, Max, Std, P10, P90, số pixel hợp lệ, diện tích, histogram và tỷ lệ theo ngưỡng NDVI tham khảo. Vùng chỉ nằm một phần trong raster có cảnh báo "Chỉ ≈ x % diện tích vùng nằm trong raster". Vùng lớn hơn `MAX_ANALYSIS_PIXELS` được đọc thu nhỏ và có nhãn "Ước lượng".
7. **Đã cũ:** đổi raster, band, scale/offset hoặc vùng thì kết quả mờ biểu đồ và có nhãn "Đã cũ"; ứng dụng không tự tính lại, bấm **Tính lại NDVI**.
8. Vùng vẽ và kết quả chỉ tồn tại trong phiên: tải lại trang là mất. Lưu vùng thành Dataset chưa có (hoãn sang CR sau).

### Layer kết quả (CR-10)

Mỗi lần **Tính NDVI** thành công, bản đồ tự có một layer kết quả tên "NDVI · {vùng} · {raster}" nằm trên các layer khác (dưới vùng vẽ), không cần bấm thêm nút nào.

1. **Hiển thị:** vùng đã tính được chia theo giá trị NDVI thành 20 dải đều 0,1 từ −1 đến 1; mỗi dải là một polygon (gộp các pixel liền nhau cùng dải, giữ lỗ và MultiPolygon) tô theo dải màu, mặc định RdYlGn (đỏ yếu, xanh mạnh). Pixel NoData và pixel NIR + Red = 0 không được tô. Viền vùng đã tính là hai nét (trắng dưới, tối trên) để thấy trên mọi nền. Giá trị ngoài −1…1 (thường do scale sai) dồn vào dải đầu hoặc dải cuối và có cảnh báo.
2. **Dòng layer:** ô màu là gradient của dải màu đang chọn; dòng phụ "Kết quả NDVI · mean 0,54". Bật/tắt, độ mờ, thứ tự, phóng tới và gỡ như layer vector thường. Mở rộng dòng có: Opacity, khối **Kết quả** (chú giải 20 ô, mỗi ô một dải 0,1, rồi Mean, Median, Min, Max, số pixel, tỷ lệ theo lớp, cảnh báo) và khối **Style**.
3. **Style:** **Dải màu** (các ramp của server) và **Tô vùng** (độ đục vùng tô, mặc định 80 %); không có ô chọn một màu. Đổi chỉ đổi cách hiển thị, không tính lại và không gọi API. **Khôi phục mặc định** trả về RdYlGn và 80 %.
4. **Click xem giá trị pixel:** click một điểm trên layer kết quả (khi không bật công cụ vẽ hay chọn feature) mở popup: giá trị NDVI của pixel dưới điểm click, đọc lại từ file gốc (cùng band, scale/offset như lúc tính), ô màu và dải của nó ("dải 0,5 đến 0,6"), rồi số liệu của vùng. Pixel không có dữ liệu, điểm ngoài raster và lỗi đọc đều có câu riêng (lỗi có nút Thử lại). Nhiều layer chồng nhau thì popup liệt kê từng layer. Đóng bằng ×, Esc, click chỗ trống, bật công cụ vẽ/chọn feature hoặc đổi basemap.
5. **Tính lại:** cùng raster và cùng vùng (kể cả khi đã kéo hay sửa vùng, hoặc đổi band, scale/offset) thì thay kết quả của layer đã có (giữ thứ tự, hiện/ẩn, độ mờ, dải màu, độ đục, tên); vùng khác hoặc raster khác thì thêm layer mới. Muốn giữ cả hai kết quả của cùng một vùng và raster thì không có cách nào sau CR-13. Lỗi hoặc huỷ không tạo layer. Layer kết quả không có trong danh sách chọn feature.
6. API: `POST /api/rasters/{id}/analysis/index` trả thêm `region.geometry` và `zones`; `POST /api/rasters/{id}/analysis/index/pixel` trả giá trị một pixel (xem [docs/api-contract.md](docs/api-contract.md)). Đặc tả: [specs/analysis-result-layer-spec.md](specs/analysis-result-layer-spec.md).

### Raster Viewer
1. **Upload:** backend lưu file gốc, đọc metadata, tạo thumbnail (cạnh dài nhất 512 px) và tính thang giá trị hiển thị (stretch P2–P98 từng band).
2. **Gallery:** hiển thị thumbnail. Di chuột lên thumbnail thì ảnh preview 128 px của tile dưới con trỏ hiện trong popover. Click vào tile trên thumbnail, click ảnh preview hoặc bấm nút **View** đều mở trang chi tiết của tile đó ở tab mới.
3. **View:** mở tab mới `/raster-viewer/rasters/{id}/tiles/{x}/{y}` (URL cũ `/rasters/{id}/tiles/{x}/{y}` tự chuyển hướng sang URL mới). Trang này là khung nhìn trên **toàn bộ raster ở tỷ lệ 1:1**: tile đã chọn nằm giữa và có viền vàng. Chỉ các tile trong khung nhìn (cộng 1 vòng xung quanh) được tải; cuộn, kéo chuột hoặc dùng phím mũi tên thì các tile mới lọt vào khung nhìn được tải tiếp.
4. **Tile:** backend đọc đúng cửa sổ pixel của tile từ file gốc, render PNG và lưu cache trên đĩa. Không bao giờ chuyển cả raster sang ảnh lớn.

## Cấu trúc thư mục

```text
backend/    FastAPI + Rasterio (app/, tests/, scripts/make_samples.py)
frontend/   Vue 3 + TypeScript + Vite + Tailwind CSS v4
docs/       API contract
specs/      Yêu cầu và kiến trúc
tasks/      Kế hoạch, tiến độ và kết quả test của từng task
storage/    Dữ liệu chạy thật (file gốc, metadata, thumbnail, cache); không commit
Dockerfile, compose.yaml
```

Mỗi raster nằm trong `storage/{id}/`:

```text
original.tif                 file gốc, không bao giờ bị sửa
original.tif.ovr             overview ngoài (chỉ khi upload raster lớn chưa có overview)
metadata.json
thumbnail.png
cache/tiles/v{renderVersion}/{x}_{y}/{size}.png          tile Raster Viewer
cache/map-tiles/r{render}-m{mapRender}/{z}/{x}/{y}.png   tile Map Viewer
```

Vector nằm trong `storage/vectors/{id}/`: `original.geojson` (file gốc), `data.geojson` (bản đã chuẩn hóa, là thứ bản đồ tải) và `metadata.json`.

## Yêu cầu

- Docker Desktop (đang chạy).
- Node.js LTS (chỉ cần khi chạy frontend trên máy host hoặc chạy test frontend).

## Chạy demo (một lệnh)

Một image duy nhất: FastAPI phục vụ cả API lẫn bản build của frontend.

```bash
docker compose --profile demo up --build demo
```

Mở http://localhost:8000 (Map Viewer; Raster Viewer ở http://localhost:8000/raster-viewer). Container có healthcheck gọi `GET /api/health`; kiểm tra bằng `docker compose --profile demo ps` (trạng thái `healthy`).

Danh mục basemap có sẵn trong giao diện (xem mục Basemap). Muốn thêm một nền cấu hình riêng (và làm nó mặc định), đặt biến `VITE_BASEMAP_STYLE_URL` rồi build lại (`VITE_BASEMAP_STYLE_URL=https://… docker compose --profile demo up --build demo`).

Dừng demo: `docker compose --profile demo down`. Dữ liệu nằm trong `./storage` nên vẫn còn khi dừng hoặc khởi động lại container.

Bản demo và backend development cùng dùng cổng 8000: dừng cái này trước khi chạy cái kia (`docker compose stop backend` hoặc `docker compose --profile demo down`).

## Chạy development

### Cách 1: tất cả trong Docker (khuyến nghị)

Backend và frontend đều chạy trong Docker và tự reload khi sửa code. Không cần cài Node.js trên máy.

```bash
docker compose up --build backend frontend
```

- Frontend: http://localhost:5173 (Vite proxy `/api` sang container `backend`).
- Backend: http://localhost:8000.
- `node_modules` của frontend nằm trong container, không dùng chung với `frontend/node_modules` trên máy host.
- Sau khi đổi `package.json` hoặc `package-lock.json`, build lại và tạo mới `node_modules` trong container: `docker compose up --build --renew-anon-volumes frontend`.
- Dừng: `docker compose down`.

### Cách 2: frontend chạy trên máy host

Backend chạy trong Docker; frontend chạy bằng Node.js trên máy host.

```bash
# Backend → http://localhost:8000
docker compose up backend

# Frontend → http://localhost:5173 (proxy /api sang backend)
cd frontend
npm install
npm run dev
```

Chỉ cài và chạy `npm` trong một môi trường (PowerShell **hoặc** WSL). `node_modules` có thư viện native riêng cho từng hệ điều hành, cài ở Windows rồi chạy trong WSL (hoặc ngược lại) sẽ lỗi `Cannot find native binding`.

Hai cách cùng dùng cổng 5173: dừng cái này trước khi chạy cái kia (`docker compose stop frontend`).

### Chạy backend không cần Docker

Cần Python có sẵn wheel của `rasterio` (khuyến nghị 3.13).

```bash
python -m venv .venv
.venv/Scripts/activate            # Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements-dev.txt
cd backend
STORAGE_DIR=../storage uvicorn app.main:app --reload    # PowerShell: $env:STORAGE_DIR="../storage"
```

## Chạy test

```bash
docker compose run --rm backend pytest -q     # backend
cd frontend && npm run test                   # frontend (Vitest)
```

Giao diện được kiểm tra thủ công theo checklist trong từng task ở `tasks/fe/` (không có test E2E tự động trong repo).

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `STORAGE_DIR` | `./storage` | Thư mục lưu dữ liệu |
| `TILE_SIZE` | `512` | Cạnh của một tile, tính bằng pixel của raster gốc |
| `THUMBNAIL_MAX_SIZE` | `512` | Cạnh dài nhất của thumbnail (px) |
| `TILE_OUTPUT_SIZES` | `128,512` | Các kích thước ảnh tile được phép yêu cầu (`size=`) |
| `MAX_UPLOAD_BYTES` | `5368709120` (5 GB) | Dung lượng raster upload tối đa. Frontend ghi cứng cùng giá trị trong `frontend/src/lib/config.ts` (`MAX_UPLOAD_BYTES`, `MAX_VECTOR_UPLOAD_BYTES`) để chặn file quá lớn ngay trước khi gửi: nếu đổi biến này thì sửa cả hằng số đó, nếu không backend vẫn từ chối nhưng chỉ sau khi nhận hết file |
| `MAX_RASTER_DIMENSION` | `0` | Số pixel tối đa mỗi chiều của raster; `0` = không giới hạn |
| `MAP_MAX_ZOOM` | `22` | Zoom tối đa của tile bản đồ (API trả 404 `TILE_OUT_OF_RANGE` ngoài `0..MAP_MAX_ZOOM`). `map.maxZoom` của từng raster được lưu lúc upload hoặc lúc tính bù, nên đổi biến này chỉ có hiệu lực với raster upload sau đó; muốn áp dụng cho raster cũ thì xóa field `mapDisplayable` trong `metadata.json` của raster (backend sẽ tính lại) hoặc upload lại |
| `MAX_VECTOR_BYTES` | `52428800` (50 MB) | Dung lượng GeoJSON tối đa |
| `MAX_VECTOR_FEATURES` | `100000` | Số feature tối đa của một GeoJSON |
| `MAX_VECTOR_POSITIONS` | `1000000` | Số tọa độ tối đa của một GeoJSON |
| `MAX_ANALYSIS_PIXELS` | `25000000` | Số pixel tối đa đọc cho một lần tính NDVI; vùng lớn hơn được đọc thu nhỏ và kết quả ghi "Ước lượng" |
| `MAX_ANALYSIS_VERTICES` | `100000` | Số đỉnh tối đa của vùng gửi lên để tính |
| `MAX_ZONE_PIXELS` | `1000000` | Số pixel tối đa của lưới dùng để lập polygon theo dải trong layer kết quả; lưới lớn hơn được lấy mẫu thưa và kết quả ghi "Ước lượng" (số liệu thống kê của vùng không đổi) |
| `MAX_ZONE_VERTICES` | `150000` | Số đỉnh tối đa của mọi polygon theo dải; vượt thì lưới được làm thô thêm gấp đôi cho tới khi vừa |
| `VITE_BASEMAP_STYLE_URL` | trống | **Lúc build frontend** (không phải lúc chạy): URL style MapLibre của mục "Nền cấu hình". Có giá trị thì mục này đứng đầu danh sách và là nền mặc định; trống thì mặc định là OpenFreeMap Positron. Đổi thì build lại. Với Docker demo là build arg cùng tên |
| `FRONTEND_DIST_DIR` | trống | Thư mục bản build frontend. Có giá trị (và có `index.html`) thì FastAPI phục vụ frontend. Image demo đã đặt sẵn |

Trang detail hiển thị ở tỷ lệ 1:1 chỉ khi `TILE_SIZE` có trong `TILE_OUTPUT_SIZES` (mặc định 512). Nếu đặt `TILE_SIZE` lớn hơn kích thước tile lớn nhất, mỗi tile bị thu nhỏ và mất chi tiết, dù vị trí các tile vẫn khớp nhau.

## File mẫu

Sinh file mẫu tổng hợp vào `storage/samples/`:

```bash
docker compose run --rm backend python scripts/make_samples.py
```

- Raster: RGB không CRS, RGB có overview, uint16 có NoData, file khoảng 100 MB, file hỏng, và **GeoTIFF EPSG:3857** (`geotiff_rgb_3857_1024.tif`).
- NDVI (CR-09): `geotiff_4band_ndvi_known.tif` (4 band tên blue/green/red/nir, các khối có NDVI biết trước, một khối NoData), `geotiff_4band_scaled.tif` (cùng NDVI khi áp scale 0,0001 và offset −0,1 của file đúng một lần), `geotiff_4band_no_names.tif` (không tên band: không có gợi ý), `geotiff_4band_ndvi_gradient.tif` (CR-10: cùng vị trí và kích thước với file `known`, NDVI tăng mượt từ −0,3 góc trên trái đến 0,9 góc dưới phải, một ô NoData 40×40 pixel ở cột 150–189, hàng 80–119; cho nhiều dải 0,1 trong một vùng), `vector_fields_polygons.geojson` (7 polygon trên các khối: `id` gốc trùng, chuỗi, thiếu; polygon có lỗ; MultiPolygon; khối chỉ có NoData). NDVI mong đợi theo `fid` ghi trong `backend/scripts/make_samples.py`.
- GeoJSON: `vector_mixed.geojson` (point, line, polygon và các kiểu Multi), `vector_polygon_legacy_crs84.geojson`, và các file lỗi (JSON cắt cụt, `GeometryCollection`, rỗng, CRS EPSG:3857, tọa độ UTM không có `crs`).
- Mỗi tile 512 px của file mẫu RGB có màu riêng và viền tối 3 px ở cạnh trên/trái, để dễ kiểm tra vị trí tile.

Bounds WGS84 đã biết (tính độc lập bằng `rasterio.warp.transform_bounds`), dùng để kiểm tra overlay nằm đúng chỗ:

| File | CRS | [west, south, east, north] |
|---|---|---|
| `geotiff_rgb_3857_1024.tif` | EPSG:3857 | [105.6419, 21.0641, 105.8259, 21.2357] (Hà Nội) |
| `geotiff_rgb_2048_overviews.tif` | EPSG:4326 | [103.6, 1.2652, 103.8048, 1.47] (Singapore) |
| `geotiff_uint16_nodata_2048x1536.tif` | EPSG:32648 | [105.0, 13.4295, 105.1893, 13.5685] (Campuchia) |
| `vector_mixed.geojson` | WGS84 | [103.6, 1.36, 105.8, 21.3] |

## Basemap

Người dùng chọn bản đồ nền ở ô **Bản đồ nền** (cuối mục Layer, trong sidebar). Đổi nền không làm mất layer: thứ tự, ẩn/hiện và độ đục được giữ, bản đồ nền luôn nằm dưới mọi layer, và vị trí bản đồ không đổi. Ô chọn và upload vẫn dùng được trong lúc nền đang tải.

| Nền | Loại | Nguồn |
|---|---|---|
| Nền cấu hình | vector | `VITE_BASEMAP_STYLE_URL`. Chỉ có khi biến này được đặt; khi đó là nền mặc định |
| Positron (sáng) | vector | OpenFreeMap. Mặc định khi không đặt biến |
| Liberty, Bright, Dark (tối) | vector | OpenFreeMap |
| OpenStreetMap | raster | `tile.openstreetmap.org`, 256 px, tối đa zoom 19 (zoom sâu hơn thì phóng tile có sẵn, không request thêm) |
| Không nền | — | Nền xám `#f3f4f6`, không request ra ngoài |

- **Ghi nhớ:** lựa chọn được lưu trong `localStorage` của trình duyệt (key `mapViewer.basemap`) và khôi phục khi tải lại trang. Id không còn trong danh mục hoặc `localStorage` bị chặn thì dùng nền mặc định, không báo lỗi. Hai tab không đồng bộ với nhau: tab chọn sau cùng thắng khi tải lại.
- **Style không tải được** (lỗi hoặc quá 15 giây, kể cả lúc mở trang): bản đồ tự chuyển sang "Không nền" để layer vẫn hiện, và có thông báo nêu tên nền lỗi. Lựa chọn tự động này không được lưu, nên lần tải trang sau thử lại nền người dùng đã chọn. Không tự quay về nền trước đó.
- **Tile nền lỗi** (mất mạng, bị chặn): giữ nguyên nền, chỉ hiện thông báo "Kiểm tra kết nối mạng".
- **Ghi công** (OpenFreeMap, OpenMapTiles, OpenStreetMap) luôn hiển thị đầy đủ, đổi theo nền đang chọn.
- Danh mục cố định trong `frontend/src/lib/basemaps.ts`; người dùng không nhập được URL nền tuỳ ý. Không đưa vào Esri World Imagery và EOX Sentinel-2 vì dùng thương mại cần license trả phí.

**Quyền riêng tư và điều khoản.** Mọi nền công khai được tải **trực tiếp từ trình duyệt** tới nhà cung cấp (`tiles.openfreemap.org`, `tile.openstreetmap.org`), nên cần internet, và bên thứ ba thấy vùng bản đồ đang xem và địa chỉ IP của người dùng. Không dùng dữ liệu nhạy cảm với các nền công khai. OpenStreetMap Standard chỉ dùng cho demo: chính sách tile của OSM cho phép xem tương tác từ trình duyệt nhưng cấm prefetch/offline, không có SLA và có thể chặn không báo trước. Khi triển khai cho khách hàng, tự host style và tile rồi đặt `VITE_BASEMAP_STYLE_URL`. Lưu ý: mục "Nền cấu hình" chỉ thêm một nền và làm nó mặc định; các nền công khai khác vẫn nằm trong danh sách và người dùng vẫn chọn được.

## Giới hạn đã biết

- Gallery chỉ hỗ trợ hover bằng chuột (chưa hỗ trợ bàn phím hoặc cảm ứng). Trang detail cuộn được bằng bàn phím khi khung nhìn có focus.
- Trang detail chỉ có một mức zoom 1:1. Không xem toàn cảnh ảnh lớn trong viewer (dùng thumbnail ở gallery). Màn hình độ phân giải cao trông hơi mềm vì một pixel gốc được vẽ bằng một điểm CSS.
- Không có API xoá hay đổi tên raster. Muốn xoá, dừng ứng dụng và xoá thư mục `storage/{id}/` tương ứng.
- Upload và tạo thumbnail chạy đồng bộ: file lớn không có overview sẽ xử lý chậm. Giao diện từ chối ngay file lớn hơn giới hạn (5 GB cho raster, 50 MB cho GeoJSON) trước khi gửi; nếu request vượt giới hạn mà không đi qua giao diện, backend nhận hết file rồi mới trả lỗi 413. Khi upload một raster, ổ đĩa tạm thời cần khoảng 2 lần dung lượng file, cộng file `.ovr`. Ví dụ đo trên máy cục bộ (Docker): raster 12 000 × 12 000 (432 MB, chưa có overview) upload và xử lý xong trong 8 giây.
- TIFF dạng strip lớn đọc từng tile chậm; lần đầu mở trang detail, backend phải render khoảng 20–30 tile chưa có cache.
- Không có xác thực hay phân quyền.
- Cache tile trên đĩa không có TTL và không giới hạn dung lượng (không tự xoá). Raster legacy: trình duyệt cache ảnh 1 ngày (`Cache-Control: max-age=86400`). Tile bản đồ: `immutable` khi URL có đúng `?v=`.
- Cache tile bản đồ nhận `z` tới `MAP_MAX_ZOOM` (22): các request tự động trong vùng của một raster có thể làm đầy đĩa. Dọn bằng cách xóa thư mục `cache/map-tiles/` (xem mục Rollback).
- Thang giá trị P2–P98 là xấp xỉ, tính trên thumbnail chứ không phải toàn bộ pixel.
- Raster có nhiều band không có thông tin R/G/B được hiển thị bằng band 1 ở dạng xám (`fallback-gray`); giao diện hiện nhãn "Chỉ hiển thị band 1 / N band". Chưa có cách chọn band khác.
- Alpha chỉ được dùng làm mặt nạ: pixel có alpha = 0 trong suốt, mọi pixel khác hiển thị đục hoàn toàn. Alpha bán trong suốt (giá trị 1–254) không được giữ lại. Ảnh vệ tinh thường chỉ dùng alpha 0/255 nên giới hạn này ít gặp.

### Giới hạn riêng của Map Viewer

- Raster lên được bản đồ khi có CRS và affine transform và reproject được. Không hỗ trợ: raster chỉ có GCP/RPC, dữ liệu vắt qua kinh tuyến 180°, dữ liệu nằm hoàn toàn ngoài vĩ độ ±85,051129°. Raster dùng kinh độ 0–360 (ví dụ 190–200°) nhận mã `CROSSES_ANTIMERIDIAN` dù không cắt kinh tuyến 180°; chỉ mã lý do gây hiểu nhầm.
- GeoJSON: không hỗ trợ `GeometryCollection`; CRS khác WGS84 bị từ chối; không phát hiện được file bị đảo lon/lat khi kinh độ nằm trong ±90 (hiển thị sai vị trí mà không báo lỗi); không xử lý dữ liệu vắt qua kinh tuyến 180°.
- Overlay vẽ trên toàn bộ basemap, kể cả nhãn, nên raster đục che nhãn.
- Hủy upload ở giai đoạn "Đang xử lý" chỉ ngắt phía trình duyệt: server có thể xử lý xong và dataset vẫn xuất hiện (danh sách được làm mới một lần lúc hủy, nên có thể phải tải lại trang để thấy).
- Layer không được lưu: tải lại trang thì map chỉ còn basemap.
- Hai tab trình duyệt chọn hai nền khác nhau: không đồng bộ, tab ghi sau thắng khi tải lại (CR-05, kịch bản K11).
- Đổi nền tải lại tile và GeoJSON của các layer (style mới thay style cũ). Tile bản đồ có `immutable` nên thường lấy từ cache trình duyệt; GeoJSON lớn được tải lại.
- Bảng màu vector chỉ có 6 màu cố định, không đổi theo nền. Đã xem màu đỏ (màu đầu bảng) trên Dark và OpenStreetMap: nhìn rõ; 5 màu còn lại chưa xem trên hai nền này.
- OpenStreetMap có thể chậm hoặc chặn tile không báo trước; khi đó chỉ nền lỗi, layer không bị ảnh hưởng.
- Legacy có thể chậm hơn khi map đang tải nhiều tile.
- Một raster đã ở EPSG:3857 được đọc bằng `nearest` khi zoom thấp hơn zoom gốc trên 5 mức (xem mục hiệu năng); raster ở CRS khác không bị ảnh hưởng.
- Chưa kiểm tra trên màn hình HiDPI, và chưa kiểm tra trình đọc màn hình thật.

- Tile bản đồ có `min`/`max` theo từng band (URL `min=a,b,c&max=x,y,z`) là URL mới; trình duyệt còn tile cũ (một khoảng chung) chỉ cho URL không có `min`/`max`, nên chỉ thấy tile cũ trong lúc chờ thống kê của style vừa đổi.
- Dòng "Diện tích tính" lấy số pixel hợp lệ từ server; layer kết quả chỉ tồn tại trong phiên nên không có kết quả cũ thiếu số pixel bị bỏ qua.

### Giới hạn riêng của chọn vùng và NDVI

- Vẽ vùng cần chuột (hoặc thiết bị trỏ); mọi thao tác khác của tab Phân tích dùng được bằng bàn phím. Không có Backspace để bỏ đỉnh vừa vẽ: Esc rồi vẽ lại, hoặc sửa đỉnh sau.
- Polygon đang vẽ dở bị huỷ khi đổi basemap (có thông báo); vùng đã vẽ xong được giữ.
- Vùng vẽ và kết quả chỉ trong phiên; chưa lưu được vùng thành Dataset. Mỗi lần tính một vùng; chưa có thống kê hàng loạt theo feature hay xuất CSV.
- Chỉ có NDVI. Ngưỡng phân lớp (Nước < 0, Đất trống 0–0,2, Thưa 0,2–0,5, Dày ≥ 0,5) chỉ để tham khảo, không chỉnh được.
- Polygon trong dataset vector không được kiểm tra tự cắt (chỉ vùng vẽ được kiểm tra); polygon tự cắt có thể cho số pixel không như mong đợi.
- Danh sách raster theo vùng chỉ so khung bao: vùng nằm trong khung bao nhưng ngoài dữ liệu của raster (raster nghiêng, vùng chữ L) vẫn được liệt kê, và server trả lỗi rõ ràng khi tính.
- Diện tích hiển thị là gần đúng (theo pixel hợp lệ, hoặc công thức cầu cho vùng vẽ).

### Giới hạn riêng của layer kết quả

- Layer kết quả chỉ tồn tại trong phiên: tải lại trang là mất (cùng quy tắc với vùng vẽ). Chưa lưu được thành Dataset hay xuất.
- Vùng lớn: polygon theo dải lập trên lưới tối đa `MAX_ZONE_PIXELS` pixel và `MAX_ZONE_VERTICES` đỉnh. Vượt thì lưới đọc thô hơn pixel của file (`zones.decimation` > 1), khối Kết quả có huy hiệu "Ước lượng" dưới chú giải và biên giữa các dải có dạng bậc thang to hơn. Giá trị trong popup luôn đọc từ pixel của file gốc nên có thể lệch dải so với màu ở sát biên dải khi lưới thô hơn file (popup ghi chú điều này).
- Biên polygon đi theo biên pixel nên có dạng bậc thang; viền vùng tính chính xác theo hình đã vẽ hoặc feature gốc.
- Màu nhạt (vàng, xanh nhạt ở giữa dải RdYlGn) khó tách khỏi nền sáng. Giá trị luôn có chữ trong popup và khối Kết quả; nếu cần nhìn rõ hơn thì tăng Tô vùng hoặc đổi Dải màu.
- Popup mở bằng chuột hoặc chạm. Người dùng bàn phím đọc cùng số liệu của vùng ở khối Kết quả trong dòng layer; chưa có cách đọc giá trị một pixel bằng bàn phím.
- Mỗi lần click gọi server một lần cho mỗi layer kết quả dưới điểm click (đọc một pixel, nhẹ).

## Hiệu năng

Đo ngày 2026-12-29 trên bản demo Docker (máy cục bộ, Chrome/curl ở cùng máy, 3 tile mỗi mức zoom; ở zoom thấp chỉ tile chứa raster mới đọc dữ liệu, các tile còn lại trả PNG trong suốt ngay nên lấy giá trị lớn nhất của tile có dữ liệu). Raster có CRS, chưa có overview (backend tạo `.ovr` lúc upload), `maxZoom` = 14.

| Raster | z | Cache miss (ms) | Cache hit (ms) |
|---|---|---|---|
| EPSG:4326, 12 000 × 12 000 (432 MB) | 3 | 63 | 6 |
| | 6 | 47 | 5 |
| | 9 | 62 | 10 |
| | 11 | 57 | 10 |
| | 13 | 187 | 14 |
| | 14 (`maxZoom`) | 117 | 11 |
| EPSG:3857, 8 000 × 8 000 (192 MB) | 3 | 60 | 5 |
| | 6 | 49 | 4 |
| | 9 | 45 | 10 |
| | 11 | 46 | 13 |
| | 13 | 40 | 10 |
| | 14 (`maxZoom`) | 111 | 11 |

Upload và xử lý (gồm tạo `.ovr`): 7,9 giây cho raster 432 MB, 3,9 giây cho raster 192 MB.

Kích thước image Docker: backend dev 542 MB → 604 MB (+62 MB) sau khi thêm rio-tiler (đo ở SH-02); image demo hiện 587 MB.

## Raster cũ và quy tắc hiển thị mặc định mới (CR-12)

Từ `RENDER_VERSION` 2, ảnh nhiều band mở bằng màu (RGB) thay cho xám band 1. R/G/B được tìm theo thứ tự: nhãn màu của band (`colorInterp`) → tên band (`Red`/`Green`/`Blue`) → bước sóng trung tâm (`CENTRAL_WAVELENGTH_UM`) → thứ tự band (3 band đầu, khi có ít nhất 3 band không phải alpha). Quy tắc chi tiết ở [`docs/api-contract.md`](docs/api-contract.md), trường `render.source` cho biết mức nào đã dùng. Ảnh 2 band, ảnh 1 band và ảnh palette không đổi.

Raster upload mới dùng quy tắc mới ngay. Raster đã có trong `storage/` vẫn chạy bình thường theo quy tắc cũ cho đến khi chạy script tính lại:

```bash
# 1. Chạy thử (mặc định): in bảng id, tên file, trước → sau; không ghi gì
docker compose run --rm backend python -m scripts.rerender_defaults
# 2. Xem bảng, rồi ghi thay đổi
docker compose run --rm backend python -m scripts.rerender_defaults --apply
```

- Chỉ xử lý raster có `render.version` < 2, nên chạy lại lần hai không làm gì. Lỗi ở một raster (ví dụ mất `original.tif`) chỉ làm raster đó bị bỏ qua và exit code là 1; các raster khác vẫn xong.
- Với mỗi raster, `--apply` sao lưu `metadata.json` → `metadata.v1.json` và `thumbnail.png` → `thumbnail.v1.png` (không ghi đè bản sao lưu đã có), rồi dựng lại thumbnail và ghi `metadata.json` với `render.version` 2.
- **Kiểm tra sau khi chạy:** `GET /api/health` trả 200; `GET /api/rasters` trả đủ số raster như trước; mở Raster Viewer và Map Viewer, thumbnail và tile của một raster RGB, một ảnh nhiều band và một ảnh 1 band hiện đúng; URL tile của Map Viewer có `v=r2-…`.
- **Rollback một raster:** chép `metadata.v1.json` đè lên `metadata.json` và `thumbnail.v1.png` đè lên `thumbnail.png` trong `storage/{id}/`. Cache cũ (`cache/tiles/v1/`, `cache/map-tiles/r1-…`) không bị xoá nên dùng lại ngay.
- Cache cũ không còn dùng sau khi tính lại; xoá tay được (`cache/tiles/v1/`, `cache/map-tiles/r1-*`), file gốc không bị ảnh hưởng.
- Script này chỉ chạy khi người vận hành quyết định; không có gì tự chạy khi khởi động ứng dụng.

## Rollback và reset

- Dừng demo: `docker compose --profile demo down`.
- Reset toàn bộ dữ liệu: dừng ứng dụng rồi xoá thư mục `storage/`.
- Chỉ xoá cache tile: xoá thư mục `storage/{id}/cache/` (hoặc riêng `cache/tiles/`, `cache/map-tiles/`). Cache được tạo lại khi cần; file gốc không bị ảnh hưởng.
- Quay về bản trước đổi basemap (CR-05): `git revert` các commit `FE-12`..`INT-03` (CR-05 chỉ đổi frontend, backend và `storage/` không đổi); khi đó chỉ còn một nền cố định, đổi qua `VITE_BASEMAP_STYLE_URL`. Key `mapViewer.basemap` trong `localStorage` của trình duyệt bị bỏ qua, không cần dọn.
- Quay về bản trước Map Viewer (CR-04): `git checkout 29de76a` (commit cuối trước CR-04). Dữ liệu trong `storage/` vẫn dùng được với Raster Viewer cũ (các field metadata mới bị bỏ qua). Nếu muốn dọn dấu vết của CR-04: xóa `storage/vectors/`, `storage/*/cache/map-tiles/` và các file `storage/*/original.tif.ovr`.
- Quay về bản trước chọn vùng và NDVI (CR-09): `git revert` các commit CR-09 trên nhánh `sprint4` (từ `30e108e` SH-04 đến INT-05). Dữ liệu không cần dọn: `data.geojson` của vector đã có `fid` trong `id` và `id` gốc trong `sourceId`, và metadata có thêm `featureIds`, `bandInfo`, `indexBandSuggestion`; code cũ bỏ qua các field này (file `original.*` không đổi).
- Quay về bản trước layer kết quả (CR-10): `git revert` các commit CR-10 trên nhánh `sprint4` (từ `8e6f037` spec đến INT-06). Không có dữ liệu lưu trên server cho layer kết quả. Trường `zones`, `region.geometry` mới trong response bị client cũ bỏ qua; endpoint `analysis/index/pixel` là mới và không ảnh hưởng gì khác; `geotiff_4band_ndvi_gradient.tif` chỉ là file mẫu.
- Quay về bản trước Cài đặt, stretch theo từng band và dòng diện tích (CR-11): `git revert` các commit CR-11 trên nhánh `sp4-update1` (từ `92e55eb` spec đến INT-07). Không có dữ liệu lưu trên server. API tương thích ngược: `min`/`max` một số vẫn hợp lệ, client cũ không gửi nhiều số. Khóa `mapViewer.cameraMotion` trong `localStorage` vô hại nếu code cũ không đọc.
- Quay về bản trước quy tắc hiển thị mặc định mới (CR-12): `git revert` các commit CR-12 trên nhánh `sp4-update1`. Raster upload trong thời gian đó (metadata version 2) vẫn đọc được: version chỉ là số trong đường dẫn cache, `render.source` bị bỏ qua, và ảnh vẫn hiện RGB theo `render.mode`/`bands` đã lưu. Raster đã chạy script tính lại: xem mục "Raster cũ và quy tắc hiển thị mặc định mới" ở trên để khôi phục từ bản sao lưu `*.v1.*`.
- Khi đổi quy tắc render trong code, tăng `RENDER_VERSION` (`backend/app/services/render.py`); cache cũ sẽ không còn được dùng, xem [tasks/README.md §3.1](tasks/README.md#31-render-version-trong-cache).
