# SH-06: Mockup layer kết quả và popup (CR-10)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 75m |
| Phụ thuộc | — |
| Spec | `analysis-result-layer-spec.md` §3 #9; §5.2; §6; §7 |

## Mô tả

As the product owner, I want to approve how a result layer looks in the Layer tab and on the map before it is built, so that the popup and the row are settled once.

## Phạm vi

**Làm:**
1. Bổ sung vào `docs/design/map-viewer-mockup.html` (cùng token, 2 theme, khung 1366/1024):
   - tab Layer có 2 layer kết quả cạnh layer raster/vector thường: dòng phụ `Kết quả NDVI · mean 0,54`, có một dòng "ước lượng";
   - dòng layer kết quả mở rộng: khối **Kết quả** trên khối Style;
   - map có layer kết quả tô màu theo mean (ví dụ mean 0,54 và 0,12 để thấy màu xanh và vàng), vùng vẽ nằm trên;
   - popup: một kết quả; nhiều kết quả (cuộn); kết quả có "ước lượng", cảnh báo `outOfRange`, cảnh báo độ phủ; popup gần mép màn hình (đổi phía);
   - con trỏ `pointer` trên layer kết quả (ghi chú trong mockup).
2. Đo tương phản màu tô theo ramp tại các mean mẫu trên basemap sáng nhất và tối nhất; ghi số đo, nêu rõ giới hạn đã chấp nhận (spec §3 #7).
3. Chờ người dùng duyệt; ghi kết quả duyệt vào "Kết quả test".

**Không làm:**
- Code Vue. Dữ liệu mẫu mới (dùng mẫu của SH-05).

## Acceptance Criteria

- [x] AC1: Mockup có đủ màn hình ở mục Phạm vi 1, cả 2 theme, chụp kiểm bằng Chrome.
- [x] AC2: Số đo tương phản màu theo ramp ghi trong task.
- [ ] AC3: Người dùng đã duyệt mockup (ghi ngày, điều chỉnh).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH06-01 | Manual | AC1 | — | Mở mockup, chụp 2 theme × 2 khung | Đủ màn hình |
| TC-SH06-02 | Manual | AC2 | — | Đo tương phản màu tô tại mean mẫu trên nền sáng/tối | Có số đo |
| TC-SH06-03 | Manual | AC3 | — | Gửi người dùng duyệt | Đã duyệt |

## Ghi chú / Rủi ro

- FE-35 không bắt đầu trước khi AC3 đạt. BE-15, FE-34 không chờ.

## Kết quả test

**Trạng thái (2026-12-31): AC1, AC2 đạt. AC3 chờ người dùng duyệt** (chưa tick; FE-35 chưa được bắt đầu).

### Mockup (TC-SH06-01)

`docs/design/map-viewer-mockup.html` có thêm nhóm màn **x** (thanh điều khiển, hàng "Kết quả (x, CR-10)"; hash `#screen=x-layers&theme=dark&frame=1366`):

| Màn | Nội dung |
|---|---|
| `x-layers` | Tab Layer có 3 layer kết quả cạnh layer vector và raster thường; dòng phụ `Kết quả NDVI · mean 0,12 · ước lượng`, `… mean 0,31`, `… mean 0,54`; dòng đầu mở rộng: khối **Kết quả** trên khối **Style** (Màu 8 ô + ô tùy ý đang dùng, Độ dày nét, Tô vùng, Khôi phục mặc định). Map: 3 layer kết quả tô theo mean (vàng nhạt 0,12; xanh nhạt 0,31; xanh 0,54), vùng vẽ nằm trên; con trỏ `pointer` trên layer kết quả |
| `x-layers-end` | Như trên, panel cuộn xuống để thấy hết khối Style |
| `x-popup-1` | Popup một kết quả, neo vào điểm click |
| `x-popup-n` | Popup 3 kết quả chồng nhau (theo thứ tự layer từ trên xuống), có "Ước lượng", cảnh báo độ phủ và `outOfRange`; danh sách cuộn được (cao tối đa 440 px) |
| `x-popup-edge` | Popup sát mép phải và mép dưới: đổi sang phía trái, dịch lên |
| `x-casing` | **Phương án ngoài spec**: nét tối 3,5 px dưới nét màu của layer kết quả (xem phần tương phản) |

Phía dưới trang có bảng đo tương phản (tính bằng JS ngay trong trang) và danh sách điểm cần duyệt CR-10. Mockup chỉ đổi `map-viewer-mockup.html` (HTML, CSS và JS inline); không đổi `frontend/`, `backend/`.

Chrome thật (`playwright-core` trong thư mục tạm ngoài repo, profile cố định `%LOCALAPPDATA%\claude-chrome\test-mockup`): 6 màn × 2 theme × 2 khung (1366, 1024) = **24 ảnh**, không có lỗi console, không có nội dung tràn ngang panel, popup luôn nằm trong khung (kiểm bằng script: `getBoundingClientRect`). Ảnh nằm ở `%TEMP%\sh06\shots` (ngoài repo), tên `{màn}-{theme}-{khung}.png`, thêm `below-contrast.png` (bảng đo). Mockup là trang tĩnh nên không kiểm phím và focus; phần đó kiểm ở FE-35 và INT-06.

### Đo tương phản màu theo ramp (AC2, TC-SH06-02)

Màu layer = RdYlGn (ColorBrewer) nội suy tại mean trên [−1, 1]. Cách đo giống CR-08 §4.1 (WCAG 1.4.11, nét 1,5 px, cần ≥ 3:1): nền sáng là nhỏ nhất trong `#f2f3f0` Positron, `#f8f4f0` Liberty, `#f2efe9` OSM, `#f3f4f6` Không nền; nền tối là `#0c0c0c` Dark. "Tô 25 %" là tương phản giữa nền và màu tô ở độ đục mặc định 25 % (đọc như độ đậm của mảng màu).

| Mean | Màu | Nét · sáng | Nét · tối | Tô 25 % · sáng | Tô 25 % · tối |
|---|---|---|---|---|---|
| −1,00 | `#a50026` | 6,96 | **2,45** | 1,62 | 1,10 |
| −0,60 | `#f46d43` | **2,57** | 6,63 | 1,26 | 1,42 |
| −0,20 | `#fee08b` | **1,13** | 15,14 | 1,03 | 1,93 |
| 0,00 | `#ffffbf` | **1,06** | 18,92 | 1,02 | 2,14 |
| 0,12 | `#e8f5a0` | **1,02** | 16,77 | 1,00 | 2,01 |
| 0,20 | `#d9ef8b` | **1,10** | 15,53 | 1,03 | 1,96 |
| 0,31 | `#bde379` | **1,27** | 13,44 | 1,06 | 1,84 |
| 0,54 | `#79c565` | **1,83** | 9,30 | 1,16 | 1,60 |
| 0,80 | `#1a9850` | 3,24 | 5,26 | 1,32 | 1,35 |
| 1,00 | `#006837` | 6,03 | **2,83** | 1,47 | 1,18 |

In đậm là dưới 3:1 (nét). Quét mean từng 0,01: trên **nền sáng** chỉ mean ≤ −0,66 hoặc ≥ 0,77 đạt 3:1; dải −0,65 đến 0,76 không đạt (NDVI 0,2–0,7: 1,10–2,54:1), thấp nhất 1,00:1 ở mean khoảng −0,05. Trên **nền tối** chỉ hai đầu mút không đạt (mean ≤ −0,92 và ≥ 0,99; thấp nhất 2,45:1 ở −1, 2,83:1 ở +1). Mảng tô 25 % luôn nhạt (1,0–2,1:1) trên mọi nền.

**Giới hạn đã chấp nhận (spec §3 #7), nay có số đo, nặng hơn ví dụ trong spec:** không chỉ "vàng của NDVI 0–0,2": trên nền sáng gần như cả dải NDVI thực vật thường gặp (0,2–0,7) đọc được kém, mean 0,12 gần như không thấy nét. Giảm nhẹ đã có: người dùng đổi màu và độ đục ở khối Style; giá trị mean luôn có chữ ở dòng layer, khối Kết quả và popup (màu không là cách duy nhất để đọc kết quả).

**Đề xuất ngoài spec, cần người dùng chọn:** (A) giữ như spec, hoặc (B) vẽ thêm nét tối 3,5 px dưới nét màu của layer kết quả (nét `#0f172a` tương phản ≈ 16:1 với nền sáng; trên nền tối nét màu đã đạt). (B) trái spec §2 (loại trừ viền riêng) và tăng việc ở FE-34 (một style layer thêm); mockup mặc định theo (A), màn `x-casing` minh hoạ (B).

### Điểm cần người dùng duyệt (có trong mockup, phần dưới trang)

1. Chọn (A) hoặc (B) ở trên.
2. Độ đục vùng tô mặc định 25 % (mặc định vector CR-08) làm màu ramp nhạt; đề xuất giữ 25 %, người dùng kéo Tô vùng khi cần.
3. Tên layer dài bị cắt "…" trong dòng; tên đầy đủ có ở tooltip, đầu khối Kết quả và mỗi mục popup.
4. Khối Style của layer kết quả dùng control vector CR-08 (Màu, Độ dày nét, Tô vùng; không có Cỡ điểm vì chỉ có polygon); màu theo ramp không thuộc 8 ô nên ô tùy ý (thứ 9) được đánh dấu.
5. Popup: neo bằng mũi nhỏ, đổi phía khi gần mép, cao tối đa 440 px, danh sách cuộn được (focus bằng Tab), tiêu đề và nút × cố định.
6. Mỗi mục kết quả: tên + ô màu + "Ước lượng", chỉ số/raster/band, cảnh báo (độ phủ < 95 %, `outOfRange`, ước lượng), Mean/Median/Min/Max, pixel hợp lệ / trong vùng + diện tích, thanh và chú giải 4 lớp ngưỡng NDVI.

### Duyệt (AC3, TC-SH06-03)

**Chờ người dùng duyệt.** Ghi ngày và điều chỉnh vào đây khi có kết quả.
