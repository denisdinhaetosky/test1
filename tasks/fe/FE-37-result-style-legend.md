# FE-37: Khối Kết quả, chú giải và khối Style của layer kết quả (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | FE-36, mockup SH-06 đã duyệt |
| Spec | `analysis-result-layer-spec.md` §3 #9; §7; §8.1, §8.2 |

## Mô tả

As a map user, I want to see the colour scale of a result layer and change its colour ramp and fill opacity, so that I can read the map and make weak and strong areas easy to tell apart.

## Phạm vi

**Làm:**
1. `LayerPanel.vue`: dòng layer kết quả — ô màu là gradient của ramp đang chọn, dòng phụ `Kết quả {chỉ số} · mean {giá trị}` (+ "ước lượng") thay "Vector"; dòng mở rộng gồm khối **Kết quả**, Opacity, khối Style của layer kết quả; không hiện `VectorStylePanel`.
2. Component dùng chung cho nội dung số liệu của kết quả (khối Kết quả và popup FE-35): mean, median, min, max, pixel hợp lệ/trong vùng, diện tích, tỷ lệ theo lớp, "ước lượng", cảnh báo `outOfRange` và độ phủ; dùng hàm định dạng của `lib/analysis.ts`.
3. Chú giải: thanh gradient của ramp −1 → 1, nhãn −1, 0, 1, tên ramp; nhãn truy cập "Thang màu NDVI từ −1 đến 1".
4. `ResultStylePanel.vue`: `UiSelect` **Dải màu** (danh sách ramp từ `useRamps`; ramp chưa tải thì chỉ hiện ramp đang dùng), `UiSlider` **Tô vùng** (0–1, bước 0,05), nút "Khôi phục mặc định" (`ariaDisabled` như khối Style khác). Đổi ramp/độ đục áp bằng `setPaintProperty` qua `useLayers` (`setResultStyle`, `resetResultStyle`), không gọi API.
5. Câu chữ trong module messages; Vitest cho logic thuần (dòng phụ, gradient CSS từ stops, thang nhãn, mặc định).

**Không làm:**
- Popup và giá trị pixel (FE-35). Chọn màu riêng từng dải.

## Yêu cầu kỹ thuật

- Control đúng design system CR-06: `UiSelect`, `UiSlider`, `UiButton`; token màu; hai theme.
- Khối Kết quả đọc được bằng bàn phím khi mở dòng bằng Enter/Space.
- Không truyền thông tin chỉ bằng màu (có nhãn −1/0/1, cảnh báo bằng chữ).

## Acceptance Criteria

- [x] AC1: Dòng phụ, ô gradient, khối Kết quả, chú giải đúng mockup; khối Kết quả đọc được bằng bàn phím.
- [x] AC2: Đổi Dải màu đổi màu các dải trên map ngay, không có request; đổi Tô vùng đổi độ đục; "Khôi phục mặc định" về ramp của chỉ số và 0,8; ô gradient và chú giải đổi theo ramp.
- [x] AC3: Ramp và độ đục giữ khi tính lại cùng đầu vào, khi đổi basemap, khi ẩn/hiện layer.
- [x] AC4: 2 theme × 1366/1920: axe không lỗi `serious`/`critical` trên dòng layer kết quả; không lỗi console; Vitest, `vue-tsc`, build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE37-01 | Auto | AC1, AC2 | — | Vitest logic thuần: dòng phụ, gradient, nhãn thang, mặc định | Pass |
| TC-FE37-02 | Chrome | AC1 | 2 layer kết quả | Tab tới dòng, mở bằng Enter, đọc khối Kết quả và chú giải | Đúng nội dung, focus đúng |
| TC-FE37-03 | Chrome | AC2, AC3 | 1 layer kết quả | Đổi ramp, kéo Tô vùng, khôi phục; tính lại; đổi basemap; xem network | Màu đổi ngay, không request, giữ lựa chọn |
| TC-FE37-04 | Chrome | AC4 | — | 2 theme × 2 viewport, axe | Sạch |

## Ghi chú / Rủi ro

- Quy tắc Chrome trên máy này: `launchPersistentContext` với profile cố định ngoài repo.

## Kết quả test

**Ngày 2026-12-31. Đạt.**

- `npx vitest run` (frontend): **605 passed** (FE-36: 573). Thêm `resultView.spec.ts` (legend 20 ô, gradient, dòng phụ, ô chọn ramp, mặc định, tỷ lệ lớp, số liệu, cảnh báo), `withResultStyle`, `setResultStyle` (layerStack), `setResultStyle`/`resetResultStyle` của `useLayers` (paint, không gọi `setData`, giữ khi cập nhật cùng key và đổi basemap, ramp tải sau). `npx vue-tsc --noEmit -p tsconfig.app.json`: không lỗi. `npm run build`: thành công, không có cảnh báo chunk mới.
- Chrome thật (cùng cách chạy như FE-36; hai layer kết quả: vùng vẽ và feature của vector): **30/30**.

| TC | Kết quả | Bằng chứng |
|---|---|---|
| TC-FE37-01 | Đạt | `resultView.spec.ts`, `resultLayer.spec.ts`, `layerStack.spec.ts`, `useLayers.spec.ts` |
| TC-FE37-02 | Đạt | Tab tới nút của dòng, Enter mở và focus ở nguyên nút; khối Kết quả có chú giải 20 ô (nhãn "Thang màu NDVI từ −1 đến 1, dải màu RdYlGn", nhãn −1 0 1, ghi chú "RdYlGn · mỗi ô là một dải 0,1"), Mean, Median, Min, Max, pixel hợp lệ, tỷ lệ 4 lớp; ô màu của dòng là gradient của ramp; dòng phụ "Kết quả NDVI · mean −0,11". |
| TC-FE37-03 | Đạt | Dải màu liệt kê đúng 5 ramp của server; đổi sang Viridis: `fill-color` đổi ngay (stop đầu `#440154`), ô gradient và chú giải đổi theo; Tô vùng 60 % bằng bàn phím: `fill-opacity` 0,6; **không có request `/api/` nào** khi đổi; đổi sang OSM, ẩn/hiện layer, tính lại cùng đầu vào: vẫn Viridis và 0,6, vẫn 2 layer kết quả; "Khôi phục mặc định": RdYlGn, 80 %, nút lại `aria-disabled` và giữ focus. Khối Style không có ô màu, độ dày nét, cỡ điểm. |
| TC-FE37-04 | Đạt | axe (`wcag2a`, `wcag2aa`, `wcag21aa`, `best-practice`) trên dòng layer đang mở: 0 vi phạm ở 2 theme × 1366 × 768 và 1920 × 1080; không tràn ngang; không lỗi console. |

Phát hiện và sửa khi kiểm: tiêu đề `h4` của khối Kết quả bị axe báo `heading-order` (mức moderate, vì dưới `h2` không có `h3`). Đã đổi thành `h3` mặc định, popup FE-35 dùng `headingLevel=4`.

Khác với task: thứ tự trong dòng mở rộng theo mockup SH-06 đã duyệt (Opacity, Kết quả, Style), không theo thứ tự trong mô tả task (Kết quả, Opacity, Style). `useLayers` nhận `ramps` qua tham số thứ ba, nên `addResult` không còn nhận `ramps` và `useAnalysis` không còn tùy chọn `ramps` (FE-36 đã thêm rồi bỏ trong cùng ngày).
Chưa kiểm: popup (FE-35).
