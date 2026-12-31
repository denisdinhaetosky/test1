# Map Viewer — Đặc tả chỉnh hiển thị raster khi xem (CR-07)

**Ngày:** 29/12/2026  
**Bối cảnh:** lúc upload, backend tự chọn cách hiển thị raster (mode `rgb`/`rgba`/`gray`/`palette`/`fallback-gray`) và tính stretch P2–98 riêng từng band từ thumbnail. Kết quả được lưu trong `metadata.render` và dùng cho mọi tile ([tasks/README.md §3](../tasks/README.md#3-quyết-định-đã-chốt-ngoài-spec)). Người xem hiện không có cách nào đổi những thiết lập này.  
**Yêu cầu:** giữ nguyên cách chọn tự động lúc upload làm **mặc định**. Khi xem raster trên Map Viewer, người dùng đổi được **mode** (chỉ chọn trong danh sách) và **stretch** (chọn preset hoặc kéo mức min/max).  
**Phạm vi:** Map Viewer (route `/`). Raster Viewer cũ (`/raster-viewer`), thumbnail và tile legacy giữ nguyên.

Tài liệu này bổ sung [`map-viewer-upgrade-spec.md`](map-viewer-upgrade-spec.md) và [`map-viewer-redesign-spec.md`](map-viewer-redesign-spec.md) (CR-06). Phần giao diện nằm trong dòng layer mở rộng của CR-06 §7.3.

> **Sửa bởi CR-11 (31/12/2026, [`map-viewer-refinements-spec.md`](map-viewer-refinements-spec.md) §6):** min/max **theo từng kênh** ở mode RGB (thay "một mức chung" ở §2, §3 #5, §4.1, §4.2, §6.3, §11 #3); preset tính theo band của từng kênh; "Không stretch" tạm ẩn; "Custom" (Tùy chỉnh) chỉ có trong danh sách khi đang chỉnh tay; câu mô tả preset; URL map tile nhận một hoặc nhiều số `min`/`max`; stretch dự phòng (không có `min`/`max`) theo từng band. Phần còn lại của tài liệu giữ nguyên.

## 1. Mục tiêu

1. Người xem đổi được mode và stretch của từng raster layer trên bản đồ, thấy kết quả trên tile thật.
2. Mọi mode chọn được trên mọi raster, để dùng cho việc kiểm tra dữ liệu.
3. Không thay đổi mặc định đã lưu trên server; người khác xem không bị ảnh hưởng.
4. Có nút "Khôi phục mặc định" để về đúng cách hiển thị lúc upload.

## 2. Phạm vi

**Làm:**
- Backend: endpoint thống kê theo band, endpoint danh sách color ramp, tham số style trên URL map tile.
- Frontend: state style theo layer, đồng bộ URL tile với MapLibre, khối "Style" trong dòng layer raster mở rộng.

**Không làm:**
- Lưu style lên server, đổi `metadata.render`, đổi thumbnail hay tile legacy.
- Ghi nhớ style sau khi tải lại trang (danh sách layer hiện cũng không được ghi nhớ).
- Hillshade, mode RGBA riêng, band math (NDVI…), thang màu do người dùng tự tạo.
- Min/max riêng từng band khi chỉnh tay (chỉ một mức chung cho cả ảnh).
- Preset P1–99 và P5–95.

## 3. Quyết định đã chốt (29/12/2026)

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Mặc định | Giữ cách chọn lúc upload (mode tự chọn + P2–98 riêng từng band). Không bao giờ đổi mặc định trên server |
| 2 | Danh sách mode | Không phụ thuộc loại ảnh: mọi mode chọn được trên mọi raster |
| 3 | Mode được làm | RGB (chọn band), Gray (chọn band), Palette, Color ramp, Gray đảo ngược |
| 4 | Preset stretch | Mặc định, Min–Max, P2–98, Mean ± 2σ, Không stretch, Custom |
| 5 | Min/max khi chỉnh | **Một mức chung cho cả ảnh** (RGB dùng cùng min/max cho 3 band) |
| 6 | Lưu style | Chỉ trong phiên, theo layer. Tải lại trang hoặc gỡ layer rồi thêm lại → mặc định |
| 7 | Nút khôi phục | Có: "Khôi phục mặc định" |
| 8 | Phạm vi | Chỉ Map Viewer |
| 9 | Cách áp dụng | Tham số style trên URL map tile; backend render bằng `render.to_png` hiện có (phương án A) |
| 10 | Thống kê | Ước lượng từ ảnh thu nhỏ (cạnh dài 512 px, giống P2–98 hiện tại), ghi rõ "ước lượng" trên UI |
| 11 | Thứ tự làm | Xen kẽ với CR-06: mockup chung, BE và logic FE làm trong lúc chờ duyệt mockup, một lần nghiệm thu chung ([tasks/README.md §7.6](../tasks/README.md#76-cr-07--chỉnh-hiển-thị-raster-khi-xem)) |

Danh sách color ramp ở mục 4.3 là **đề xuất**, được duyệt cùng mockup ở SH-03.

## 4. Khái niệm

### 4.1. Mode

| Mode | Giá trị API | Band | Hiển thị | Ảnh không "hợp" mode |
|---|---|---|---|---|
| RGB | `rgb` | 3 band R, G, B (có thể trùng nhau) | Ghép màu, cùng một min/max cho 3 band | Ảnh 1–2 band: chỉ chọn được band đang có, ví dụ R=G=B=1 → ảnh xám |
| Gray | `gray` | 1 band | Xám, đen = min, trắng = max | — |
| Gray đảo ngược | `gray-inverted` | 1 band | Như Gray nhưng trắng = min, đen = max | — |
| Palette | `palette` | Band 1 | Tô theo bảng màu trong file, không stretch | File không có bảng màu: hiển thị như Gray band 1 với preset P2–98, kèm thông báo "File không có bảng màu, đang hiển thị dạng Gray." |
| Color ramp | `ramp` | 1 band | Tô theo dải màu (mục 4.3), min → đầu dải, max → cuối dải | — |

- `rgba` và `fallback-gray` của lúc upload không phải mode riêng khi chỉnh: `rgba` là RGB (vùng alpha vẫn trong suốt qua dataset mask, như mọi mode); `fallback-gray` là Gray band 1.
- Vùng NoData, mask, alpha luôn trong suốt ở mọi mode (giữ quy tắc hiện tại).
- Ánh xạ mode lúc upload sang mode chỉnh: `rgb`/`rgba` → RGB với `render.bands`; `gray`/`fallback-gray` → Gray band 1; `palette` → Palette.

### 4.2. Preset stretch

Áp dụng cho mọi mode trừ Palette (Palette ẩn khối stretch).

| Preset | Giá trị API | Min / max | Ghi chú |
|---|---|---|---|
| Mặc định | (không gửi `min`/`max`) | `metadata.render.stretch` riêng từng band; `null` (uint8) → cắt 0–255 | Chỉ có khi mode và band trùng với lúc upload |
| Min–Max | `min`, `max` | min và max của các band đang dùng, gộp chung | Ước lượng |
| P2–98 | `min`, `max` | Percentile 2 và 98 của các band đang dùng, gộp chung | Khác "Mặc định" ở chỗ dùng một mức chung |
| Mean ± 2σ | `min`, `max` | `mean − 2·std`, `mean + 2·std`, cắt trong [min, max] của dữ liệu | Như QGIS |
| Không stretch | `min=0`, `max=255` | 0 và 255 | Giá trị gốc cắt trong 0–255; dữ liệu 16-bit hoặc float sẽ gần như trắng, đúng như mong đợi khi kiểm tra |
| Custom | `min`, `max` | Do người dùng kéo hoặc gõ | Tự chuyển sang Custom khi chỉnh tay |

### 4.3. Color ramp (đề xuất, duyệt cùng mockup)

| Id | Tên | Kiểu | Dùng cho | Nguồn |
|---|---|---|---|---|
| `viridis` | Viridis | Tuần tự | Mặc định của mode Color ramp; đọc được với người mù màu | matplotlib (CC0) |
| `inferno` | Inferno | Tuần tự | Nhiệt độ, cường độ | matplotlib (CC0) |
| `terrain` | Terrain | Tuần tự | DEM, độ cao | matplotlib (license matplotlib) |
| `spectral` | Spectral | Phân kỳ | Dữ liệu có điểm giữa. Chiều: min = đỏ, max = xanh dương (thứ tự ColorBrewer/QGIS, chốt 29/12/2026) | ColorBrewer (Apache 2.0) |
| `rdylgn` | RdYlGn | Phân kỳ | NDVI, chỉ số thực vật | ColorBrewer (Apache 2.0) |

- Mỗi ramp khai báo bằng các điểm màu (stop) trong một module backend duy nhất. Backend nội suy thành bảng 256 màu. Frontend lấy danh sách và stop qua API để vẽ dải xem trước, không chép lại giá trị.
- Không thêm dependency (không dùng matplotlib). README ghi nguồn và license của từng ramp.

## 5. Quy tắc hành vi

1. **Lần đầu thêm layer:** style = mặc định (mode theo mục 4.1, preset "Mặc định"). URL tile giữ nguyên như hiện tại, nên ảnh và cache không đổi.
2. **Đổi mode hoặc band:**
   - Mode và band trùng lúc upload → preset "Mặc định".
   - Khác → preset P2–98 tính cho band mới (gọi lại thống kê).
   - Khi đang ở Custom, đổi mode/band cũng về P2–98, vì khoảng giá trị cũ có thể vô nghĩa với band mới.
   - Đổi giữa Gray, Gray đảo ngược và Color ramp mà giữ nguyên band thì giữ nguyên preset và min/max.
3. **Đổi ramp:** giữ nguyên stretch.
4. **Chỉnh tay:** kéo slider hoặc gõ số → preset Custom. Luôn giữ `min < max`: kéo min vượt max thì min dừng ở `max − bước` (và ngược lại). Ô số cho gõ giá trị ngoài khoảng của slider; giới hạn trong khoảng của kiểu dữ liệu (float: hữu hạn, |giá trị| ≤ 1e38).
5. **Khi nào gửi request tile mới:** 300 ms sau thay đổi cuối cùng, hoặc ngay khi thả slider (`change`). Không gửi trong lúc đang kéo.
6. **Khôi phục mặc định:** về mục 5.1. Nút disabled khi đang ở mặc định.
7. **Giữ style:** khi đổi basemap, đổi theme, đổi thứ tự, ẩn/hiện, opacity. Mất khi gỡ layer hoặc tải lại trang.
8. **Hai người cùng xem:** mỗi người thấy style của mình (không có trạng thái trên server).

## 6. API

Cập nhật `docs/api-contract.md` theo mục này.

### 6.1. Thống kê

`GET /api/rasters/{id}/stats?bands=1,2,3`

- `bands`: 1–3 chỉ số band, mỗi số trong `1..bandCount`, cách nhau dấu phẩy, được trùng. Sai → 422 `INVALID_RENDER_PARAMS`. Raster không tồn tại → 404 `RASTER_NOT_FOUND`.
- Tính trên ảnh đọc thu nhỏ (cạnh dài `THUMBNAIL_MAX_SIZE`, resampling `average`, dùng overview nếu có), chỉ lấy pixel hợp lệ (mask, NaN), **gộp giá trị của mọi band trong `bands`**.
- Response 200:

```json
{
  "bands": [1, 2, 3],
  "dtype": "uint16",
  "hasColormap": false,
  "estimated": true,
  "validCount": 251904,
  "min": 12, "max": 4071,
  "mean": 1180.4, "std": 402.7,
  "presets": {
    "minmax": {"min": 12, "max": 4071},
    "p2_98": {"min": 301, "max": 2950},
    "mean_std2": {"min": 374.9, "max": 1985.8}
  },
  "histogram": {"min": 12, "max": 4071, "counts": [0, 3, 18, "... 128 số"]}
}
```

- Không có pixel hợp lệ → `validCount: 0`, mọi preset `{"min": 0, "max": 1}`, `counts` toàn 0.
- `min == max` → `max = min + 1` (giống `compute_stretch`).
- Cache: file JSON trong `storage/{id}/cache/stats/s{STATS_VERSION}/{bands}.json`, ghi bằng `cached_file` (an toàn khi đồng thời). Header `Cache-Control: no-cache` + ETag.

### 6.2. Danh sách color ramp

`GET /api/render/ramps` → `{"items": [{"id": "viridis", "name": "Viridis", "stops": [[0, "#440154"], …, [1, "#fde725"]]}]}`. Thứ tự theo mục 4.3; mục đầu là mặc định. `Cache-Control: public, max-age=3600`.

### 6.3. Tham số style trên URL map tile

`GET /api/rasters/{id}/map-tiles/{z}/{x}/{y}.png?v=…&mode=…&bands=…&min=…&max=…&ramp=…`

| Tham số | Bắt buộc khi | Hợp lệ |
|---|---|---|
| `mode` | Có bất kỳ tham số style nào | `rgb`, `gray`, `gray-inverted`, `palette`, `ramp` |
| `bands` | `mode` khác `palette` | `rgb`: đúng 3 số; còn lại: đúng 1 số; mỗi số trong `1..bandCount` |
| `min`, `max` | Đi cùng nhau, không có với `palette` | Số hữu hạn, \|x\| ≤ 1e38, `min < max`. **Sửa bởi CR-11 (BE-18):** một số hoặc đúng bằng số band trong `bands`, từng cặp `min < max` (xem spec CR-11 §6.4) |
| `ramp` | `mode=ramp` | Id trong mục 4.3 |

- Không có tham số style → **giống hệt hiện tại** (byte, cache đĩa, header).
- Có `mode` nhưng không có `min`/`max` → stretch mặc định: dùng `metadata.render.stretch` nếu mode/band trùng lúc upload, ngược lại P2–98 từ mục 6.1. **Sửa bởi CR-11:** P2–98 của từng band, không gộp.
- `palette` khi file không có bảng màu → 422 `INVALID_RENDER_PARAMS` (frontend không gửi trường hợp này, xem mục 4.1).
- Tham số sai → 422 `INVALID_RENDER_PARAMS`, `detail` nêu tham số sai, không lộ đường dẫn hay stack trace.
- Resampling: `palette` dùng `nearest`; các mode khác như hiện tại (`average`/`bilinear`, kể cả quy tắc `MAX_AVERAGED_LEVELS`).
- Cache:
  - Tile có tham số style **không ghi vào cache đĩa**, để kéo slider nhiều lần không làm đầy đĩa.
  - URL đã chứa đủ tham số và `v` đúng version → `Cache-Control: public, max-age=31536000, immutable` (trình duyệt dùng lại khi quay lại cùng style). `v` thiếu hoặc lệch → `no-cache` như hiện tại.
- Tile trống (ngoài raster) vẫn trả ảnh trong suốt dùng chung.

## 7. Backend

- Module mới `backend/app/services/ramps.py`: định nghĩa ramp (stop), hàm tạo bảng 256 màu.
- Module mới `backend/app/services/stats.py`: đọc thu nhỏ theo band, tính thống kê gộp, cache.
- `render.py`: thêm đường render theo style (mode, min/max chung, ramp, đảo ngược). Đường render mặc định **không đổi**; `RENDER_VERSION` giữ 1.
- `map_tile.py`: nhận style đã kiểm tra, chọn resampling theo mode, bỏ cache đĩa khi có style.
- `api/rasters.py`: parse và kiểm tra tham số tại endpoint (trust boundary), router mới cho `/api/render/ramps`.
- Thumbnail, tile legacy, upload: không đổi.

## 8. Frontend

### 8.1. State và đồng bộ

- Module thuần `frontend/src/lib/rasterStyle.ts`: kiểu `RasterStyle` (`mode`, `bands`, `preset`, `min`, `max`, `ramp`), style mặc định từ metadata, áp preset từ thống kê, giữ `min < max`, kiểm tra "đang ở mặc định", tạo URL tile (không style → URL gốc, đúng thứ tự tham số để cache trình duyệt trúng).
- `api.ts`: `getRasterStats(id, bands, signal)`, `getRamps()`.
- `layerStack.ts`: `LogicalLayer` thêm `style?: RasterStyle` (chỉ raster), hàm `setStyle`.
- `layerSync.ts`: `applyStyle(map, layer)` gọi `setTiles([url])` của source khi URL khác URL đang dùng.
- `useLayers.ts`: khi thêm lại overlay sau đổi basemap (`flush`), source phải dùng URL theo style hiện tại, không dùng URL mặc định của definition.
- Debounce 300 ms và gửi ngay khi `change` (mục 5.5). Thống kê dùng `AbortController`: đổi band liên tục chỉ giữ request cuối.

### 8.2. Giao diện (trong dòng raster mở rộng, CR-06 §7.3)

```text
│ 👁 ▦ dem_3857.tif           ▲ ▼ ⋯ │
│   Opacity ━━━━━━━━━○ 80%          │
│   ── Style ─────────────────────  │
│   Mode    [Color ramp        ▾]   │
│   Band    [Band 1            ▾]   │
│   Ramp    [Viridis           ▾]   │
│           ▕████████████████▏      │  ← dải xem trước
│   Stretch [P2–98             ▾]   │
│           ▁▂▅█▇▅▃▂▁▁               │  ← histogram (ước lượng)
│   Min ━━○━━━━━━━━━━  [  301   ]   │
│   Max ━━━━━━━━━━○━━  [ 2950   ]   │
│   Thống kê ước lượng từ ảnh thu nhỏ│
│   [Khôi phục mặc định]            │
```

- Control:
  - Mode, Band (Gray/Gray đảo ngược/Color ramp), R/G/B (RGB, 3 ô chọn trên một hàng), Ramp, Stretch: `UiSelect` (`<select>` gốc style lại, thêm vào FE-16).
  - Min/Max: `UiSlider` + `<input type="number">`.
  - Khôi phục: `UiButton` `secondary`.
- Ẩn khối không dùng: Band khi RGB hoặc Palette; R/G/B khi không phải RGB; Ramp khi không phải Color ramp; Stretch, histogram, Min/Max khi Palette.
- Preset "Mặc định" chỉ có trong danh sách khi mode và band trùng lúc upload.
- Histogram: SVG cột đơn giản, `aria-hidden="true"`, hai vạch đánh dấu min/max hiện tại. Thông tin thật nằm ở slider và ô số.
- Số: `tabular-nums`; dtype nguyên → số nguyên, bước slider 1 (tối thiểu); float → 4 chữ số có nghĩa, bước = (max − min)/256.
- Raster không lên map được thì không có khối Style (không có layer).

### 8.3. Trạng thái

Đây là trạng thái tại chỗ của khối Style (như trạng thái của tab Dataset trong CR-06 §7.4), không phải thông báo, nên không dùng toast. Câu chữ đặt trong `frontend/src/lib/rasterStyleMessages.ts` kèm Vitest (quy ước `frontend/CLAUDE.md`).

| Trạng thái | Hiển thị |
|---|---|
| Đang tải thống kê | Khối Stretch hiện skeleton, select Stretch disabled; `role="status"` "Đang tải thống kê…" |
| Lỗi thống kê | Chữ `danger` "Không tải được thống kê." + nút "Thử lại"; Mode vẫn đổi được |
| Đang tải tile sau khi đổi style | Icon quay nhỏ cạnh tiêu đề "Style" + `role="status"` "Đang cập nhật hiển thị…" đến khi source tải xong |
| Lỗi tile | Lỗi layer như hiện tại (chữ `danger` dưới tên, từ `sourceHealth`) |
| Palette nhưng file không có bảng màu | Thông báo `warning` (mục 4.1) |
| Không có pixel hợp lệ | "Raster không có pixel hợp lệ để tính thống kê." Slider disabled |

### 8.4. Truy cập

- Mỗi control có nhãn đầy đủ kèm tên layer, ví dụ "Mode của dem_3857.tif", "Min stretch của dem_3857.tif", "Band đỏ của ortho.tif".
- Slider giữ phím gốc; `aria-valuetext` là số đã định dạng.
- Thông báo trạng thái qua live region luôn có trong DOM.
- Không truyền thông tin chỉ bằng màu (dải ramp luôn có tên).

## 9. Không đổi

- `metadata.render`, `RENDER_VERSION`, `MAP_RENDER_VERSION`, thumbnail, tile legacy, cache đĩa của tile mặc định.
- URL và nội dung tile mặc định; tile cache sẵn trong `storage/` vẫn dùng được.
- Raster Viewer cũ, upload, giới hạn, vector, basemap.

## 10. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Kéo slider sinh nhiều request render trên server | Chỉ gửi khi thả hoặc sau 300 ms; tile có style không ghi đĩa; đo thời gian render một màn hình tile (INT-04) |
| `setTiles` xoá tile cũ, map nháy trắng khi đổi style | Đo ở FE-21; nếu nháy rõ, thử giữ tile cũ đến khi tile mới tải xong (hai source luân phiên) và ghi lại quyết định |
| Thêm lại overlay sau đổi basemap dùng URL mặc định, mất style | Test với map giả trong `useLayers.spec.ts`; chạy lại K7 (đổi nền giữ overlay) có style |
| Thống kê từ ảnh thu nhỏ lệch so với dữ liệu thật (cực trị bị trung bình hoá) | Ghi "ước lượng"; ô số cho gõ ngoài khoảng |
| Gray trên dữ liệu phân loại dùng `average` trộn mã lớp | Chấp nhận (mục đích kiểm tra); ghi trong README |
| Raster nhiều band (ví dụ 200 band) làm danh sách band dài | `<select>` gốc cuộn được; chấp nhận |
| URL quá dài | Tối đa 3 band + 2 số + 1 id ramp: ngắn |

**Rollback:** revert các commit CR-07. Không đổi dữ liệu đã lưu; thư mục `cache/stats/` có thể xoá tay, vô hại.

## 11. Tiêu chí nghiệm thu CR-07

- [ ] 1. Thêm raster lên map: hiển thị và URL tile giống hệt trước CR-07.
- [ ] 2. Mọi mode (RGB, Gray, Gray đảo ngược, Palette, Color ramp) chọn được trên raster RGB, 1 band, palette, nhiều band không khai báo RGB; kết quả đúng mục 4.1 (kể cả Palette trên file không có bảng màu).
- [ ] 3. Preset Mặc định, Min–Max, P2–98, Mean ± 2σ, Không stretch, Custom cho min/max đúng mục 4.2; RGB dùng một mức chung. **Sửa bởi CR-11:** RGB theo từng kênh, "Không stretch" ẩn, Custom chỉ khi chỉnh tay (kiểm theo spec CR-11 §9 #5–#7).
- [ ] 4. Kéo slider hoặc gõ số → Custom; luôn `min < max`; không gửi request trong lúc kéo.
- [ ] 5. Khôi phục mặc định về đúng hiển thị lúc upload; disabled khi đang ở mặc định.
- [ ] 6. Style giữ khi đổi basemap, theme, thứ tự, ẩn/hiện, opacity; mất khi gỡ layer hoặc tải lại trang.
- [ ] 7. API: tham số sai → 422 `INVALID_RENDER_PARAMS`; tile có style không ghi cache đĩa; tile mặc định vẫn cache như cũ.
- [ ] 8. Trạng thái tải, lỗi, không có pixel hợp lệ hiển thị đúng mục 8.3.
- [ ] 9. Dùng được chỉ bằng bàn phím; nhãn đầy đủ; axe không có lỗi `serious`/`critical` trong khối Style.
- [ ] 10. Legacy, thumbnail, tile legacy không đổi; pytest, Vitest, build pass.
- [ ] 11. README và `docs/api-contract.md` cập nhật (cách dùng, nguồn ramp, giới hạn đã biết).
