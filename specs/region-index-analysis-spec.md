# Map Viewer — Đặc tả chọn vùng và tính chỉ số NDVI (CR-09)

**Ngày:** 30/12/2026  
**Trạng thái:** đã tách task, chưa làm. Làm trên nhánh `sprint4` (mở sau khi `sprint3` đã merge, PR #3).  
**Bối cảnh:** Map Viewer hiển thị raster (tile PNG 8-bit đã stretch) và vector (GeoJSON WGS84). Chưa có công cụ vẽ, chưa chọn được feature trên map, chưa có phép tính nào trên giá trị gốc của raster.  
**Yêu cầu:** người dùng chọn một vùng (vẽ trên map hoặc lấy polygon từ vector layer), rồi tính NDVI trong vùng đó trên một raster. NDVI trước, các chỉ số khác (NDWI, SAVI…) ở CR sau.  
**Phạm vi:** Map Viewer (route `/`). Raster Viewer cũ không đổi.

Tài liệu này bổ sung [`map-viewer-upgrade-spec.md`](map-viewer-upgrade-spec.md) (CR-04, CR-05 đổi basemap §17), [`map-viewer-redesign-spec.md`](map-viewer-redesign-spec.md) (CR-06), [`raster-style-control-spec.md`](raster-style-control-spec.md) (CR-07, ramp) và [`vector-style-control-spec.md`](vector-style-control-spec.md) (CR-08).

## 1. Mục tiêu

1. Vẽ vùng hình chữ nhật hoặc polygon trên map, sửa đỉnh và xoá được.
2. Chọn một polygon của vector layer đang có làm vùng, lấy đúng geometry gốc trên server.
3. Tính NDVI trong vùng trên một raster đang có trên map, từ **giá trị gốc** (không từ tile PNG), với band Red/NIR do người dùng chọn và scale/offset đúng.
4. Xem kết quả thống kê: giá trị đặc trưng, số pixel, diện tích, histogram, tỷ lệ theo ngưỡng.
5. Lưu vùng đã vẽ thành vector dataset.

## 2. Phạm vi

**Làm:**
- Backend: định danh feature cố định (`fid`) cho vector dataset; thông tin band và gợi ý Red/NIR trong metadata raster; endpoint tính chỉ số trong vùng.
- Frontend: công cụ vẽ bằng `terra-draw` + `terra-draw-maplibre-gl-adapter` với toolbar riêng; chọn feature từ vector layer; tab "Phân tích"; lưu vùng thành dataset.

**Không làm (CR sau):**
- Lớp màu NDVI trên map. Khi làm, tái sử dụng tham số style map tile của CR-07 và ramp `rdylgn` (xem mục 11).
- Thống kê hàng loạt cho nhiều feature (bảng theo feature).
- Chỉ số khác NDVI (thiết kế sẵn danh sách chỉ số, chỉ khai báo NDVI).
- Ghi nhớ vùng vẽ, kết quả sau khi tải lại trang (chỉ trong phiên, như style CR-07/CR-08).
- Xuất kết quả (CSV/JSON), so sánh nhiều thời điểm.
- Vẽ bằng bàn phím (ghi là giới hạn, như hover preview của MVP).

## 3. Quyết định đã chốt (30/12/2026)

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Nguồn vùng | Cả hai: vẽ rectangle/polygon và chọn polygon từ vector layer có sẵn |
| 2 | Lớp màu NDVI | Thống kê trước. Lớp màu để sau, nếu còn thời gian thì tái sử dụng render raster và color ramp hiện có |
| 3 | Lưu vùng | Có: lưu vùng đã vẽ thành vector dataset qua `POST /api/vectors` hiện có. Không bắt buộc lưu mới được tính. **Hoãn 30/12/2026 (người dùng quyết định):** chưa cần lưu vùng lên server; CR-09 chỉ dùng vùng vẽ trong phiên ở frontend. FE-29 chuyển sang CR sau. |
| 4 | Band | Không giới hạn cảm biến, không hardcode thứ tự band. Người dùng chọn Red và NIR; tự gợi ý khi metadata đủ thông tin |
| 5 | Scale/offset | Áp đúng một lần. Mặc định lấy từ file; cho phép ghi đè theo từng band (ghi đè **thay** giá trị của file, không cộng dồn) |
| 6 | Số feature | Mỗi lần tính cho một feature/vùng. Batch ở CR sau |
| 7 | Công cụ vẽ | `terra-draw` + `terra-draw-maplibre-gl-adapter`. Toolbar tự dựng theo design CR-06: rectangle, polygon, chỉnh sửa, xoá |
| 8 | Đổi basemap | Vùng vẽ (và feature đang chọn) giữ nguyên khi đổi basemap, như mọi overlay hiện tại |
| 9 | Feature ID | Backend gán `fid` số nguyên cố định cho từng feature, ghi vào `id` của feature trong `data.geojson`; `id` gốc giữ ở trường riêng. Không phụ thuộc thứ tự feature |
| 10 | Nhiều vùng vẽ | Vẽ được nhiều vùng trong phiên; chọn một vùng để tính; "Lưu thành Dataset" lưu vùng đang chọn |
| 11 | Mockup | Bổ sung toolbar vẽ và tab "Phân tích" vào mockup HTML, duyệt trước khi làm frontend |
| 12 | Quy trình | `sprint3` đã merge (PR #3), mở `sprint4`. **Cập nhật 30/12/2026:** INT-04 (nghiệm thu CR-06/07/08) tạm dừng ở khoảng 85% theo yêu cầu của người dùng; CR-09 không chờ INT-04. INT-04 làm tiếp sau, chi tiết phần còn lại ở `tasks/integration/PROGRESS.md` |
| 13 | terra-draw không tương thích | Bước chạy thử ở SH-04 là điểm dừng: không đạt thì dừng và báo người dùng, không tự viết thay thế |
| 14 | Duyệt mockup SH-05 | **Đã duyệt 30/12/2026**, theo đúng đề xuất: (a) không có Backspace bỏ đỉnh, hướng dẫn chỉ ghi Enter, bấm đúp, bấm đỉnh đầu, Esc; (b) toolbar vẽ chỉ hiện khi tab Phân tích mở, rời tab thì huỷ polygon đang vẽ dở và về chế độ chưa chọn, vùng đã vẽ vẫn hiện; (c) "đã cũ" làm mờ biểu đồ và đổi số sang màu chữ phụ, không làm mờ chữ; (d) cảnh báo "Chỉ ≈ x % diện tích vùng nằm trong raster" với x = `coverage`; (e) chọn vùng đã vẽ bằng danh sách radio, feature đang chọn cùng màu vùng vẽ `#c026d3`; (f) ngưỡng NDVI tham khảo giữ như §4.5, không cho sửa; (g) polygon vẽ dở bị huỷ khi đổi basemap, kèm toast thông tin "Vùng đang vẽ dở đã bị huỷ khi đổi basemap."; (h) gợi ý band: nguồn đầu tiên khớp mơ hồ thì `null`, không thử nguồn tiếp theo |
| 15 | Danh sách raster theo vùng (bổ sung 30/12/2026, người dùng yêu cầu sau FE-28) | Khi đã chọn vùng, tab Phân tích chỉ liệt kê raster có khung bao giao khung bao vùng (phủ nhiều nhất trước, phủ một phần ghi "(phủ ≈ x %)", có dòng đếm raster bị ẩn). Đổi vùng: raster đang chọn còn phủ thì giữ, không thì tự chuyển sang raster phủ nhiều nhất kèm thông báo; không tự tính lại. Khung bao feature do backend trả (`bbox` trong danh sách feature, BE-14), không tải lại `data.geojson`. Chỉ so khung bao; backend vẫn báo lỗi khi vùng không có pixel hợp lệ. Task BE-14, FE-30, làm trước FE-29 |
| 16 | Nút phóng tới (bổ sung 30/12/2026 sau INT-05, người dùng yêu cầu) | Tab Phân tích có nút icon "Phóng tới raster {tên}" cạnh ô Raster và "Phóng tới {feature}" cạnh dòng feature đang chọn (theo `bbox` của BE-14), như nút phóng tới vùng vẽ. Không tự phóng; không đưa nút zoom ra ngoài dòng layer ở tab Layer (zoom tới layer vẫn trong menu ⋯). Task FE-31 |
| 17 | Đánh dấu band còn thiếu (bổ sung 30/12/2026 sau INT-05, người dùng yêu cầu) | Đã có raster mà band Red/NIR chưa chọn: ô đó có viền danger và `aria-invalid`, dòng "Chưa chọn band …" màu danger ngay dưới hai ô (không phải `role="alert"`, đọc qua `aria-describedby`). Hai band trùng: cả hai ô được đánh dấu. Task FE-32 |

## 4. Khái niệm và quy tắc tính

### 4.1. NDVI

`NDVI = (NIR − Red) / (NIR + Red)`, trên **giá trị vật lý** của hai band.

Danh sách chỉ số khai báo ở backend (`services/indices.py`): id, tên, vai trò band (`red`, `nir`), công thức, khoảng lý thuyết. CR-09 chỉ khai báo `ndvi` (khoảng [−1, 1]).

### 4.2. Scale/offset

- Giá trị vật lý = giá trị thô × `scale` + `offset`.
- rasterio đọc giá trị thô (không tự áp scale/offset). Backend áp **một lần**, trong **một hàm duy nhất**, ngay sau khi đọc.
- Nguồn `scale`/`offset` theo band:
  1. Ghi đè trong request (nếu có cho band đó): thay hoàn toàn giá trị của file.
  2. Nếu không: giá trị GDAL của band trong file (`src.scales`, `src.offsets`, đã có trong metadata).
  3. `scale = 1`, `offset = 0` → giá trị không đổi (dữ liệu float đã là reflectance giữ nguyên).
- NoData so trên giá trị **thô**, trước khi áp.
- Kết quả trả lại `scale`, `offset` và nguồn (`file` | `override`) của từng band; UI hiển thị.
- Không tự đoán scale/offset theo dtype hay cảm biến. File thiếu tag (ví dụ Sentinel-2 L2A từ baseline 04.00 có offset −1000 nhưng nhiều GeoTIFF không ghi) → người dùng ghi đè. README ghi rõ điểm này.
- Khi Red và NIR có cùng `scale` và cùng `offset = 0`, NDVI không phụ thuộc scale; offset khác 0 hoặc scale khác nhau giữa hai band thì có.

### 4.3. Pixel trong vùng

- Vùng nhận ở WGS84 (lon/lat), được chèn thêm đỉnh trên các cạnh (densify, mỗi cạnh ≤ 1/100 cạnh dài của bbox vùng, tối đa thêm 10 000 đỉnh) rồi chuyển sang CRS của raster.
- Chỉ đọc window bao vùng của hai band Red và NIR.
- Pixel thuộc vùng khi **tâm pixel** nằm trong polygon (`all_touched = False`). Lỗ (hole) của polygon được loại.
- Pixel hợp lệ: thuộc vùng, không là NoData/mask ở cả hai band, giá trị hữu hạn sau khi áp scale/offset, `NIR + Red ≠ 0`.
- Window vượt `MAX_ANALYSIS_PIXELS` (mặc định 25 000 000, env): đọc thu nhỏ (`out_shape`, GDAL dùng overview nếu có), resampling `nearest` (giữ giá trị gốc của pixel, không trộn với NoData), kết quả có `estimated: true` và hệ số thu nhỏ.

### 4.4. Diện tích và độ phủ

- `regionAreaM2`: diện tích geodesic của vùng (WGS84, `pyproj.Geod`), trừ lỗ.
- `validAreaM2`: số pixel hợp lệ × diện tích pixel. CRS chiếu có đơn vị mét → diện tích pixel từ transform; CRS địa lý → diện tích geodesic theo từng hàng pixel.
- `coverage`: (số pixel thuộc vùng nằm trong raster, kể cả NoData) × diện tích pixel ÷ `regionAreaM2`, kẹp ≤ 1, là giá trị gần đúng.
- `pyproj` có sẵn qua `rio-tiler` → `morecantile`; xác nhận ở BE-13, nếu thiếu thì thêm vào `requirements.txt` (không thêm thư viện khác).

### 4.5. Thống kê trả về

| Trường | Ý nghĩa |
|---|---|
| `stats` | `min`, `max`, `mean`, `median`, `std`, `p10`, `p90` trên pixel hợp lệ |
| `pixels` | `inRegion` (thuộc vùng và trong raster), `valid`, `nodata`, `zeroDenominator` |
| `outOfRange` | Số pixel có NDVI ngoài [−1, 1] (thường do scale/offset sai). > 0 → UI cảnh báo kiểm tra scale/offset |
| `histogram` | 100 bin trên [−1, 1]; giá trị ngoài khoảng dồn vào bin đầu/cuối |
| `classes` | Tỷ lệ theo ngưỡng tham khảo: `< 0` Nước / không có thực vật; `0–0.2` Đất trống, rất thưa; `0.2–0.5` Thực vật thưa đến trung bình; `≥ 0.5` Thực vật dày. Ngưỡng là quy ước tham khảo, duyệt cùng mockup |
| `resolution` | Kích thước pixel (đơn vị CRS), `decimation`, `estimated` |

## 5. Định danh feature (`fid`)

- Lúc upload GeoJSON, backend gán `fid` = 0, 1, 2… theo thứ tự trong file **tại thời điểm upload**, ghi vào `id` (số nguyên) của mỗi feature trong `data.geojson`. Từ đó `fid` không bao giờ được gán lại: mọi thao tác sau này (kể cả API sửa dữ liệu ở CR sau) phải giữ `fid`.
- `id` gốc của feature (nếu có, chuỗi hoặc số) chuyển sang foreign member `"sourceId"` của feature (RFC 7946 §6.1 cho phép), không mất.
- `original.*` không đổi. Metadata có thêm `featureIds: "fid-v1"`.
- Dataset đã upload trước CR-09: backend bổ sung một lần khi đọc metadata/dữ liệu (như `ensure_map_metadata` của CR-04), ghi nguyên tử, rồi lưu `featureIds` vào metadata.
- Frontend dùng `feature.id` mà MapLibre trả về (`queryRenderedFeatures`) làm `fid`; không bật `generateId`/`promoteId`.
- Endpoint mới `GET /api/vectors/{id}/features?geometry=polygon`: danh sách `{fid, label, geometryType, bbox}` của feature Polygon/MultiPolygon, để chọn bằng bàn phím. `bbox` = `[west, south, east, north]` WGS84 của feature (BE-14), dùng để lọc raster theo vùng (§3 #15). `label` lấy từ thuộc tính `name`/`Name`/`NAME`/`ten`/`title` đầu tiên có giá trị chuỗi, nếu không có thì `null`.

## 6. API (BE-11..BE-13 cập nhật `docs/api-contract.md`)

### 6.1. `POST /api/rasters/{id}/analysis/index`

Request (JSON):

```json
{
  "index": "ndvi",
  "bands": { "red": 3, "nir": 4 },
  "scaling": { "nir": { "scale": 0.0001, "offset": -0.1 } },
  "region": { "type": "geometry", "geometry": { "type": "Polygon", "coordinates": [[[13.40, 48.25], [13.42, 48.25], [13.42, 48.26], [13.40, 48.25]]] } }
}
```

- `region` là một trong hai:
  - `{ "type": "geometry", "geometry": Polygon | MultiPolygon }` (WGS84, RFC 7946);
  - `{ "type": "vectorFeature", "vectorId": "…", "fid": 5 }` → backend đọc geometry từ `data.geojson` đã lưu.
- `scaling` tùy chọn, theo vai trò band; mỗi mục cần đủ `scale` (hữu hạn, ≠ 0) và `offset` (hữu hạn).
- `bands.red ≠ bands.nir`, cả hai trong `1..bandCount`.

Response 200 (rút gọn):

```json
{
  "index": "ndvi", "rasterId": "…",
  "bands": { "red": 3, "nir": 4 },
  "scaling": { "red": { "scale": 1, "offset": 0, "source": "file" }, "nir": { "scale": 0.0001, "offset": -0.1, "source": "override" } },
  "region": { "type": "vectorFeature", "vectorId": "…", "fid": 5, "geometry": { "type": "Polygon", "coordinates": ["…"] }, "regionAreaM2": 152340.2, "validAreaM2": 149900.0, "coverage": 1.0 },
  "pixels": { "inRegion": 1523, "valid": 1499, "nodata": 24, "zeroDenominator": 0 },
  "resolution": { "pixelSizeX": 10, "pixelSizeY": 10, "unit": "metre", "decimation": 1, "estimated": false },
  "stats": { "min": -0.12, "max": 0.86, "mean": 0.54, "median": 0.58, "std": 0.17, "p10": 0.29, "p90": 0.74 },
  "outOfRange": 0,
  "histogram": { "min": -1, "max": 1, "counts": [0, 0, "… 100 số"] },
  "classes": [ { "id": "water", "min": null, "max": 0, "count": 12, "percent": 0.8 }, "…" ]
}
```

> CR-10 (BE-15): `region.geometry` là vùng đã tính (Polygon | MultiPolygon, WGS84, 2 chiều, trước khi thêm đỉnh) để frontend vẽ layer kết quả. Xem [`analysis-result-layer-spec.md`](analysis-result-layer-spec.md). Cũng ở CR-10 (BE-16): `zones` (polygon theo dải giá trị 0,1) trong response, xem `docs/api-contract.md`.

Lỗi (định dạng lỗi hiện có):

| Mã | HTTP | Khi nào |
|---|---|---|
| `RASTER_NOT_FOUND`, `VECTOR_NOT_FOUND` | 404 | Không có raster/vector |
| `FEATURE_NOT_FOUND` | 404 | Không có `fid` trong vector |
| `INVALID_ANALYSIS_PARAMS` | 422 | `index` lạ, band sai/trùng, `scaling` sai, body sai dạng |
| `INVALID_REGION` | 422 | Không phải Polygon/MultiPolygon, ring hở/thiếu đỉnh, toạ độ ngoài lon/lat, quá `MAX_ANALYSIS_VERTICES` (mặc định 100 000), vắt qua kinh tuyến 180 |
| `FEATURE_NOT_POLYGON` | 422 | Feature được chọn không phải Polygon/MultiPolygon |
| `RASTER_NOT_GEOREFERENCED` | 422 | Raster không có CRS hoặc transform |
| `REGION_OUTSIDE_RASTER` | 422 | Vùng không giao raster |
| `NO_VALID_PIXELS` | 422 | Vùng giao raster nhưng không có pixel hợp lệ (toàn NoData, hoặc vùng nhỏ hơn 1 pixel) |

- Handler đồng bộ (`def`) như các endpoint khác, chạy trong threadpool. Không cache, không ghi vào storage.
- Không kiểm tra polygon tự cắt ở backend (không thêm shapely). Vùng vẽ được terra-draw chặn tự cắt; feature tự cắt có sẵn trong dataset cho kết quả theo quy tắc rasterize của GDAL, diện tích geodesic có thể sai. Ghi là giới hạn.

### 6.2. Field mới của `RasterMetadata`

- `bandInfo`: mỗi band `{ band, description, colorInterp, wavelengthUm, scale, offset }` (`description`, `wavelengthUm` có thể `null`).
- `indexBandSuggestion`: `{ red: number | null, nir: number | null, source: { red, nir } }`, `source` là `colorInterp` | `description` | `wavelength` | `null`.
- Raster cũ được bổ sung khi đọc metadata (như CR-04).

Quy tắc gợi ý (mỗi vai trò độc lập, lấy nguồn đầu tiên cho đúng một band):
1. `colorInterp`: `red` → Red; `nir` → NIR (chỉ khi GDAL/rasterio có kiểu NIR, GDAL ≥ 3.10).
2. `description` khớp cả từ (không phân biệt hoa thường): Red = `red`; NIR = `nir`, `near infrared`, `near-infrared`.
3. Bước sóng trung tâm (metadata domain `IMAGERY`, `CENTRAL_WAVELENGTH_UM`): Red 0,62–0,69 µm; NIR 0,76–0,90 µm.
- **Không** đoán theo mã band (`B4`, `B04`, `B8`…: cùng mã có nghĩa khác nhau giữa các cảm biến) hay theo số band.
- Nhiều band khớp cùng một vai trò → `null` (người dùng chọn).
- Gợi ý chỉ điền sẵn; người dùng luôn thấy và sửa được.

## 7. Frontend

### 7.1. Công cụ vẽ

- Dependency mới: `terra-draw`, `terra-draw-maplibre-gl-adapter` (phiên bản chốt ở SH-04). Chỉ import trong chunk Map Viewer.
- Composable `useDraw(map, ready)`: giữ danh sách vùng làm nguồn chính `{ id, name, kind: 'rectangle' | 'polygon', geometry }`, vùng đang chọn, chế độ (`idle` | `rectangle` | `polygon` | `edit`).
- Chế độ terra-draw: rectangle, polygon, select (sửa đỉnh, kéo đỉnh, xoá đỉnh). Polygon bật validation chống tự cắt của terra-draw.
- **Đổi basemap** (CR-05 dùng `setStyle(…, { diff: false })`, xoá mọi source/layer kể cả của terra-draw): khi `ready` tắt → chụp danh sách vùng, dừng terra-draw; khi `ready` bật → khởi động lại, nạp lại vùng, khôi phục chế độ. Polygon đang vẽ dở lúc đổi basemap bị huỷ (SH-04: terra-draw không giữ được), kèm toast `info` "Vùng đang vẽ dở đã bị huỷ khi đổi basemap." (quyết định #14). Vùng đã vẽ và vùng đang chọn không đổi.
- **Thứ tự lớp:** vùng vẽ và lớp tô feature đang chọn luôn nằm trên mọi overlay. Layer thêm sau (raster/vector) phải nằm dưới chúng (thêm với `beforeId` hoặc đưa lớp vẽ lên lại); chốt cách làm ở SH-04.
- Hover preview/click khác trên map không chạy khi đang ở chế độ vẽ.
- Màu vùng vẽ: hằng số dữ liệu bản đồ trong module riêng (như bảng màu CR-08), đạt ≥ 3:1 trên basemap sáng nhất và tối nhất; vùng đang chọn khác vùng thường bằng cả độ dày nét và kiểu nét, không chỉ bằng màu.

### 7.2. Toolbar vẽ

- Nhóm nút nổi (`mv-float`), vị trí chốt ở mockup (gợi ý: bên phải, dưới control zoom). Dùng `UiIconButton` với `pressed`:
  "Vẽ hình chữ nhật", "Vẽ polygon", "Chỉnh sửa vùng", "Xoá vùng đang chọn".
- Đang vẽ polygon: Enter, double-click hoặc bấm đỉnh đầu để xong, Esc huỷ. **Không có Backspace** bỏ đỉnh vừa đặt (terra-draw không hỗ trợ, SH-04; quyết định #14). Rời tab Phân tích thì huỷ polygon đang vẽ dở và về chế độ chưa chọn; toolbar chỉ hiện khi tab Phân tích mở. Hướng dẫn ngắn hiện ngay trong toolbar khi một chế độ đang bật (không phải dòng trạng thái rời).
- Xoá vùng đang dùng cho kết quả → kết quả bị đánh dấu "đã cũ".

### 7.3. Chọn feature từ vector layer

- Trong tab "Phân tích", nguồn vùng "Feature của vector layer": chọn layer (chỉ layer đang hiện có Polygon/MultiPolygon), rồi:
  - click polygon trên map (chế độ chọn feature bật bằng nút, con trỏ đổi), hoặc
  - chọn trong danh sách từ `GET /api/vectors/{id}/features` (`UiSelect` khi ≤ 1000 mục; nhiều hơn thì ô nhập `fid` có kiểm tra).
- Feature đang chọn được tô nổi (lớp riêng, filter theo `['id']`). Gửi `vectorId` + `fid`; không gửi geometry từ MapLibre (đã cắt theo tile và đơn giản hoá).
- Layer bị gỡ/ẩn → bỏ chọn, kết quả "đã cũ".

### 7.4. Tab "Phân tích"

Tab thứ ba của panel nổi (`UiTabs`). Bố cục chốt ở mockup:

```text
│ Layer | Dataset | Phân tích                │
│ Raster   [sentinel2_small.tif ▾]           │
│ Chỉ số   NDVI                              │
│ Red  [3 ▾] (gợi ý: colorInterp)  NIR [4 ▾] │
│ ▸ Scale/offset (từ file: 1 / 0)  [Ghi đè]  │
│ Vùng  (•) Vùng đã vẽ  ( ) Feature vector   │
│   ☐ Vùng 1  ☑ Vùng 2   [Lưu thành Dataset] │
│ [Tính NDVI]                                │
│ ── Kết quả ─────────────────────────────── │
│ Mean 0,54  Median 0,58  Min −0,12  Max 0,86│
│ Std 0,17   P10 0,29  P90 0,74              │
│ Pixel hợp lệ 1 499 / 1 523 · 14,99 ha      │
│ ▁▂▃▅▇█▆▃▁  (histogram tô RdYlGn)           │
│ Nước 0,8% · Đất trống 6% · Thưa 31% · Dày 62%│
```

- Raster: chỉ raster layer đang có trên map, `mapDisplayable`, ≥ 2 band. Khi đã chọn vùng, chỉ raster có khung bao giao khung bao vùng (§3 #15, FE-30): phủ nhiều nhất trước, phủ < 0,95 ghi "(phủ ≈ x %)", dòng "n raster khác trên map không phủ vùng này."; đổi vùng mà raster đang chọn không phủ thì tự chuyển kèm thông báo "Đã chuyển sang raster X vì raster trước không phủ vùng này.". Nút icon cạnh ô Raster phóng tới raster đang chọn; nút cạnh dòng feature đang chọn phóng tới feature (§3 #16, FE-31).
- Band: `UiSelect` có tên band (`description`) khi có; nhãn "gợi ý (nguồn)" khi điền từ `indexBandSuggestion`. Red = NIR → nút Tính disabled kèm lý do. Band chưa chọn hoặc trùng: ô được đánh dấu và có dòng nêu band còn thiếu (§3 #17, FE-32).
- Scale/offset: mặc định thu gọn, hiện giá trị từ file; "Ghi đè" mở hai ô số cho từng band.
- Trạng thái:
  - **Trống:** không có raster phù hợp ("Thêm raster có từ 2 band lên map để tính NDVI"); chưa có vùng ("Vẽ vùng hoặc chọn feature"); không raster nào phủ vùng ("Không có raster nào phủ vùng này", nút Tính bị chặn).
  - **Đang tính:** nút Tính chuyển trạng thái bận, có thể huỷ (AbortController); vùng kết quả `aria-busy`.
  - **Lỗi:** toast lỗi với câu theo mã lỗi (`analysisMessages.ts`), giữ kết quả cũ nếu có và đánh dấu "đã cũ".
  - **Thành công:** thẻ kết quả; `estimated` → nhãn "ước lượng"; `outOfRange > 0` → cảnh báo kiểm tra scale/offset; `coverage < 0,95` → "Vùng nằm ngoài raster một phần (≈ x %)" (backend tính `coverage` gần đúng theo pixel nên vùng nằm trọn trong raster vẫn có thể ra 0,97–1; ngưỡng 0,95 tránh cảnh báo sai, đổi trong FE-28).
  - **Đã cũ:** đổi raster, band, scale/offset, sửa/xoá vùng, đổi feature → kết quả mờ đi kèm nhãn "Đã cũ — bấm Tính lại". Không tự tính lại.
- Số định dạng `vi-VN`, `tabular-nums`. Histogram có nhãn văn bản cho trình đọc màn hình (tóm tắt theo lớp), không truyền thông tin chỉ bằng màu.

### 7.5. Lưu vùng thành Dataset

> **Hoãn 30/12/2026 (người dùng quyết định):** chưa cần lưu vùng lên server; CR-09 chỉ dùng vùng vẽ trong phiên ở frontend. FE-29 chuyển sang CR sau. Phần dưới giữ làm thiết kế cho CR sau.

- Nút "Lưu thành Dataset" cho vùng vẽ đang chọn; nhập tên (mặc định `vung-YYYYMMDD-HHmmss`), lưu thành `{tên}.geojson`: FeatureCollection một feature, `properties: { name }`.
- Gửi qua `uploadVectorWithProgress` (`POST /api/vectors`), toast tiến độ/kết quả như upload hiện có. Thành công → dataset hiện trong tab Dataset, **không** tự thêm thành layer; vùng vẽ giữ nguyên.
- Lỗi (giới hạn, mạng) → toast lỗi, vùng không mất.

### 7.6. Truy cập

- Mọi nút toolbar có `label`/tooltip; toggle có `aria-pressed`.
- Vẽ cần chuột (giới hạn đã biết). Mọi việc khác làm được bằng bàn phím: chọn vùng đã vẽ trong danh sách, xoá, lưu, chọn feature qua danh sách, tính, đọc kết quả.
- Kết quả mới được thông báo qua vùng `aria-live` có sẵn trong DOM.

## 8. Không đổi

- Tile bản đồ, cache, style raster (CR-07), style vector (CR-08), cơ chế đổi basemap (CR-05), Raster Viewer cũ.
- `original.*` của vector; nội dung `properties`/`geometry` trong `data.geojson`.

Thay đổi có chủ đích ở dữ liệu đã lưu: `id` của feature trong `data.geojson` thành `fid`, `id` gốc chuyển sang `sourceId` (mục 5).

## 9. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Adapter terra-draw (1.5.0, peer `maplibre-gl >=4`, phát hành 10/2026) chưa chạy được với MapLibre 6.23 | SH-04 chạy thử trước mọi task frontend; không đạt thì dừng và báo người dùng (quyết định #13) |
| Đổi basemap làm mất lớp vẽ hoặc đảo thứ tự lớp | `useDraw` nối vào `ready` như `useLayers`; test với map giả; chạy lại kịch bản đổi basemap K7 có vùng vẽ |
| Chọn sai band → NDVI sai mà không báo | Bắt buộc chọn rõ, hiện tên band, gợi ý chỉ khi chắc; hiển thị band đã dùng trong kết quả |
| Scale/offset thiếu hoặc áp hai lần | Một hàm áp duy nhất, ghi đè thay chứ không cộng; test khẳng định áp đúng một lần; cảnh báo `outOfRange` |
| Đổi `id` trong `data.geojson` ảnh hưởng nơi đang dùng `id` gốc | Frontend hiện không dùng `id`; `id` gốc còn ở `sourceId`; ghi vào API contract và README |
| Bổ sung `fid` cho dataset cũ hỏng file khi đang ghi | Ghi nguyên tử (`write_bytes_atomic`), chỉ ghi metadata sau khi dữ liệu đã ghi xong; test với dataset cũ |
| Vùng lớn tốn bộ nhớ, chậm | `MAX_ANALYSIS_PIXELS` + đọc thu nhỏ có nhãn "ước lượng"; đo trên mẫu lớn nhất |
| Cạnh vùng sau khi đổi CRS lệch so với hình vẽ | Densify trước khi đổi CRS (mục 4.3) |
| Polygon tự cắt trong dataset có sẵn | Ghi là giới hạn; vùng vẽ được chặn ở terra-draw |
| Click chọn feature xung đột với chế độ vẽ, hover preview | Một chế độ tương tác tại một thời điểm, quản lý trong `useDraw` |

**Rollback:** revert các commit CR-09. Dataset vector đã được bổ sung `fid` vẫn đọc được bằng code cũ (chỉ khác giá trị `id` và có thêm `sourceId`, metadata thêm một trường); `original.*` còn nguyên nên có thể sinh lại `data.geojson` nếu cần.

## 10. Tiêu chí nghiệm thu CR-09

Nghiệm thu ở INT-05 ngày 30/12/2026: đạt 10/10 mục (mục 8 hoãn cùng FE-29). Bằng chứng ở [INT-05](../tasks/integration/INT-05-region-ndvi-acceptance.md#kết-quả-test).

- [x] 1. terra-draw chạy được với MapLibre của repo; vẽ rectangle, polygon; sửa đỉnh; xoá vùng.
- [x] 2. Đổi basemap qua mọi nền: vùng vẽ, vùng đang chọn, feature đang chọn giữ nguyên, vẫn nằm trên mọi overlay; thêm layer mới không che vùng vẽ.
- [x] 3. Chọn polygon từ vector layer bằng click và bằng danh sách; backend dùng đúng geometry gốc theo `fid`, kể cả dataset upload trước CR-09 và dataset có `id` gốc trùng/thiếu/chuỗi.
- [x] 4. NDVI đúng trên raster mẫu biết trước giá trị (sai số ≤ 1e-6), có NoData, vùng có lỗ, vùng một phần ngoài raster, raster CRS khác WGS84.
- [x] 5. Scale/offset: từ file, ghi đè, không áp hai lần; kết quả hiện nguồn scale/offset.
- [x] 6. Gợi ý Red/NIR đúng quy tắc mục 6.2; không gợi ý khi không đủ thông tin (ví dụ `sentinel2_small.tif`). *Đính chính 30/12/2026: file `sentinel2_small.tif` thật có tên band blue/green/red/nir nên được gợi ý 3/4 (BE-12); file mẫu không có thông tin là `geotiff_4band_no_names.tif`.*
- [x] 7. Lỗi rõ ràng cho mọi mã ở mục 6.1; UI có đủ trạng thái trống, đang tính, lỗi, thành công, đã cũ.
- [ ] 8. *(Hoãn cùng FE-29, không tính vào nghiệm thu CR-09.)* Lưu vùng thành Dataset: xuất hiện trong tab Dataset, thêm lên map được, chọn lại được làm vùng (`fid` 0).
- [x] 9. Bàn phím: mọi thao tác trừ vẽ; nhãn và focus đúng; axe không có lỗi `serious`/`critical` trên toolbar và tab Phân tích.
- [x] 10. pytest, Vitest, build pass; legacy, style raster/vector, upload, đổi basemap không đổi.
- [x] 11. README có mục chọn vùng, tính NDVI, scale/offset và giới hạn đã biết.

## 11. Để sau (ghi nhận)

- Lưu vùng đã vẽ thành Dataset (FE-29, §7.5), hoãn ngày 30/12/2026.
- **Layer vector kết quả** (một polygon đúng vùng đã tính, thuộc tính là kết quả, tự tạo mỗi lần tính): plan CR-09 thiếu yêu cầu này, bổ sung ở CR-10 ngày 31/12/2026, xem [`analysis-result-layer-spec.md`](analysis-result-layer-spec.md).
- Lớp màu NDVI: thêm mode `index` vào tham số style map tile (CR-07), ví dụ `mode=index&index=ndvi&bands=3,4&ramp=rdylgn&min=-1&max=1`; lớp phủ cả raster, vùng hiện bằng đường viền (không đưa polygon vào URL tile).
- Thống kê hàng loạt theo feature, xuất CSV.
- Chỉ số khác (NDWI, SAVI, EVI) qua danh sách chỉ số ở `indices.py`.

## 12. Task (thứ tự chung ở `tasks/README.md` §2 và §7.8)

| # | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|
| 1 | SH-04 | Chạy thử terra-draw với MapLibre 6 (điểm dừng), dependency | 90m | nhánh `sprint4` |
| 2 | BE-11 | `fid` cho vector, bổ sung dataset cũ, endpoint danh sách feature | 120m | — |
| 3 | BE-12 | Thông tin band và gợi ý Red/NIR trong metadata | 75m | — |
| 4 | SH-05 | Mockup toolbar vẽ + tab Phân tích, dữ liệu mẫu | 105m | SH-04 |
| 5 | BE-13 | Endpoint tính chỉ số trong vùng (NDVI) | 210m | BE-11, BE-12 |
| 6 | FE-25 | `useDraw`: state vùng, terra-draw, đổi basemap, thứ tự lớp | 180m | SH-04, mockup duyệt |
| 7 | FE-26 | Toolbar vẽ | 120m | FE-25 |
| 8 | FE-27 | Chọn feature từ vector layer | 120m | BE-11, FE-25 |
| 9 | FE-28 | Tab Phân tích: chọn raster/band/scale, tính, kết quả, trạng thái | 210m | BE-13, FE-26, FE-27 |
| 10 | FE-29 | Lưu vùng thành Dataset (**hoãn** sang CR sau) | 60m | FE-26 |
| 11 | INT-05 | Regression, README, nghiệm thu CR-09 | 150m | tất cả |
| 12 | BE-14 | `bbox` của feature trong danh sách feature (bổ sung) | 45m | BE-11 |
| 13 | FE-30 | Danh sách raster theo vùng, tự chọn raster phủ vùng (bổ sung) | 90m | FE-28, BE-14 |
| 14 | FE-31 | Nút phóng tới raster và feature đang chọn (bổ sung sau INT-05) | 45m | FE-28, FE-30, BE-14 |
| 15 | FE-32 | Đánh dấu band Red/NIR còn thiếu (bổ sung sau INT-05) | 45m | FE-28 |

Tổng ~1575 phút ≈ 26 giờ (gồm BE-14, FE-30 bổ sung 30/12; chưa tính thời gian chờ duyệt mockup). BE-14, FE-30 làm trước FE-29. FE-29 hoãn ngày 30/12/2026, nên phần còn làm là ~1515 phút. BE-11, BE-12, BE-13 làm trong lúc chờ duyệt mockup (như CR-07).
