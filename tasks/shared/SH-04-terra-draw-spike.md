# SH-04: Chạy thử terra-draw với MapLibre 6, dependency (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Setup |
| Ước lượng | 90m |
| Phụ thuộc | Nhánh `sprint4` đã mở (INT-04 tạm dừng, không chặn: quyết định 30/12/2026) |
| Spec | `region-index-analysis-spec.md` §3 #7, #8, #13; §7.1; §9 |

## Mô tả

As a developer, I want to prove that `terra-draw` and its MapLibre adapter work with the MapLibre version in the repo, so that the sprint does not build on a drawing library that fails.

Đây là **điểm dừng** (quyết định #13): không đạt thì dừng sprint, báo người dùng kèm bằng chứng, không tự viết công cụ vẽ thay thế.

## Phạm vi

**Làm:**
1. Cài `terra-draw` và `terra-draw-maplibre-gl-adapter` (npm, ghi phiên bản cụ thể vào `package.json`/`package-lock.json`). Kiểm tra peer dependency khớp `maplibre-gl` của repo (6.23.x lúc viết).
2. Trang thử tạm (không commit), dựng map như `useMapLibre` (cùng style, cùng `setStyle(…, { diff: false })`):
   - vẽ rectangle, polygon; sửa đỉnh, kéo đỉnh, xoá đỉnh, xoá vùng (select mode);
   - validation chống tự cắt;
   - phím: Enter/double-click hoàn tất, Backspace bỏ đỉnh, Esc huỷ (ghi lại phím nào terra-draw hỗ trợ sẵn);
   - đổi basemap giữa lúc có vùng: chụp (`getSnapshot`) → `stop` → `setStyle` → `style.load` → `start` → nạp lại; ghi lại polygon đang vẽ dở có giữ được không;
   - thêm một raster và một vector layer sau khi đã vẽ: lớp vẽ có bị che không; chốt cách giữ lớp vẽ trên cùng (`beforeId` khi thêm overlay, hay `moveLayer` lớp của terra-draw);
   - đổi theme, thu/phóng, pan: không lỗi console.
3. Đo kích thước bundle tăng thêm (`npm run build`, so chunk Map Viewer trước/sau).
4. Ghi kết luận vào "Kết quả test": đạt/không đạt, API dùng được (tên mode, sự kiện, validation, snapshot), cách giữ thứ tự lớp, giới hạn.

**Không làm:**
- Code chính thức của `useDraw` (FE-25), toolbar (FE-26).

## Yêu cầu kỹ thuật

- Trang thử trong thư mục tạm ngoài repo hoặc file không commit; xoá sau khi xong.
- Kiểm trên Chrome thật bằng script `playwright-core` trong thư mục tạm (frontend/CLAUDE.md), cổng 18000/15173.

## Acceptance Criteria

- [ ] AC1: Cài được, không có cảnh báo peer dependency chưa giải quyết; `npm run build` và `npm run test` pass.
- [ ] AC2: Vẽ, sửa, xoá chạy đúng trên MapLibre của repo, không lỗi console.
- [ ] AC3: Đổi basemap qua ít nhất 3 nền (kể cả "Không nền"): vùng đã vẽ còn nguyên, nằm trên overlay.
- [ ] AC4: Có cách đã kiểm chứng để layer thêm sau không che lớp vẽ.
- [ ] AC5: Kết luận và API được ghi lại đủ để viết FE-25 mà không phải thử lại.
- [ ] AC6: Không đạt AC2–AC4 → dừng, báo người dùng.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-SH04-01 | Manual | AC1 | — | `npm install …`; `npm ls maplibre-gl terra-draw terra-draw-maplibre-gl-adapter`; build; test | Không xung đột peer; pass |
| TC-SH04-02 | Manual | AC2 | Trang thử | Vẽ rectangle, polygon; sửa đỉnh; xoá | Geometry đúng (snapshot), không lỗi console |
| TC-SH04-03 | Manual | AC2 | Trang thử | Vẽ polygon tự cắt | Bị chặn |
| TC-SH04-04 | Manual | AC3 | 2 vùng đã vẽ, 1 đang vẽ dở | Đổi basemap 3 lần liên tiếp | 2 vùng còn; ghi lại số phận vùng vẽ dở |
| TC-SH04-05 | Manual | AC4 | 1 vùng đã vẽ | Thêm raster, vector | Vùng vẫn nằm trên |
| TC-SH04-06 | Manual | AC1 | — | So kích thước chunk trước/sau | Ghi số liệu |

## Ghi chú / Rủi ro

- Adapter 1.5.0 phát hành 10/2026, khai báo `maplibre-gl >=4`; chưa có bằng chứng đã chạy với 6.x.
- Nếu chỉ một phần không đạt (ví dụ vùng vẽ dở bị mất khi đổi basemap) mà có cách chấp nhận được, ghi lại và hỏi người dùng thay vì tự quyết.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
