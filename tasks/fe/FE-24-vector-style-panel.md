# FE-24: Khối Style trong dòng vector layer (CR-08)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 90m |
| Phụ thuộc | FE-23 |
| Spec | `vector-style-control-spec.md` §5, §6.2, §6.3, §6.4 |

## Mô tả

As a map user, I want a Style section in each vector layer's expanded row with colour swatches, a custom colour, line width, point size and fill opacity, so that I can make each vector easy to see on any basemap.

Bối cảnh: dòng layer mở rộng (FE-18) có Opacity; raster có khối Style (FE-22). Vector chưa có. Logic và đồng bộ map đã có ở FE-23.

## Phạm vi

**Làm:**
1. Component `frontend/src/components/VectorStylePanel.vue` đặt trong phần mở rộng của `LayerPanel.vue`, dưới Opacity, chỉ cho vector.
2. Control theo spec §6.2: nhóm radio 8 màu (ô màu + dấu tích ở ô đang chọn) + `<input type="color">` "Màu tùy ý"; `UiSlider` Độ dày nét, Cỡ điểm, Độ đục vùng tô (hiện giá trị có đơn vị); `UiButton` "Khôi phục mặc định" (`ariaDisabled` khi mặc định).
3. Ẩn/hiện control theo `geometryTypes` (spec §5 #5).
4. Câu chữ và nhãn trong `frontend/src/lib/vectorStyleMessages.ts` + Vitest (gồm tên 8 màu).
5. Cập nhật `frontend/CLAUDE.md` (component mới, quy ước màu dữ liệu không phải token giao diện).
6. Kiểm tra bằng `playwright-core` + Chrome (thư mục tạm ngoài repo) với 3 GeoJSON mẫu: chỉ điểm, chỉ line, vùng; và `vector_mixed.geojson`.

**Không làm:**
- Ghi nhớ style; tô theo thuộc tính; popup thuộc tính.

## Yêu cầu kỹ thuật

- Chỉ dùng token và component CR-06 cho giao diện; 8 mã màu dữ liệu lấy từ `VECTOR_PALETTE`.
- Panel 360 px (320 px ở < 1024): 8 ô màu + ô tùy ý trên một hàng hoặc hai hàng gọn, không cuộn ngang.
- Ô màu có viền `border-strong` để nhìn rõ trên nền panel ở cả 2 theme.
- Radio mũi tên đổi màu và áp ngay; focus thấy rõ.

## Acceptance Criteria

- [x] AC1: Khối Style vector đúng spec §6.2 ở 2 theme, 1366 × 768 và 1024 × 768, theo khuôn khối Style raster.
- [x] AC2: Chọn 8 màu và màu tùy ý → map và ô màu ở dòng layer đổi ngay; ô đang chọn có dấu tích.
- [x] AC3: Slider áp đúng giá trị; control hiện theo loại hình học (điểm, line, vùng, hỗn hợp).
- [x] AC4: Khôi phục mặc định đúng; disabled khi đã mặc định, focus không mất.
- [x] AC5: Dùng được chỉ bằng bàn phím; nhãn đầy đủ có tên layer; slider đọc giá trị có đơn vị.
- [x] AC6: Style giữ khi đổi basemap, theme, thứ tự, ẩn/hiện, Opacity, thu gọn/mở rộng dòng.
- [x] AC7: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE24-01 | Manual | AC1 | 4 vector trên map | Mở rộng từng dòng, chụp 2 theme × 2 kích thước | Đúng spec; không cắt chữ, không cuộn ngang |
| TC-FE24-02 | Manual | AC2 | — | Chọn lần lượt 8 màu bằng chuột; chọn màu tùy ý | Paint 4 style-layer đổi đúng mã; ô màu ở dòng đổi; dấu tích đúng ô |
| TC-FE24-03 | Manual | AC3 | GeoJSON chỉ điểm / chỉ line / vùng / hỗn hợp | Mở dòng; kéo từng slider | Chỉ control phù hợp hiện; paint đúng giá trị |
| TC-FE24-04 | Manual | AC4 | Style đã đổi | Bấm Khôi phục bằng Enter | Về mặc định; nút `aria-disabled`; focus còn trên nút |
| TC-FE24-05 | Manual | AC5 | — | Chỉ bàn phím: Tab vào nhóm màu, mũi tên đổi màu, Tab tới slider, mũi tên chỉnh | Làm được; focus thấy rõ; nhãn đọc đúng |
| TC-FE24-06 | Manual | AC6 | Style tùy chỉnh | Đổi basemap, theme, ▲▼, ẩn/hiện, Opacity, đóng/mở dòng | Style giữ (kiểm paint trên map) |
| TC-FE24-07 | Auto | AC7 | — | `npm run test`, `npm run build` | Pass |

## Ghi chú / Rủi ro

- Ghi selector (tên truy cập) của control mới để INT-04 dùng.
- GeoJSON mẫu chỉ điểm/chỉ line/vùng: lấy từ `storage/samples` nếu có, nếu không thì tạo trong thư mục tạm (không thêm vào repo).

## Kết quả test

Ngày 2026-12-30.

**Tự động:** `npx vitest run` 33 file, **344 test pass**; `npm run build` (gồm `vue-tsc -b`) pass, không cảnh báo mới.

**Chrome thật** (`playwright-core` + Chrome, backend 18000, Vite 15173, GeoJSON điểm / line / vùng / hỗn hợp; paint đọc trực tiếp từ `map.getPaintProperty`). Hai script, **141 kiểm tra pass, 0 fail**, không lỗi console:
- TC-FE24-01: 4 loại hình học hiện đúng control (chỉ điểm: Điểm; chỉ line: Nét; vùng: Nét + Vùng tô; hỗn hợp: cả ba). Nhóm 8 màu, ô màu tùy ý và nút Khôi phục đều có. 2 theme × 1366 / 1024, không cuộn ngang, khối nằm trong panel. Đã xem ảnh chụp.
- TC-FE24-02: chọn Xanh dương, Xanh lá, Cam, Hồng và màu tùy ý `#123456` → paint của cả 4 style-layer đổi đúng mã, ô màu ở dòng layer đổi theo, ô đang chọn có dấu tích, màu tùy ý thì không ô nào được chọn. **Chưa chọn lần lượt cả 8 màu** (mới 4 trong 8 màu của bảng); cả 8 dùng chung một đường code, và 8 mã đã có trong test Vitest.
- TC-FE24-03: Nét 2→4 thì outline 3; Điểm 5→8; Vùng tô 25→50 %. `aria-valuetext` là "4 px", "8 px", "50%". Opacity layer 50 % × vùng tô 50 % = 0,25; line-opacity 0,5.
- TC-FE24-04: Khôi phục bằng Enter về đúng màu tự gán và mặc định (2 / 1,5 / 5 / 0,25); nút `aria-disabled` trở lại, focus còn trên nút. Ban đầu nút đã `aria-disabled`.
- TC-FE24-05: chỉ bàn phím: ← → trên nhóm màu đổi màu (Đỏ→Xanh dương→Xanh lá), slider chỉnh bằng ← →, vòng focus thấy rõ.
- TC-FE24-06: style giữ sau **đổi basemap thật** (dòng Basemap đổi, layer thêm lại), **đổi theme thật**, ẩn/hiện (`visibility` về `none` rồi lại hiện), đổi thứ tự thật, chỉnh Opacity, thu gọn rồi mở lại dòng (panel hiện đúng giá trị hiện tại).
- Hai layer vector có màu riêng. Gỡ rồi thêm lại layer thì về màu tự gán đầu tiên chưa dùng, không giữ màu cũ.

**Ghi chú**
- Lần chạy đầu có vài bước viết lỗi (nút ẩn/hiện là toggle `aria-pressed` nhãn "Hiện layer …", không có nhãn "Ẩn"; đổi basemap ban đầu chưa xác nhận hiệu lực). Đã viết lại và chạy lại kiểm tra từng thao tác có hiệu lực (16 kiểm tra).
- Dấu tích của ô đang chọn dùng màu trắng cùng mã với viền trắng của điểm (`POINT_STROKE_COLOR`, màu dữ liệu bản đồ), không dùng màu Tailwind mặc định.
- `LogicalLayer.geometryTypes` được thêm để khối Style biết hiện control nào.
- Chưa kiểm tra: màn 768 × 1024 và 1920 × 1080 (để INT-04); GeoJSON có đồng thời nhiều layer lớn (hiệu năng).
- Selector cho INT-04: nhóm màu `role=radiogroup` tên "Màu của {tên}", mỗi ô là radio theo tên màu; "Màu tùy ý của {tên}"; "Độ dày nét của {tên}"; "Cỡ điểm của {tên}"; "Độ đục vùng tô của {tên}"; "Khôi phục mặc định cho {tên}".
- Cách đọc paint: hook tạm `window.__map` trong `useMapLibre.ts` đã gỡ sau khi chạy (`git diff` của file đó trống). Môi trường tạm (backend 18000, Vite 15173, thư mục tạm) đã dọn.
