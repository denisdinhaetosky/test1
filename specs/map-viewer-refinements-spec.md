# Map Viewer — Chỉnh sửa sau nghiệm thu (CR-11)

**Ngày:** 31/12/2026  
**Trạng thái:** hướng làm đã được người dùng chốt ngày 31/12/2026. Spec, task và mockup SH-07 cần duyệt trước khi làm phần giao diện. Làm trên nhánh `sp4-update1`, sau CR-10.  
**Bối cảnh:** người dùng nghiệm thu lại các phần đã làm (CR-04 … CR-10) và nêu 4 điểm:
1. Khi chuyển tới vị trí khác (phóng tới layer, vùng, feature), bản đồ bay (thu nhỏ rồi phóng to). Hiệu ứng đẹp nhưng phải chờ lâu, và bị đánh giá là chưa phù hợp.
2. Dòng "Pixel hợp lệ 133.608 / 133.608 · 1.336,1 ha" khó hiểu. Với dữ liệu thường gặp, hai số luôn bằng nhau.
3. Stretch chỉnh tay đang là một mức chung cho cả 3 band RGB (quyết định CR-07 §3 #5). Người dùng muốn chỉnh riêng từng band, phải rõ đang chỉnh band nào, và gọn.
4. Người dùng không phân biệt được "Tùy chỉnh" và "Không stretch", và chưa rõ stretch là gì.

**Phạm vi:** Map Viewer (route `/`). Raster Viewer cũ, thumbnail, tile legacy không đổi.

Tài liệu này sửa một phần [`raster-style-control-spec.md`](raster-style-control-spec.md) (CR-07) và [`analysis-result-layer-spec.md`](analysis-result-layer-spec.md) (CR-10) / [`region-index-analysis-spec.md`](region-index-analysis-spec.md) (CR-09). Chỗ bị sửa có ghi chú trỏ về đây.

## 1. Mục tiêu

1. Chuyển vị trí bản đồ mặc định là **tức thì**; ai muốn hiệu ứng bay thì bật trong mục Cài đặt.
2. Số liệu pixel của kết quả phân tích dễ hiểu, chỉ nói về pixel bị loại khi thật sự có.
3. Chỉnh stretch **riêng cho từng band** ở mode RGB, luôn thấy rõ band nào đang chỉnh, khối Style vẫn gọn.
4. Danh sách preset stretch chỉ gồm những lựa chọn có tác dụng; mỗi preset có một câu giải thích ngắn.

## 2. Phạm vi

**Làm:**
- Frontend: mục Cài đặt với lựa chọn "Chuyển vị trí"; áp cho mọi chỗ chuyển vị trí bản đồ.
- Frontend: dòng diện tích/pixel mới, giống nhau ở 3 nơi (tab Phân tích, khối Kết quả, popup).
- Backend: `min`/`max` riêng từng band trên URL map tile; stretch dự phòng (không có `min`/`max`) tính riêng từng band.
- Frontend: style raster có khoảng stretch riêng từng kênh; khối Style có hàng chọn kênh; danh sách preset mới; câu mô tả preset.
- Mockup SH-07 cho 3 phần giao diện trên.

**Không làm:**
- Thêm lựa chọn khác vào Cài đặt ngoài "Chuyển vị trí" (ví dụ "Trượt nhanh"). Để CR sau; cấu trúc phải cho phép thêm mà không sửa nơi gọi.
- Đưa nút đổi theme vào Cài đặt. Theme giữ ở chỗ cũ.
- Preset stretch theo kênh khác nhau (ví dụ R dùng P2–98, G dùng Min–Max). Một preset áp cho mọi kênh; chỉ chỉnh tay mới tách kênh.
- Gamma, độ sáng/tương phản, cân bằng màu tự động.
- Đổi `metadata.render`, `RENDER_VERSION`, `MAP_RENDER_VERSION`, tile mặc định, cache đĩa.

## 3. Quyết định đã chốt (31/12/2026)

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Chuyển vị trí | Mục **Cài đặt** (nút bánh răng ở đầu panel, popover). Lựa chọn **"Chuyển vị trí"**: "Chuyển ngay" (**mặc định**) / "Bay". Ghi nhớ trong `localStorage` |
| 2 | Áp ở đâu | **Cả 5 chỗ**: menu "Zoom tới layer"; tự phóng tới sau khi thêm dataset; tự phóng tới sau khi upload; phóng tới vùng vẽ / feature; phóng tới raster ở tab Phân tích |
| 3 | Dòng pixel | Thay "Pixel hợp lệ a / b · diện tích" bằng **"Diện tích tính: {diện tích} ({số} pixel)"**. Chỉ khi có pixel bị loại mới thêm dòng **"Bỏ qua …"** nêu số theo lý do (NoData, mẫu số bằng 0). Giống nhau ở tab Phân tích, khối Kết quả, popup |
| 4 | Stretch RGB | **Mỗi kênh R, G, B một khoảng min/max.** Preset áp cho cả 3 kênh, mỗi kênh tính theo thống kê **của band của nó**. Chỉnh tay chỉ đổi kênh đang chọn. Thay quyết định CR-07 §3 #5 ("một mức chung") |
| 5 | Chọn kênh | Hàng **"Chỉnh"** gồm 3 ô radio ghi kênh và band (`R · Band 3`), dòng dưới mỗi ô là khoảng hiện tại. Chỉ có ở mode RGB. Mode 1 band giữ giao diện cũ |
| 6 | Không stretch | **Tạm ẩn** khỏi danh sách preset với mọi kiểu dữ liệu. Logic giữ lại trong code để bật lại sau |
| 7 | Tùy chỉnh | Không chọn được trong danh sách. Chỉ hiện (và được chọn sẵn) khi người dùng đã chỉnh tay |
| 8 | Mô tả preset | Một câu ngắn dưới ô Stretch, giải thích preset đang chọn |
| 9 | Quy trình | Mockup SH-07 duyệt trước FE-38, FE-39, FE-41. BE-18 và FE-40 (logic) làm trong lúc chờ duyệt |

## 4. Chuyển vị trí (FE-38)

### 4.1. Hành vi

| Lựa chọn | Giá trị lưu | Cách gọi MapLibre | Câu mô tả trong Cài đặt |
|---|---|---|---|
| Chuyển ngay (mặc định) | `jump` | `fitBounds(…, { …, animate: false })`; điểm đơn: `jumpTo({ center, zoom })` | Bản đồ tới vị trí mới ngay, không có hiệu ứng. |
| Bay | `fly` | Như hiện tại (`fitBounds` / `flyTo` mặc định) | Thu nhỏ rồi phóng tới vị trí mới. Đi xa có thể mất vài giây. |

- Khung, padding, `maxZoom` giữ nguyên ở mọi chỗ (`padding: 40` + `maxZoom` của layer; `REGION_FIT` cho vùng và feature; `SINGLE_POINT_ZOOM` cho điểm đơn). Chỉ đổi cách chuyển.
- Đổi lựa chọn có hiệu lực ngay ở lần chuyển kế tiếp, không cần tải lại trang.
- Khóa `localStorage`: `mapViewer.cameraMotion`. Giá trị lạ, không có, hoặc storage bị chặn → `jump`. Ghi lỗi thì bỏ qua (như theme, `lib/theme.ts`).
- Trình duyệt bật "giảm chuyển động" (`prefers-reduced-motion`): MapLibre tự bỏ hiệu ứng, nên "Bay" cũng chuyển ngay. Giữ nguyên hành vi này, không cần câu riêng.
- Kéo, cuộn, nút zoom của MapLibre, đổi basemap: không đổi.

### 4.2. Một chỗ quyết định

- Module thuần `lib/cameraMotion.ts`: kiểu lựa chọn, danh sách lựa chọn (để thêm "Trượt nhanh" sau chỉ cần thêm một dòng), đọc/ghi storage, và hàm cho ra tùy chọn camera theo lựa chọn.
- Một composable giữ lựa chọn trong phiên, `MapView` tạo một lần và `provide`. `useLayers.zoomTo`, `useDraw.zoomTo`, `usePickFeature.zoomToSelected` đều đọc lựa chọn ở đây. Không có chỗ nào tự gọi `fitBounds`/`flyTo` mà bỏ qua lựa chọn.

### 4.3. Giao diện

- Nút `UiIconButton` id `mv-settings-button`, nhãn "Cài đặt", icon `Settings`, đặt ở đầu panel **trước** nút đổi theme.
- Popover `role="dialog"` tiêu đề "Cài đặt", giao diện `mv-float`, neo dưới nút. Trong đó nhóm "Chuyển vị trí" là `<fieldset>` có `<legend>`, các lựa chọn là `<input type="radio" name="cameraMotion">` gốc kèm câu mô tả (`aria-describedby`). Chọn là áp ngay, không có nút Lưu.
- Mở: focus vào radio đang chọn. Đóng: Esc, click ngoài, bấm lại nút; focus về `#mv-settings-button` (trừ khi click ngoài đã chuyển focus đi chỗ khác). Theo cách làm của `BasemapPicker`.
- Panel thu gọn thì nút không hiện; popover đang mở thì đóng.

## 5. Dòng diện tích và pixel (FE-39)

### 5.1. Nội dung

| Trường hợp | Hiển thị |
|---|---|
| Không có pixel bị loại (`valid = inRegion`) | `Diện tích tính: 1.336,1 ha (133.608 pixel)` |
| Có pixel bị loại | Dòng trên, thêm dòng chữ `text-muted`: `Bỏ qua 24 pixel: 20 không có dữ liệu (NoData), 4 có mẫu số bằng 0` |
| Chỉ có một lý do | `Bỏ qua 20 pixel không có dữ liệu (NoData)` hoặc `Bỏ qua 4 pixel có mẫu số bằng 0` |

- Diện tích = `region.validAreaM2` (diện tích các pixel hợp lệ), số pixel = `pixels.valid`. Số bỏ qua lấy từ `pixels.nodata` và `pixels.zeroDenominator` của response (CR-09 §6.1: `inRegion = valid + nodata + zeroDenominator`). Không tự tính lại từ hiệu hai số.
- Định dạng số và diện tích giữ hàm hiện có (`formatCount`, `formatArea`, `vi-VN`).
- Câu chữ cuối cùng được chốt ở mockup SH-07; đặt trong module messages kèm Vitest.

### 5.2. Ba nơi dùng chung

- Tab Phân tích (`AnalysisResult.vue`, đang tự dựng chuỗi), khối Kết quả và popup (`ResultSummary.vue` qua `resultSummary()`): dùng **một** hàm thuần cho ra hai dòng.
- Layer kết quả lưu thêm hai thuộc tính phẳng `pixelsNodata`, `pixelsZeroDenominator` (sửa bảng CR-10 §6.3). Layer kết quả chỉ tồn tại trong phiên nên không có dữ liệu cũ cần xử lý.
- Quy tắc "đã cũ" của tab Phân tích giữ nguyên (chữ chuyển `text-muted`).

## 6. Stretch theo từng band (BE-18, FE-40, FE-41)

### 6.1. Khái niệm (để ghi vào README và câu mô tả)

Màn hình chỉ có 256 mức sáng (0–255) cho mỗi kênh màu. Dữ liệu raster có thể là 8-bit (0–255), 16-bit (ảnh vệ tinh thường 300–3000) hoặc số thực (0–1, −1–1). **Stretch** chọn một khoảng [Min, Max] của dữ liệu và trải nó ra 0–255: giá trị ≤ Min hiện tối nhất, ≥ Max hiện sáng nhất, ở giữa chia đều. Ở mode RGB mỗi kênh (R, G, B) đọc một band, nên mỗi kênh cần khoảng riêng.

### 6.2. Kênh và khoảng

- **Kênh** là vị trí R, G, B của mode RGB (mode 1 band có một kênh). Khoảng stretch gắn với kênh, không gắn với số band: R = G = Band 1 vẫn là hai kênh, chỉnh riêng được.
- Style raster giữ **một khoảng mỗi kênh** (RGB: 3; mode khác: 1). Khoảng chưa biết (preset "Mặc định", hoặc đang chờ thống kê) như hiện nay.
- **Preset** (Min–Max, P2–98, Mean ± 2σ) đặt lại **cả mọi kênh**: kênh i lấy preset từ thống kê của band của kênh i.
- **Chỉnh tay** (slider hoặc ô số) chỉ đổi kênh đang chọn; preset thành "Tùy chỉnh"; các kênh khác giữ khoảng của chúng. Quy tắc `min < max` và kẹp giá trị (CR-07 §5.4) áp riêng từng kênh.
- **Đổi mode hoặc band:** như CR-07 §5.2, áp cho cả style: về "Mặc định" nếu trùng lúc upload, ngược lại P2–98 cho mọi kênh.
- **Khôi phục mặc định:** đặt lại cả style (mọi kênh).
- **"Mặc định"** vẫn không gửi `min`/`max`; server dùng `metadata.render.stretch` (đã là riêng từng band từ BE-02). Ô số và hàng "Chỉnh" hiện khoảng của từng kênh lấy từ `metadata.render.stretch`; dữ liệu 8-bit (`stretch = null`) hiện 0–255.
- Kênh đang chọn là trạng thái giao diện, không thuộc style, không vào URL. Mặc định là R; mất khi đóng dòng layer hoặc đổi mode.

### 6.3. Thống kê

- Frontend gọi `GET /api/rasters/{id}/stats?bands=N` **riêng cho từng band khác nhau** đang dùng (tối đa 3 request song song, mỗi request có `AbortController`; đổi band liên tục chỉ giữ lần cuối). Server đã cache theo band (`cache/stats/…/{band}.json`), nên không cần sửa endpoint.
- Histogram, khoảng của slider, dtype hiển thị theo band của **kênh đang chọn**.
- Trạng thái tải/lỗi (CR-07 §8.3) tính trên cả bộ: một band lỗi → lỗi, "Thử lại" tải lại band lỗi. Không có pixel hợp lệ: theo từng band của kênh đang chọn.
- Palette vẫn chỉ cần thống kê band 1 (`hasColormap`).
- Endpoint gộp nhiều band (`bands=1,2,3`) giữ nguyên cho tương thích; frontend không dùng nữa.

### 6.4. URL map tile (BE-18)

Sửa bảng tham số ở CR-07 §6.3 và `docs/api-contract.md`:

| Tham số | Hợp lệ |
|---|---|
| `min`, `max` | Đi cùng nhau, không có với `palette`. **Một số** (áp cho mọi band, như trước) **hoặc đúng bằng số band trong `bands`**, cách nhau dấu phẩy, ví dụ `bands=3,2,1&min=301,280,250&max=2950,2700,2400`. `min` và `max` phải cùng số phần tử. Mỗi số hữu hạn, \|x\| ≤ 1e38; **từng cặp** `min < max` |

- Sai số lượng, số sai định dạng, một cặp `min ≥ max` → 422 `INVALID_RENDER_PARAMS`, `detail` nêu tham số sai.
- Frontend luôn gửi một số mỗi kênh (RGB: 3 số; mode khác: 1 số). Thứ tự tham số trong URL không đổi (`mode, bands, min, max, ramp`), nên style bằng nhau cho URL bằng nhau.
- **Không có `min`/`max` và mode/band khác lúc upload:** stretch dự phòng đổi từ "P2–98 gộp" sang **P2–98 của từng band** (thống kê một band, cùng cache). Lý do: khớp với preset P2–98 mà frontend sẽ gửi khi thống kê về, nên ảnh không đổi màu giữa lúc chờ và lúc có số.
- Không có tham số style → **giống hệt hiện tại** (byte, cache đĩa, header). `RENDER_VERSION`, `MAP_RENDER_VERSION` không đổi.
- Cache trình duyệt: tile có style và `v` đúng là `immutable`. URL **không có `min`/`max`** của tổ hợp khác lúc upload đổi nội dung (gộp → từng band) mà URL không đổi, nên trình duyệt đã từng tải URL đó có thể còn ảnh cũ. Chỉ xảy ra trong lúc chờ thống kê (vài trăm ms) và chỉ trên máy đã dùng CR-07; chấp nhận, ghi ở README (tải lại cứng để xoá). Không tăng `MAP_RENDER_VERSION` vì việc đó làm mất cache đĩa của mọi tile mặc định.

### 6.5. Danh sách preset và mô tả

| Preset | Có trong danh sách khi | Câu mô tả (dưới ô Stretch) |
|---|---|---|
| Mặc định | Mode và band trùng lúc upload (như CR-07) | Dữ liệu 8-bit: "Giá trị gốc của ảnh 8-bit, không kéo giãn." Còn lại: "Khoảng tính lúc upload: bỏ 2% pixel tối nhất và 2% sáng nhất {của từng band / của band}." |
| Min–Max | Luôn (trừ Palette) | "Từ giá trị nhỏ nhất đến lớn nhất {của từng band / của band}. Vài pixel quá sáng hoặc quá tối có thể làm ảnh nhạt." |
| P2–98 | Luôn | "Bỏ 2% pixel tối nhất và 2% sáng nhất {của từng band / của band}." |
| Mean ± 2σ | Luôn | "Trung bình ± 2 độ lệch chuẩn {của từng band / của band}." |
| Tùy chỉnh | **Chỉ khi đang là Tùy chỉnh** | "Min/Max do bạn chỉnh tay." (RGB: "… chỉnh tay cho từng kênh.") |
| Không stretch | **Không bao giờ** (tạm ẩn, quyết định #6) | — |

- "{của từng band / của band}": RGB dùng "của từng band", mode 1 band dùng "của band".
- Câu mô tả là `<p>` chữ `text-xs text-muted`, liên kết với ô Stretch bằng `describedby` của `UiSelect`.
- Style đang ở preset `none` không thể xảy ra từ giao diện. Nếu có (code cũ), ô Stretch hiện như "Tùy chỉnh".

### 6.6. Giao diện khối Style ở mode RGB (theo mockup SH-07)

```text
│   Mode    [RGB                    ▾]   │
│   Band    R [3▾]  G [2▾]  B [1▾]        │
│   Stretch [P2–98                  ▾]   │
│           Bỏ 2% pixel tối nhất và 2% … │  ← câu mô tả
│   Chỉnh                                  │  ← nhãn nằm trên hàng ô (vừa khung 1024)
│   ┌──────────┬──────────┬──────────┐      │
│   │R · Band 3│G · Band 2│B · Band 1│      │  ← radio, ô đang chọn nền accent, dấu ✓
│   │ 301–2950 │ 280–2700 │ 250–2400 │      │
│   └──────────┴──────────┴──────────┘      │
│   ▁▂▅█▇▅▃▂▁▁  (histogram của R · Band 3)
│   Min ━━○━━━━━━━━━━  [  301   ]          │
│   Max ━━━━━━━━━━○━━  [ 2950   ]          │
│   Thống kê ước lượng từ ảnh thu nhỏ      │
│   [Khôi phục mặc định]                   │
```

- Hàng "Chỉnh": `<fieldset>` với `<legend>` "Chỉnh" (nhãn truy cập "Kênh đang chỉnh của {tên layer}"), 3 `<input type="radio">` gốc, mỗi nhãn gồm `R · Band 3` và khoảng đã định dạng (`formatStretchValue`). Phím ←/→ đổi kênh (hành vi gốc của radio). Ô đang chọn: nền accent nhạt, viền accent, chữ đậm; **không chỉ dựa vào màu** (chữ kênh luôn có, và có dấu chọn/viền dày hơn).
- Khoảng chưa có (đang tải) → "…". Đổi kênh không gửi request.
- Nhãn truy cập của slider và ô số ghi kênh khi ở RGB: "Min stretch kênh R (Band 3) của {tên layer}", "Giá trị Max stretch kênh B (Band 1) của {tên layer}". Mode 1 band giữ nhãn cũ. Đổi nhãn → cập nhật script kiểm tra (quy ước `frontend/CLAUDE.md`).
- Vạch min/max trên histogram là của kênh đang chọn.
- Không có hàng "Chỉnh" ở Gray, Gray đảo ngược, Color ramp, Palette.
- Chiều cao thêm so với hiện nay: khoảng 100 px ở RGB (nhãn + hàng "Chỉnh" 44 px + câu mô tả 2–3 dòng), khoảng 36 px ở mode 1 band (câu mô tả). Mockup SH-07 (31/12/2026) đặt nhãn "Chỉnh" phía trên hàng ô vì ở khung 1024 (panel 320 px) ba ô chỉ còn ~72 px nếu nhãn nằm bên trái và bị tràn.

## 7. Không đổi

- Tile mặc định (URL, byte, cache đĩa, header), `metadata.render`, `RENDER_VERSION`, `MAP_RENDER_VERSION`, thumbnail, tile legacy.
- Endpoint `/stats` (request, response, cache). Endpoint phân tích (request, response).
- Mode, ramp, debounce 300 ms và gửi ngay khi thả slider (CR-07 §5.5), giữ style khi đổi basemap/theme/thứ tự/ẩn hiện/opacity.
- Khung phóng tới (padding, `maxZoom`) ở mọi chỗ; theme; các lựa chọn khác của panel.
- Số liệu thống kê của kết quả phân tích; quy tắc "đã cũ"; popup.

## 8. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Chuyển ngay tới chỗ xa làm người dùng mất định hướng | Có lựa chọn "Bay" trong Cài đặt; khung phóng tới giữ nguyên |
| Một chỗ phóng tới quên đọc lựa chọn | Một hàm duy nhất cho tùy chọn camera; Vitest cho cả 3 composable với map giả (đếm `animate`) |
| Stretch từng band làm màu ảnh RGB khác trước (lệch tông so với P2–98 gộp) | Đúng mong muốn của người dùng và khớp "Mặc định" lúc upload; ghi ở README |
| 3 request thống kê thay vì 1 | Server cache theo band; song song; chỉ lần đầu mỗi band |
| Trình duyệt còn tile cũ (gộp) cho URL không có `min`/`max` | Chỉ trong lúc chờ thống kê; ghi README (mục 6.4) |
| Nhãn truy cập đổi làm hỏng script kiểm tra cũ | Ghi trong FE-41; cập nhật script ở INT-07 |
| INT-04 (tạm dừng) đang kiểm "RGB một mức chung" của CR-07 §11 #3 | CR-07 §11 #3 sửa theo CR-11; INT-04 kiểm theo bản mới khi làm tiếp |
| Khối Style dài hơn | Chỉ thêm ~44 px ở RGB; duyệt ở mockup |

**Rollback:** revert các commit CR-11. Không có dữ liệu lưu trên server. API tương thích ngược: một số `min`/`max` vẫn hợp lệ; client cũ không gửi nhiều số. Khóa `mapViewer.cameraMotion` vô hại nếu code cũ không đọc.

## 9. Tiêu chí nghiệm thu CR-11

- [ ] 1. Mặc định (chưa từng chọn): cả 5 chỗ phóng tới chuyển ngay, không có hiệu ứng; khung giống trước.
- [ ] 2. Cài đặt → "Bay": cả 5 chỗ bay như trước; lựa chọn giữ sau khi tải lại trang; storage bị chặn hoặc giá trị lạ → "Chuyển ngay".
- [ ] 3. Popover Cài đặt dùng được bằng bàn phím (mở, chọn bằng phím mũi tên, Esc trả focus về nút), có nhãn, hai theme.
- [ ] 4. Dòng "Diện tích tính …" giống nhau ở tab Phân tích, khối Kết quả, popup; dòng "Bỏ qua …" chỉ hiện khi có pixel bị loại và nêu đúng số theo lý do (mẫu có NoData và mẫu có NIR + Red = 0).
- [ ] 5. RGB: preset cho mỗi kênh khoảng theo thống kê band của kênh đó; URL tile có 3 số `min`/`max`; trên tổ hợp lúc upload, P2–98 cho khoảng gần bằng "Mặc định" của từng band (lệch nhỏ vì hai cách đọc thu nhỏ; ghi số đo ở FE-40).
- [ ] 6. RGB: chỉnh tay chỉ đổi kênh đang chọn, preset thành "Tùy chỉnh", hàng "Chỉnh" hiện khoảng mới của kênh đó; mode 1 band không có hàng "Chỉnh" và chạy như trước.
- [ ] 7. Danh sách preset không có "Không stretch"; "Tùy chỉnh" chỉ có khi đang chỉnh tay; câu mô tả đúng preset và đúng số band.
- [ ] 8. API: `min`/`max` một số vẫn chạy như trước; ba số áp đúng từng band (test pixel); sai số lượng hoặc một cặp `min ≥ max` → 422; tile mặc định không đổi byte.
- [ ] 9. Bàn phím và nhãn của hàng "Chỉnh", slider, ô số; axe không có lỗi `serious`/`critical` ở khối Style và popover Cài đặt; hai theme; viewport 1366×768 và 1920×1080.
- [ ] 10. pytest, Vitest, build pass; CR-07 (mode, ramp, palette, khôi phục, giữ style khi đổi basemap), CR-09, CR-10 không đổi.
- [ ] 11. README và `docs/api-contract.md` cập nhật (Cài đặt, stretch từng band, ý nghĩa preset, giới hạn).

## 10. Task (thứ tự chung ở `tasks/README.md` §2 và §7.10)

| # | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|
| 1 | SH-07 | Mockup: popover Cài đặt, dòng diện tích/pixel, khối Style RGB theo từng kênh + câu mô tả preset | 75m | — |
| 2 | BE-18 | `min`/`max` theo từng band trên URL map tile; stretch dự phòng theo từng band | 60m | — |
| 3 | FE-40 | State style raster có khoảng theo kênh, thống kê theo band, URL tile | 120m | BE-18 |
| 4 | FE-38 | Mục Cài đặt và lựa chọn "Chuyển vị trí" cho cả 5 chỗ phóng tới | 120m | mockup SH-07 duyệt |
| 5 | FE-39 | Dòng diện tích/pixel chung cho tab Phân tích, khối Kết quả, popup | 60m | mockup SH-07 duyệt |
| 6 | FE-41 | Khối Style: hàng "Chỉnh", danh sách preset mới, câu mô tả | 120m | FE-40, mockup SH-07 duyệt |
| 7 | INT-07 | Regression, README, nghiệm thu CR-11 | 90m | tất cả |

Tổng ~645 phút ≈ 10,75 giờ, chưa tính thời gian chờ duyệt mockup. SH-07, BE-18, FE-40 làm trong lúc chờ duyệt. CR-12 ([`default-render-mode-spec.md`](default-render-mode-spec.md)) dùng chung SH-07 (thêm 1 màn) và INT-07 (nghiệm thu chung).
