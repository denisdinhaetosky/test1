# INT-04: Regression, kiểm tra giao diện, README và nghiệm thu thiết kế lại + chỉnh hiển thị raster và vector (CR-06, CR-07, CR-08)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Integration |
| Ước lượng | 185m (CR-06 120m + CR-07 45m + CR-08 20m) |
| Phụ thuộc | SH-03, FE-15..FE-20, BE-09, BE-10, FE-21, FE-22, FE-23, FE-24 |
| Spec | `map-viewer-redesign-spec.md` (toàn bộ, §12); `raster-style-control-spec.md` (toàn bộ, §11); `vector-style-control-spec.md` (toàn bộ, §9); `map-viewer-upgrade-spec.md` §13, §17.6, §17.7; `raster-viewer-spec.md` §10 |

## Mô tả

As the project owner, I want the redesigned Map Viewer checked against the approved mockup, for accessibility and on several screen sizes, and all earlier acceptance criteria re-run on the demo build, so that the new look ships without breaking what already worked.

Bối cảnh: CR-06 chỉ đổi frontend nhưng thay control (checkbox → toggle, `<select>` → radio, sidebar → panel có tab), nên script kiểm tra của CR-04/CR-05 cần cập nhật selector rồi chạy lại.

## Phạm vi

**Làm:**
1. Test tự động: pytest (CR-07 có đổi backend), Vitest, `npm run build`.
2. Bản demo Docker trên **bản sao sạch** của repo, cổng 18000 (không dùng 8000/5173); thêm một bản build có `VITE_BASEMAP_STYLE_URL`.
3. Cập nhật script `playwright-core` (thư mục tạm ngoài repo) theo selector mới (FE-18, FE-19, FE-20 ghi lại), chạy lại:
   - Kịch bản basemap K1–K11 (spec Map Viewer §17.6) và §17.7.
   - Nghiệm thu Map Viewer §13 (phần giao diện) và MVP §10 (legacy, xác nhận không đổi).
4. So với mockup đã duyệt: chụp 2 theme × {1920 × 1080, 1366 × 768, 1024 × 768, 768 × 1024} các màn a–i của SH-03; ghi khác biệt và lý do.
5. Truy cập:
   - Chạy `axe-core` (cài trong thư mục tạm cùng `playwright-core`, không thêm vào repo) trên `/` ở 2 theme với panel mở, menu mở, popover mở, toast hiện. Không còn lỗi mức `serious`/`critical`; lỗi khác ghi lại.
   - Đo tương phản các cặp token trên nền map sáng nhất/tối nhất (spec §5.2).
   - Đi hết luồng chính chỉ bằng bàn phím: đổi theme → tab Dataset → upload → thêm dataset → tab Layer → ẩn/opacity/lên/xuống/menu → đổi basemap → thu gọn/mở panel.
6. Hiệu năng: pan map 5 s với panel mở (blur bật) và tắt, so FPS (`requestAnimationFrame`) trong Chrome; nếu chậm rõ → tắt blur theo spec §11 và ghi lại.
6b. (CR-07) Nghiệm thu spec CR-07 §11 trên bản demo:
   - 4 loại raster mẫu (RGB, gray 16-bit, palette, nhiều band không RGB) × 5 mode × các preset; URL tile mặc định giống trước CR-07.
   - Chạy lại K7 (đổi nền giữ overlay) khi một raster đang có style Custom.
   - Đo thời gian tải lại một màn hình tile sau khi thả slider (1366 × 768, zoom gốc và zoom thấp) và số request khi kéo; ghi số.
   - axe trên khối Style mở; luồng bàn phím của TC-FE22-08.
   - Xác nhận tile có style không tạo file trong `cache/map-tiles/`.
6c. (CR-08) Nghiệm thu spec CR-08 §9 trên bản demo:
   - GeoJSON chỉ điểm, chỉ line, vùng và hỗn hợp: 8 màu + màu tùy ý, độ dày, cỡ điểm, độ đục vùng tô; hiển thị mặc định giống trước CR-08.
   - Chạy lại K7 (đổi nền giữ overlay) khi một vector đang có style tùy chỉnh.
   - axe trên khối Style vector mở; luồng bàn phím của TC-FE24-05.
7. Bundle: so kích thước chunk trước (commit đầu CR-06) và sau; xác nhận chunk legacy không chứa Inter/Lucide/MapLibre.
8. README: mục Map Viewer (bố cục mới, theme sáng/tối và cách nhớ, kéo-thả 1 file, basemap picker), cập nhật ảnh chụp nếu README có, giới hạn đã biết (< 768 px không tối ưu, không kéo-thả đổi thứ tự layer, blur nếu đã tắt), nguồn ảnh xem trước basemap. CR-07: cách dùng khối Style, nguồn và license của color ramp, giới hạn đã biết (thống kê ước lượng, style không được ghi nhớ, Gray trên dữ liệu phân loại dùng `average`). CR-08: chỉnh màu/độ dày/cỡ điểm/tô vùng cho vector, giới hạn đã biết (không ghi nhớ, màu tùy ý không kiểm tương phản, một màu cho cả layer).
9. Cập nhật spec CR-06 §12, spec CR-07 §11 và spec CR-08 §9 (đánh dấu tiêu chí), `tasks/README.md` §7, các `PROGRESS.md`.
10. Tài liệu design system lâu dài `docs/design/design-system.md` (token cuối của 2 theme, component và biến thể, mẫu bố cục, quy tắc câu chữ, checklist truy cập) lấy từ code thực tế; `frontend/CLAUDE.md` trỏ sang tài liệu này thay vì spec CR-06, bỏ các ghi chú "có từ FE-xx".
11. Dọn dẹp: xoá mọi container, network, volume, image và bản sao do task tạo; kiểm tra cổng trống; không đụng container/image/tiến trình của người dùng.

**Không làm:**
- Tính năng mới; sửa lỗi lớn (ghi lại, hỏi trước khi mở rộng phạm vi). Lỗi nhỏ trong phạm vi CR-06 thì sửa và ghi lại.
- Thêm Playwright, axe hay E2E vào repo.
- Xoá dataset trong `storage/`.

## Yêu cầu kỹ thuật

- Script dùng tên truy cập (`getByRole`, `getByLabel`) thay vì class CSS, để lần đổi giao diện sau ít phải sửa.
- Chrome headless cần cờ SwiftShader cho WebGL (như INT-02/INT-03).
- Kết quả từng kịch bản ghi vào `tasks/integration/PROGRESS.md` (được / không được / không làm).

## Acceptance Criteria

- [ ] AC1: pytest, Vitest, build pass.
- [ ] AC2: K1–K10 đạt, K11 đúng mô tả; §17.7, §13, §10 vẫn đạt.
- [ ] AC3: Ảnh chụp khớp mockup, khác biệt có lý do; không control nào bị che ở các kích thước.
- [ ] AC4: axe không có lỗi `serious`/`critical`; tương phản đạt; luồng chính dùng được chỉ bằng bàn phím.
- [ ] AC5: Hiệu năng pan chấp nhận được (ghi số); bundle legacy không đổi thành phần.
- [ ] AC6: README và tài liệu theo dõi cập nhật; 12 tiêu chí spec CR-06 §12 được đánh dấu kèm bằng chứng; `docs/design/design-system.md` có và `frontend/CLAUDE.md` trỏ sang nó.
- [ ] AC7: Dọn dẹp xong, cổng trống.
- [ ] AC8: 11 tiêu chí spec CR-07 §11 được đánh dấu kèm bằng chứng; số đo tải khi đổi style được ghi.
- [ ] AC9: 10 tiêu chí spec CR-08 §9 được đánh dấu kèm bằng chứng.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-INT04-01 | Auto | AC1 | — | `docker compose run --rm backend pytest`; `npm run test`; `npm run build` | Pass |
| TC-INT04-02 | Manual | AC2 | Demo 18000, bản sao sạch | Script K1–K11 với selector mới | K1–K10 đạt; K11 như mô tả |
| TC-INT04-03 | Manual | AC2 | — | Chạy lại kiểm tra §13 và §10 | Đạt |
| TC-INT04-04 | Manual | AC3 | Mockup SH-03 | Chụp 2 theme × 4 kích thước × màn a–i | Khớp; ghi khác biệt |
| TC-INT04-05 | Manual | AC4 | axe-core trong thư mục tạm | Chạy axe ở các trạng thái mục 5 | Không `serious`/`critical` |
| TC-INT04-06 | Manual | AC4 | — | Luồng bàn phím mục 5 | Hoàn thành không cần chuột; focus luôn thấy |
| TC-INT04-07 | Manual | AC5 | — | Đo FPS khi pan; so kích thước chunk | Ghi số; legacy không có Inter/Lucide/MapLibre |
| TC-INT04-08 | Manual | AC6 | — | Đọc README theo hướng dẫn mới trên bản sao sạch | Làm theo được |
| TC-INT04-10 | Manual | AC8 | Demo 18000, 4 raster mẫu | Kịch bản mục 6b | Đạt spec CR-07 §11; ghi số đo |
| TC-INT04-11 | Manual | AC9 | Demo 18000, 4 GeoJSON mẫu | Kịch bản mục 6c | Đạt spec CR-08 §9 |
| TC-INT04-09 | Manual | AC7 | — | `docker ps -a`, `docker images`, kiểm cổng 18000/15173 | Không còn gì của task; cổng trống |

## Ghi chú / Rủi ro

- Nếu đánh giá của người dùng trên giao diện thật khác mockup (ví dụ muốn chỉnh màu), ghi thành CR nhỏ riêng thay vì kéo dài INT-04.

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
