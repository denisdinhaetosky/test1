# Frontend — luật giao diện

Áp dụng cho mọi thay đổi trong `frontend/`. Chi tiết thiết kế: [`../specs/map-viewer-redesign-spec.md`](../specs/map-viewer-redesign-spec.md) (CR-06). Luật dưới đây có hiệu lực ngay cả khi CR-06 chưa làm xong; phần nào phụ thuộc code chưa có thì ghi rõ task.

## Phạm vi giao diện

- **Map Viewer** (route `/`, `MapView.vue` và component nó dùng) theo design system CR-06.
- **Raster Viewer legacy** (`/raster-viewer`, `GalleryView`, `TileDetailView`, `RasterCard`, `UploadForm`, `TileViewport`, `TilePreviewPopover`) giữ nguyên giao diện. Không áp token, font, icon mới vào legacy; không thêm link từ Map Viewer sang legacy ngoài link ở chân panel.

## Màu, font, icon (Map Viewer)

- Chỉ dùng token màu (`bg-surface`, `text-muted`, `border-border`, `text-accent`…, khai báo trong `src/style.css`, có từ FE-15). Không dùng màu Tailwind mặc định (`gray-*`, `blue-*`, `red-*`, `amber-*`…) hay mã màu cứng trong code mới hoặc code đang sửa.
- Mọi màu mới phải có giá trị cho cả theme `dark` và `light`, và đạt tương phản ở spec §5.2 (chữ ≥ 4.5:1, viền control ≥ 3:1).
- Token, font Inter và `data-theme` chỉ nằm trong phần tử `.mv-root`; không đặt lên `<html>`/`<body>`. Font và icon chỉ import trong chunk của Map Viewer.
- Theme: `useTheme()` (`theme`, `toggleTheme()`; nhớ trong `localStorage` khóa `mapViewer.theme`, mặc định `dark`), logic thuần ở `src/lib/theme.ts`. Utility font của Map Viewer là `font-mv`; font Inter chỉ khai báo trong `src/styles/inter.css` (3 subset), import duy nhất ở `MapView.vue`.
- Icon: `@lucide/vue`, import từng icon (`import { Eye } from '@lucide/vue'`). Icon trang trí có `aria-hidden="true"`.

## Component

- Dùng component trong `src/components/ui/` (`UiButton`, `UiIconButton`, `UiPanel`, `UiTabs`, `UiMenu`, `UiToast`, `UiSlider`, `UiBadge`, có từ FE-16) thay vì tự viết class nút, menu, thông báo. Thiếu biến thể thì bổ sung vào component đó, không tạo bản sao cục bộ.
- Không thêm thư viện UI component, Pinia, Storybook.
- Thông báo cho người dùng trong Map Viewer dùng toast (`useToasts`, từ FE-16), không thêm dòng chữ trạng thái rời rạc.

## Truy cập và trạng thái

- Nút chỉ có icon bắt buộc có `aria-label` (prop `label` của `UiIconButton`) và tooltip.
- Giữ tên truy cập (`aria-label`, nhãn) và hành vi trả focus đang có khi sửa control; script kiểm tra dùng các tên này. Đổi tên thì ghi vào task và cập nhật kịch bản kiểm tra.
- Live region (`role="status"`, `aria-live`) phải có sẵn trong DOM trước khi có chữ.
- Màn hình hoặc luồng mới phải có đủ trạng thái đang tải, trống, lỗi, thành công khi luồng đó cần.
- Không truyền đạt thông tin chỉ bằng màu.

## Câu chữ

- Tiếng Việt, giữ thuật ngữ GIS tiếng Anh: Layer, Dataset, Basemap, Upload, Zoom, Opacity, Raster, Vector.
- Câu hiển thị cho người dùng đặt trong module `src/lib/*Messages.ts` khi có thể, kèm Vitest. Không đổi tên nền trong danh mục basemap (`basemaps.ts`).

## Test và kiểm tra

- Vitest chạy môi trường `node`, không có DOM: tách logic (điều hướng phím, hàng đợi, xử lý input) thành module thuần trong `src/lib/` để test. Không thêm `@vue/test-utils`, jsdom hay Playwright vào repo.
- Thay đổi giao diện kiểm trên Chrome thật bằng script `playwright-core` trong thư mục tạm ngoài repo (xoá sau khi xong): cả 2 theme, viewport 1024 × 768, 1366 × 768, 1920 × 1080, dùng được bằng bàn phím, focus thấy rõ.
- Khi Claude tự chạy app để kiểm tra: dùng cổng 18000 (backend) và 15173 (Vite); 8000/5173 để dành cho người dùng.
- Trước khi xong: `npm run test` và `npm run build` pass.

## Cập nhật file này

Khi thêm hoặc đổi token, component dùng chung hay quy ước giao diện, cập nhật file này trong cùng commit.
