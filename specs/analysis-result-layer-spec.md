# Map Viewer — Đặc tả layer kết quả phân tích (CR-10)

**Ngày:** 31/12/2026 (bản 2, sửa chiều 31/12/2026)  
**Trạng thái:** bản 2 đã được người dùng duyệt ngày 31/12/2026 (spec, task, mockup SH-06; độ đục mặc định 0,8, chú giải 20 ô rời). BE-15 xong (dùng lại). FE-34 và SH-06 đã làm theo bản 1 (một polygon một màu), bị thay một phần ở bản 2 (mục 12). Làm trên nhánh `sprint4`, sau CR-09.  
**Bối cảnh:** CR-09 tính NDVI trong vùng và chỉ hiện số liệu trong tab "Phân tích". Kết quả không có gì trên map; vùng vẽ chỉ là đồ hoạ của terra-draw, không phải layer. Bản 1 của CR-10 tô cả vùng **một màu theo mean**; người dùng xem mockup và nói không đúng ý: cần thấy **chỗ nào mạnh, chỗ nào yếu bên trong vùng**.  
**Yêu cầu (người dùng, 31/12/2026):** mỗi lần tính (NDVI bây giờ, chỉ số khác sau này), ngoài số liệu còn tạo một layer vector phủ lên vùng đã tính, tô màu theo giá trị để nhìn ra vùng mạnh/yếu; click vào một điểm trong vùng thì hiện giá trị tại điểm đó.  
**Phạm vi:** Map Viewer (route `/`). Raster Viewer cũ không đổi.

Tài liệu này bổ sung [`region-index-analysis-spec.md`](region-index-analysis-spec.md) (CR-09) và dùng lại mô hình layer của CR-04 ([`map-viewer-upgrade-spec.md`](map-viewer-upgrade-spec.md)), style vector của CR-08 ([`vector-style-control-spec.md`](vector-style-control-spec.md)), danh sách color ramp của CR-07 ([`raster-style-control-spec.md`](raster-style-control-spec.md)).

## 1. Mục tiêu

1. Mỗi lần tính thành công tự tạo một layer vector kết quả: vùng đã tính được chia thành các **polygon theo dải giá trị** (mỗi dải 0,1), tô màu theo dải trên một color ramp, kèm viền vùng.
2. Người dùng đổi được dải màu (color ramp) và độ đục vùng tô, như chọn ramp của layer raster.
3. Click vào một điểm trong layer kết quả mở popup: **giá trị chỉ số của pixel tại điểm đó** (đọc từ file gốc) và số liệu tổng của vùng.
4. Layer kết quả dùng được như layer vector khác: bật/tắt, độ mờ, thứ tự, phóng tới, gỡ khỏi map, giữ khi đổi basemap.

## 2. Phạm vi

**Làm:**
- Backend: response `POST /api/rasters/{id}/analysis/index` trả thêm các polygon theo dải (`zones`) và geometry của vùng (BE-15, đã có); thêm endpoint đọc giá trị của một pixel.
- Frontend: layer kết quả (source GeoJSON trong bộ nhớ), tự tạo sau khi tính; tô theo dải bằng color ramp; chú giải; chọn ramp; popup khi click.
- Mockup: map tô theo dải, dòng layer kết quả có chú giải và khối Style, popup có giá trị pixel.

**Không làm:**
- Lưu layer kết quả lên server, tải lại sau khi tải lại trang, xuất file.
- Popup thuộc tính cho layer vector thường (dataset đã upload).
- Lớp màu raster NDVI (vẫn là mục để sau của CR-09 §11). Layer kết quả là **vector** (polygon theo dải), không phải ảnh tile.
- Chia dải khác 0,1, hoặc cho người dùng chọn số dải.
- Đổi màu theo từng dải riêng lẻ; chỉ đổi cả ramp.

## 3. Quyết định đã chốt

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Layer thể hiện gì | **(đổi ở bản 2)** Các polygon theo dải giá trị bên trong vùng đã tính: 20 dải đều 0,1 trên [−1, 1] (NDVI). Pixel liền nhau cùng dải gộp thành polygon (kể cả lỗ). Màu tô lấy từ color ramp theo dải. Kèm một viền vùng (geometry của vùng đã tính). Không vẽ pixel NoData |
| 2 | Lưu trữ | Chỉ trong phiên, không lưu lên server. Tải lại trang thì mất (như vùng vẽ, style CR-07/CR-08). Đổi basemap thì giữ |
| 3 | Khi nào tạo | Tự động sau **mỗi** lần tính thành công; là một phần bắt buộc của việc tính. Không có nút riêng. Lỗi, huỷ, request bị thay bằng request mới → không tạo |
| 4 | Popup | **(đổi ở bản 2)** Có. Click vào layer kết quả hiện **giá trị pixel tại điểm click** (backend đọc từ file gốc, cùng band và scale/offset đã tính) cùng số liệu tổng của vùng |
| 5 | Tính lại cùng raster và cùng vùng *(CR-13)* | Cùng **khoá layer** (`resultLayerKey`: raster và vùng, tức id vùng vẽ hoặc vector + fid; **không** gồm hình dạng vùng, band, scale/offset) với một layer kết quả **còn trên map** → thay kết quả của layer đó (dữ liệu, khung bao, kiểu hình học, thời điểm tính), giữ vị trí, hiện/ẩn, độ mờ, ramp, độ đục vùng tô và tên. Vậy kéo hoặc sửa vùng rồi tính lại, hay đổi band, scale/offset rồi tính lại, đều không để lại layer cũ. Vùng khác, raster khác hoặc layer cũ đã bị gỡ → tạo layer mới (giữ để so sánh hai ruộng hoặc hai thời điểm). Nhãn "Đã cũ" của tab Phân tích vẫn theo **toàn bộ** đầu vào (`analysisKey`) |
| 6 | Phạm vi popup | Chỉ layer kết quả. Layer vector thường không có popup |
| 7 | Tương phản màu | Màu ramp nhạt (vàng, xanh nhạt) khó nhìn trên nền sáng. Giảm nhẹ: độ đục vùng tô mặc định **0,8** (cao hơn vector thường 0,25), người dùng đổi ramp và độ đục ở khối Style. Mọi giá trị đều có chữ trong popup và dòng layer |
| 8 | Dữ liệu từ backend | Backend trả `zones` (polygon theo dải, WGS84) và `region.geometry` (BE-15) trong cùng response tính chỉ số. Frontend không dùng geometry của MapLibre, không tự chia dải. Giá trị pixel khi click cũng do backend đọc (mục 5): trình duyệt không có số NDVI của từng pixel, tile chỉ là ảnh đã stretch |
| 9 | Chọn màu | **(đổi ở bản 2)** Layer kết quả **không có ô chọn một màu**; có ô **Dải màu** (color ramp của server, mặc định theo chỉ số: NDVI `rdylgn`) và **Tô vùng** (độ đục). Đổi ramp chỉ đổi paint, không gọi API |
| 10 | Vùng lớn | Polygon theo dải chỉ lập trên lưới tối đa `MAX_ZONE_PIXELS` pixel và `MAX_ZONE_VERTICES` đỉnh (mục 4.3). Vượt thì đọc thô hơn và ghi nhãn "ước lượng"; số liệu thống kê của vùng không đổi |
| 11 | Quy trình | Spec + task + mockup SH-06 duyệt trước khi code. BE-16, BE-17 làm trước (không phụ thuộc giao diện) |

## 4. Polygon theo dải (BE-16)

### 4.1. Dải

- NDVI: `min = −1`, `max = 1`, `step = 0,1` → 20 dải, chỉ số dải `zone = 0…19` (gọi là `zone`, không phải `band`, để không lẫn với band của raster). Bảng theo chỉ số ở backend (chỉ số khác thêm một dòng).
- Dải của giá trị `v`: `zone = clamp(floor((v − min) / step + 1e-5), 0, 19)`. Dung sai `1e-5` (theo đơn vị dải) bù sai số `float32`: không có nó, NDVI −0,2 lưu ở `float32` cho `(−0,2 + 1) / 0,1 = 7,9999…` và rơi xuống dải 7 thay vì 8 (tương tự 0,7 → 16, −0,6 → 3). Giá trị ngoài khoảng (đã đếm ở `outOfRange`) dồn vào dải đầu hoặc cuối; `v = 1` thuộc dải 19. Một hàm duy nhất dùng cho cả polygon và endpoint pixel (mục 5), để màu trên map và giá trị trong popup không lệch dải.
- Dải gồm giá trị từ `min` của dải đến dưới `max` của dải (dải cuối gồm cả `max`).

### 4.2. Response

`zones` được thêm vào response của `POST /api/rasters/{id}/analysis/index` (request không đổi):

```json
"zones": {
  "min": -1, "max": 1, "step": 0.1,
  "decimation": 1, "estimated": false,
  "geojson": { "type": "FeatureCollection", "features": [
    { "type": "Feature", "geometry": { "type": "MultiPolygon", "coordinates": ["…"] },
      "id": 15, "properties": { "zone": 15, "min": 0.5, "max": 0.6, "mid": 0.55, "pixels": 1204 } }
  ] }
}
```

- `zones.geojson` là FeatureCollection: một feature cho mỗi dải **có pixel**, `id` = chỉ số dải, `MultiPolygon` (gộp mọi polygon của dải), WGS84, 2 chiều, toạ độ làm tròn tới 7 chữ số thập phân. Dải không có pixel không có feature.
- `pixels` = số pixel của dải trên lưới đã dùng; `mid` = trung điểm của dải (frontend tô màu theo `mid`).
- Pixel thuộc vùng (tâm pixel nằm trong polygon, như CR-09), hợp lệ (không NoData, không mẫu số 0, hữu hạn) mới thuộc dải. Hình theo biên pixel nên mép vùng có dạng bậc thang; viền vùng chính xác là `region.geometry`.
- `decimation`: hệ số thu nhỏ của lưới dải so với pixel của **file** (số nguyên ≥ 1); `estimated = decimation > 1`.

### 4.3. Giới hạn

- Lưới lập dải = lưới backend đã đọc để tính (đã chịu `MAX_ANALYSIS_PIXELS`). Nếu lưới đó lớn hơn `MAX_ZONE_PIXELS` (mặc định 1 000 000) thì lấy mẫu thưa theo hệ số nguyên (`nearest`) cho tới khi vừa.
- Nếu tổng số đỉnh của mọi polygon vượt `MAX_ZONE_VERTICES` (mặc định 150 000), lưới được thô thêm gấp đôi và lập lại, cho tới khi vừa. Luôn kết thúc (lưới tối thiểu 1 pixel).
- Số liệu của CR-09 (`stats`, `histogram`, `classes`, `pixels`, `region` …) **không** bị ảnh hưởng: vẫn tính trên lưới đọc, không phải lưới dải.
- Kích thước response: tối đa vài MB (đỉnh × ~20 byte); chấp nhận. Không cache, không ghi storage.
- Biến môi trường mới: `MAX_ZONE_PIXELS`, `MAX_ZONE_VERTICES` (số nguyên dương).

### 4.4. Geometry của vùng (BE-15, đã làm)

`region.geometry` như spec bản 1: GeoJSON `Polygon`/`MultiPolygon`, WGS84, 2 chiều, trước khi thêm đỉnh. Dùng làm viền vùng. Không đổi.

## 5. Giá trị pixel (BE-17)

`POST /api/rasters/{id}/analysis/index/pixel`

Request:

```json
{
  "index": "ndvi",
  "bands": { "red": 3, "nir": 4 },
  "scaling": { "red": { "scale": 1, "offset": 0 }, "nir": { "scale": 0.0001, "offset": -0.1 } },
  "point": { "lon": 105.0042, "lat": 20.7931 }
}
```

- `index`, `bands`, `scaling`: kiểm tra và hiểu như ở `analysis/index` (CR-09 §6.1). Frontend luôn gửi cả hai `scaling` bằng giá trị đã dùng khi tính (`response.scaling`), nên cùng số với kết quả.
- `point`: số hữu hạn, lon trong −180…180, lat trong −90…90, WGS84.

Response 200:

```json
{ "index": "ndvi", "status": "ok", "value": 0.5432, "zone": { "zone": 15, "min": 0.5, "max": 0.6, "mid": 0.55 },
  "pixel": { "col": 210, "row": 38 }, "outOfRange": false }
```

- `zone` dùng cùng hàm chia dải với mục 4.1.
- `status`: `ok` | `nodata` (pixel bị mask ở một trong hai band, hoặc giá trị không hữu hạn) | `zeroDenominator` | `outsideRaster` (điểm không rơi vào pixel nào của raster). Khác `ok` thì `value`, `zone`, `outOfRange` là `null`/`false`; `pixel` chỉ có khi điểm nằm trong raster.
- Đọc đúng **một pixel của file gốc** (không đọc thu nhỏ), qua CRS của raster. Giá trị = công thức chỉ số trên giá trị vật lý (cùng hàm với `analysis/index`).
- Lỗi dùng mã đã có: `RASTER_NOT_FOUND` 404, `INVALID_ANALYSIS_PARAMS` 422, `RASTER_NOT_GEOREFERENCED` 422, `FILE_TOO_LARGE` 413, `INTERNAL_ERROR` 500. Không kiểm tra điểm có nằm trong vùng đã tính hay không.

## 6. Layer kết quả (FE-36)

### 6.1. Mô hình

- `LogicalLayer` vẫn `kind: 'vector'`, thêm trường `result` (chỉ có ở layer kết quả; đã có từ bản 1): `layerKey` (CR-13, trước là `analysisKey`), chỉ số, thuộc tính phẳng (mục 6.3). Thêm `resultStyle` (`rampId`, `fillOpacity`) thay cho `vectorStyle` của layer này. Không thêm `LayerKind` mới.
- `datasetId` = `result-{n}` (n tăng dần trong phiên, không dùng lại). Không bao giờ gửi lên API. Không trùng id dataset thật (UUID).
- Source: `{ type: 'geojson', data }` trong bộ nhớ gồm:
  - các feature dải (mục 4.2) với `kind: 'zone'`;
  - một feature vùng: `region.geometry` với `kind: 'region'`, `id = 1000` (ngoài 0…19), thuộc tính phẳng của kết quả (mục 6.3).
- Style layer (dưới lên): `-hit` (fill trên feature vùng, `fill-opacity: 0`: vùng nhận click và rê chuột, kể cả chỗ NoData không tô), `-fill` (dải: `fill-color` data-driven theo `mid` bằng `interpolate` trên ramp đã chọn, `fill-opacity` = độ đục vùng tô × độ mờ layer), `-casing` và `-outline` (viền vùng hai nét để đọc được trên mọi nền; chi tiết ở mockup). Không có style layer point/line.
- `bounds` = khung bao của `region.geometry`. `geometryTypes` = `['Polygon']` hoặc `['MultiPolygon']` theo vùng.
- Layer mới nằm trên cùng các overlay (như layer mới khác); vùng vẽ và lớp tô feature đang chọn vẫn nằm trên nó (quy tắc CR-09 §7.1).

### 6.2. Tên

`{Tên chỉ số} · {nhãn vùng} · {tên raster}`, ví dụ `NDVI · Vùng 1 · sentinel2_small.tif`. Nhãn vùng như thẻ kết quả CR-09 ("Vùng 2", nhãn feature hoặc "Feature 5"). Trùng tên với layer kết quả khác đang có → thêm ` (2)`, ` (3)`…

### 6.3. Thuộc tính

Thuộc tính phẳng của kết quả (nằm trên feature viền vùng và trong `LogicalLayer.result.properties`; popup và khối Kết quả đọc từ đây):

| Nhóm | Trường |
|---|---|
| Chỉ số | `index`, `indexName` |
| Đầu vào | `rasterId`, `rasterName`, `bandRed`, `bandNir`, `scaleRed`, `offsetRed`, `scaleSourceRed`, `scaleNir`, `offsetNir`, `scaleSourceNir` |
| Vùng | `regionLabel`, `regionSource` (`drawn` \| `feature`), `vectorId`, `fid` (khi nguồn là feature) |
| Kết quả | `mean`, `median`, `min`, `max`, `std`, `p10`, `p90`, `pixelsValid`, `pixelsInRegion`, `pixelsNodata`, `pixelsZeroDenominator` (thêm ở CR-11, [spec](map-viewer-refinements-spec.md) §5.2), `regionAreaM2`, `validAreaM2`, `coverage`, `outOfRange`, `estimated`, `class_{id}` (% theo lớp ngưỡng) |
| Dải | `zonesEstimated`, `zonesDecimation` |
| Thời điểm | `computedAt` (ISO 8601) |

Feature dải chỉ có `kind`, `zone`, `min`, `max`, `mid`, `pixels`.

**Sửa bởi CR-11 ([`map-viewer-refinements-spec.md`](map-viewer-refinements-spec.md) §5):** thêm `pixelsNodata`, `pixelsZeroDenominator` vào nhóm Kết quả; dòng "pixel hợp lệ / trong vùng" ở mục 8.2 đổi thành "Diện tích tính: … (… pixel)" và dòng "Bỏ qua …" khi có pixel bị loại.

### 6.4. Những nơi phải loại layer kết quả

- Chọn feature từ vector layer (CR-09 §7.3, `featurePick.ts`): layer kết quả không có dataset trên server (đã làm ở bản 1).
- Trạng thái "đã thêm" của tab Dataset và mọi nơi gọi API theo `datasetId`.
- Phân tích không lấy layer kết quả làm nguồn vùng. Muốn tính lại thì dùng vùng gốc.

### 6.5. Vòng đời

- Layer kết quả là **ảnh chụp lúc tính**. Sửa/xoá vùng vẽ, bỏ chọn feature, gỡ raster, đổi band hay scale/offset đều không đổi layer kết quả và không đánh dấu "đã cũ" **cho đến khi bấm Tính lại** (CR-13: lúc đó, nếu cùng raster và cùng vùng, layer được thay kết quả; popup đang mở của layer đó bỏ mục cũ để không hiện giá trị cũ). Popup vẫn đọc pixel từ raster theo `rasterId` đã lưu; raster đã bị xoá trên server thì mục giá trị pixel báo lỗi (mục 8.3).
- Gỡ bằng menu ⋯ → mất hẳn (không có dataset để thêm lại); không hỏi xác nhận, như layer khác.
- Không giới hạn số layer kết quả.

## 7. Màu

- Mỗi chỉ số có ramp mặc định ở frontend (module thuần): `ndvi → { ramp: 'rdylgn', min: −1, max: 1 }` (đã có từ bản 1; giữ). Chỉ số mới thêm một dòng.
- `fill-color` = `['interpolate', ['linear'], ['get', 'mid'], v₀, c₀, v₁, c₁, …]`, với `vᵢ = min + vị_trí_stop × (max − min)` và `cᵢ` là màu của stop (ramp lấy từ `GET /api/render/ramps`, `useRamps`). `interpolate` cần đầu vào tăng ngặt: stop trùng vị trí bị bỏ (giữ stop sau); ramp chỉ một stop thì dùng màu đó cho mọi dải.
- Ramp chưa tải được → dùng ramp RdYlGn dự phòng đặt trong code, **bản sao đúng 11 màu của server** (`backend/app/services/ramps.py`), nên màu giống hệt và không cần áp lại khi ramp tải xong. Ô Dải màu chỉ có danh sách khi đã tải được ramp.
- Đổi ramp ở khối Style: `setPaintProperty('fill-color', …)`, không gọi API. Danh sách ramp là danh sách của server.
- Độ đục vùng tô mặc định 0,8 (khoảng 0–1, bước 0,05, như `Tô vùng` của CR-08).
- "Khôi phục mặc định": ramp mặc định của chỉ số và độ đục 0,8.
- Tính lại cùng raster và cùng vùng (mục 3 #5, CR-13) không đổi ramp, độ đục, hiện/ẩn và tên người dùng đã chọn.

## 8. Giao diện (theo mockup SH-06; FE-35, FE-37)

### 8.1. Dòng layer

- Ô màu của dòng là **dải gradient của ramp đang chọn** (thay ô một màu).
- Dòng phụ: `Kết quả NDVI · mean 0,54` thay cho "Vector"; thêm "ước lượng" khi `estimated`.
- Dòng mở rộng (từ trên xuống): khối **Kết quả** (mục 8.2), Opacity, khối **Style** (Dải màu, Tô vùng, Khôi phục mặc định). Khối Style của layer kết quả không có Màu, Độ dày nét, Cỡ điểm.

### 8.2. Khối Kết quả và chú giải

- Chú giải: thanh gradient của ramp từ −1 đến 1 với nhãn −1, 0, 1 (và tên ramp). Nhãn cho người đọc màn hình: "Thang màu NDVI từ −1 đến 1".
- Số liệu: cùng nội dung popup (mục 8.3) trừ phần giá trị pixel: mean, median, min, max, pixel hợp lệ / trong vùng, diện tích, tỷ lệ theo lớp, nhãn "ước lượng", cảnh báo `outOfRange`, cảnh báo `coverage < 0,95` như thẻ kết quả CR-09. Định dạng số `vi-VN`, `tabular-nums`, dùng hàm của `lib/analysis.ts`.
- Lưới dải thô hơn file (`zones.estimated`, mục 4.3): huy hiệu "Ước lượng" và một câu dưới chú giải ("Màu trên bản đồ vẽ từ ảnh đã giảm độ phân giải n lần. Giá trị pixel trong popup đọc từ file gốc."). Dòng phụ chỉ ghi "ước lượng" khi số liệu thống kê là ước lượng (`estimated`). Bổ sung ở INT-06, vì kết quả nghiệm thu #8 cần nhãn cho lưới dải.
- Đây là đường bàn phím để đọc số liệu.

### 8.3. Popup

- **Mở:** click chuột trên map khi không ở chế độ vẽ, sửa vùng hay chọn feature. Lấy mọi layer kết quả **đang hiện** có vùng chứa điểm click (`queryRenderedFeatures` trên lớp `-hit`, nên click vào chỗ NoData trong vùng vẫn mở popup), theo thứ tự layer từ trên xuống. Không có layer kết quả dưới điểm click → không mở (popup đang mở thì đóng).
- Con trỏ đổi thành `pointer` khi rê trên layer kết quả (chỉ khi không ở chế độ khác).
- **Mỗi mục:** tên layer; **giá trị pixel** tại điểm click (số lớn, ô màu = màu của ramp đang chọn tại `mid` của `zone` trong response, giống màu trên map; `dải 0,5 đến 0,6`); rồi số liệu tổng của vùng (như mục 8.2). Kinh độ của điểm click được đưa về −180…180 trước khi gửi (bản sao thế giới của MapLibre). Hiện ngay phần số liệu, phần giá trị pixel có trạng thái:
  - đang đọc ("Đang đọc giá trị…", vùng `role="status"` luôn có trong DOM);
  - có giá trị;
  - `nodata` ("Pixel này không có dữ liệu"), `zeroDenominator` ("NIR + Red = 0, không tính được"), `outsideRaster` ("Điểm nằm ngoài raster");
  - lỗi mạng/server ("Không đọc được giá trị pixel", có nút Thử lại; câu theo mã lỗi như CR-09).
  Khi `estimated`, ghi chú "Màu dải vẽ từ bản đọc thu nhỏ; giá trị pixel đọc từ file gốc".
- Nhiều kết quả → danh sách, giới hạn chiều cao, cuộn được; mỗi mục một request, huỷ khi popup đóng hoặc click chỗ khác.
- **Đóng:** nút × (có nhãn), Esc, click chỗ trống trên map, bật chế độ vẽ/chọn feature, đổi basemap. Layer trong popup bị gỡ hoặc ẩn → bỏ mục đó; hết mục thì đóng.
- **Vị trí:** neo vào điểm click, đi theo khi kéo/zoom map; dùng `popoverPlacement` có sẵn để không tràn màn hình; giao diện `mv-float`, hai theme. Không thêm dependency.
- Không lấy focus khi mở (mở bằng chuột). Popup là vùng có nhãn (`role="dialog"`, không modal, `aria-labelledby`).

## 9. Không đổi

- Request của API tính chỉ số; các trường đang có của response (chỉ thêm `region.geometry`, `zones`).
- Tab Phân tích CR-09: thẻ kết quả, quy tắc "đã cũ", chọn raster/band/vùng.
- Layer vector thường (không popup, dòng phụ "Vector", khối Style CR-08), layer raster, đổi basemap, style CR-07, storage.

## 10. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Vùng lớn, nhiều dải nhiễu → response nặng, chậm | `MAX_ZONE_PIXELS`, `MAX_ZONE_VERTICES` (mục 4.3); đo thời gian và kích thước ở BE-16 với raster lớn nhất trong mẫu; nhãn "ước lượng" |
| Polygon theo biên pixel có dạng bậc thang | Chấp nhận; viền vùng chính xác bằng `region.geometry`; ghi ở mockup |
| Đường seam mảnh giữa các polygon kề nhau (khử răng cưa) | Chấp nhận nếu không nổi bật; xem ở mockup và Chrome (FE-36) |
| Giá trị pixel lệch dải so với màu (lưới thô hơn file) | Một hàm chia dải ở backend; nhãn "ước lượng" khi `decimation > 1` |
| Layer kết quả lọt vào nơi gọi API theo `datasetId` | Mục 6.4; test Vitest cho bộ lọc; kiểm trên Chrome danh sách chọn feature |
| Click popup xung đột chế độ vẽ/chọn feature | Popup chỉ chạy khi không ở chế độ nào khác (một chế độ tương tác tại một thời điểm, CR-09 §9) |
| Màu ramp nhạt khó nhìn trên nền sáng | Quyết định #7: độ đục mặc định 0,8, đổi ramp và độ đục được |
| Đổi basemap mất layer kết quả | Source trong bộ nhớ nằm trong `definitions` của `useLayers`, được thêm lại như overlay khác (đã có từ bản 1, test với map giả) |
| Nhiều layer chồng nhau khó đọc | Popup liệt kê mọi kết quả tại điểm click |
| Mỗi lần click gọi API | Chỉ cho các layer dưới điểm click; request 1 pixel, nhẹ; huỷ khi đóng |

**Rollback:** revert các commit CR-10. Không có dữ liệu lưu trên server; trường `zones` và `region.geometry` mới trong response bị client cũ bỏ qua; endpoint `pixel` là mới, không ảnh hưởng gì khác.

## 11. Tiêu chí nghiệm thu CR-10

Đạt 11/11 ngày 2026-12-31 (INT-06, bản demo build sạch + Chrome thật; bằng chứng ở [INT-06](../tasks/integration/INT-06-result-layer-acceptance.md)).

- [x] 1. Tính thành công (vùng vẽ và feature vector) → có layer kết quả trên cùng các overlay, dưới vùng vẽ; vùng được chia thành polygon theo dải 0,1, đúng dải với mẫu NDVI biết trước (kể cả lỗ, MultiPolygon); pixel NoData không bị tô; có viền vùng; lỗi/huỷ không tạo layer.
- [x] 2. Màu theo ramp tại dải; đổi Dải màu và Tô vùng đổi màu ngay, không gọi API; "Khôi phục mặc định"; chú giải đúng; ô màu của dòng là gradient của ramp.
- [x] 3. Click một điểm hiện giá trị pixel đúng (so với giá trị biết trước của mẫu) và dải của nó, kèm số liệu vùng; có đủ trạng thái đang đọc, không dữ liệu, ngoài raster, lỗi.
- [x] 4. Tính lại cùng raster và cùng vùng (kể cả vùng đã kéo, band hoặc scale đã đổi) thay kết quả của layer cũ (giữ thứ tự, hiện/ẩn, độ mờ, ramp, độ đục, tên) *(CR-13)*; vùng khác hoặc raster khác tạo layer mới.
- [x] 5. Bật/tắt, độ mờ, thứ tự, phóng tới, gỡ chạy như layer vector; đổi basemap qua mọi nền giữ layer kết quả; tải lại trang thì mất.
- [x] 6. Layer kết quả không có trong danh sách chọn feature, không gây request API theo `datasetId` giả.
- [x] 7. Popup mở, liệt kê nhiều kết quả, đóng đúng mục 8.3; không mở khi đang vẽ/chọn feature.
- [x] 8. Vùng lớn: đo thời gian và kích thước response, lưới dải bị giảm và có nhãn "ước lượng"; số liệu CR-09 không đổi.
- [x] 9. Bàn phím: khối Kết quả và khối Style trong dòng layer mở rộng; nhãn và focus đúng; axe không có lỗi `serious`/`critical` trên dòng layer kết quả và popup; hai theme; viewport 1366×768 và 1920×1080.
- [x] 10. pytest, Vitest, build pass; CR-09 (tab Phân tích), layer vector/raster thường, đổi basemap không đổi.
- [x] 11. README có mục layer kết quả và giới hạn (chỉ trong phiên, vùng lớn, màu nhạt).

## 12. Thay đổi so với bản 1 và task (thứ tự chung ở `tasks/README.md` §2 và §7.9)

Bản 1 (một polygon, một màu theo mean) bị thay. Phần đã làm dùng lại:

| Đã làm | Số phận |
|---|---|
| BE-15 `region.geometry` | Giữ; dùng làm viền vùng |
| FE-34 (layer trong bộ nhớ, `addResult` cập nhật theo khoá layer (`layerKey`, CR-13; bản đầu theo `analysisKey`), loại khỏi chọn feature, thêm lại khi đổi basemap, tên, thuộc tính phẳng) | Giữ phần khung; **FE-36** thay phần dữ liệu (nhiều polygon theo dải), phần màu (theo ramp, không theo mean) và style layer |
| SH-06 mockup bản 1 (chưa duyệt) | Làm lại theo bản 2 (cùng task SH-06, mở lại) |

| # | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|
| 1 | BE-15 | `region.geometry` (xong) | 45m | BE-13 |
| 2 | BE-16 | Polygon theo dải trong response tính chỉ số, mẫu NDVI có gradient | 180m | BE-15 |
| 3 | BE-17 | Endpoint giá trị pixel | 90m | BE-13 |
| 4 | SH-06 | Mockup bản 2: map theo dải, chú giải, khối Style, popup có giá trị pixel | 90m | — |
| 5 | FE-36 | Layer kết quả theo dải: dữ liệu, ramp, viền vùng (sửa FE-34) | 150m | BE-16 |
| 6 | FE-37 | Khối Kết quả, chú giải, Dải màu, Tô vùng trong dòng layer | 120m | FE-36, mockup SH-06 duyệt |
| 7 | FE-35 | Popup khi click, giá trị pixel | 180m | FE-36, BE-17, FE-37 (component số liệu), mockup SH-06 duyệt |
| 8 | INT-06 | Regression, README, nghiệm thu CR-10 | 120m | tất cả |

Còn lại ~930 phút ≈ 15,5 giờ (chưa tính thời gian chờ duyệt mockup). BE-16, BE-17 và SH-06 làm song song; FE-36 không chờ mockup.
