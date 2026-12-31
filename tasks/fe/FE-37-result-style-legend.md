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

- [ ] AC1: Dòng phụ, ô gradient, khối Kết quả, chú giải đúng mockup; khối Kết quả đọc được bằng bàn phím.
- [ ] AC2: Đổi Dải màu đổi màu các dải trên map ngay, không có request; đổi Tô vùng đổi độ đục; "Khôi phục mặc định" về ramp của chỉ số và 0,65; ô gradient và chú giải đổi theo ramp.
- [ ] AC3: Ramp và độ đục giữ khi tính lại cùng đầu vào, khi đổi basemap, khi ẩn/hiện layer.
- [ ] AC4: 2 theme × 1366/1920: axe không lỗi `serious`/`critical` trên dòng layer kết quả; không lỗi console; Vitest, `vue-tsc`, build pass.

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

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
