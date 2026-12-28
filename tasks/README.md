# Raster Viewer MVP — Task Breakdown

Nguồn yêu cầu: [`../specs/raster-viewer-spec.md`](../specs/raster-viewer-spec.md).
Ngân sách: **~7 giờ** (nửa đến 1 ngày công), bao gồm cả thời gian test.

## 1. Cấu trúc

```text
tasks/
├── README.md          # File này: thứ tự tổng, quyết định đã chốt, DoD, truy vết nghiệm thu
├── _template.md       # Mẫu cho task mới
├── shared/            # Setup chung + API contract
├── be/                # Backend (FastAPI + Rasterio)
├── fe/                # Frontend (Vue 3 + Vite)
└── integration/       # Serve bản build, Docker demo, README, nghiệm thu cuối
```

Mỗi nhóm có một file `PROGRESS.md`: checklist theo đúng thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done.

## 2. Thứ tự thực hiện tổng

| # | ID | Task | Nhóm | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 1 | [SH-01](shared/SH-01-setup-repo-docker-contract.md) | Repo, khung dự án, Docker dev, API contract | shared | 30m | — |
| 2 | [BE-01](be/BE-01-config-storage-fixtures.md) | Config, storage service, test fixtures | be | 30m | SH-01 |
| 3 | [BE-02](be/BE-02-raster-metadata-render.md) | Metadata + render pipeline (band, palette, P2–98, mask) | be | 75m | BE-01 |
| 4 | [BE-03](be/BE-03-thumbnail-upload-api.md) | Thumbnail + API upload/list/get | be | 45m | BE-02 |
| 5 | [BE-04](be/BE-04-tile-api-cache.md) | Tile service + API tile + cache | be | 45m | BE-02 |
| 6 | [FE-01](fe/FE-01-skeleton-api-tilemath.md) | Khung Vue, API client, `tileMath` + Vitest | fe | 30m | SH-01 |
| 7 | [FE-02](fe/FE-02-gallery-upload.md) | Gallery + upload | fe | 40m | FE-01, BE-03 |
| 8 | [FE-03](fe/FE-03-hover-preview.md) | Hover tile preview popover | fe | 50m | FE-02, BE-04 |
| 9 | [FE-04](fe/FE-04-tile-detail-page.md) | Tile detail page | fe | 20m | FE-01, BE-04 |
| 10 | [FE-05](fe/FE-05-detail-viewer-neighbor-tiles.md) | Detail viewer: tile lân cận, cuộn và kéo (CR-01) | fe | 100m | FE-04, BE-04 |
| 11 | [INT-01](integration/INT-01-build-serve-readme-acceptance.md) | Serve build, Docker demo, README, nghiệm thu | integration | 45m | tất cả |
| 12 | [FE-06](fe/FE-06-upload-limit-view-button-tile-click.md) | Giới hạn upload 750 MB, nút View nổi bật, click tile để mở (CR-02) | fe | 60m | FE-02, FE-03, BE-01 |
| 13 | [FE-07](fe/FE-07-fallback-gray-notice.md) | Nhãn cảnh báo khi raster chỉ hiển thị band 1 (CR-03) | fe | 20m | FE-02, FE-05, BE-02 |

Tổng: ~590 phút ≈ 9,8 giờ (kế hoạch ban đầu ~410 phút + CR-01 100 phút + CR-02 60 phút + CR-03 20 phút). Backend làm trước để frontend dùng API thật, không cần mock.

## 3. Quyết định đã chốt (ngoài spec)

| Hạng mục | Quyết định |
|---|---|
| Stretch | Percentile P2–P98 cho từng band, tính trên mảng thumbnail, loại NoData. Lưu vào `metadata.json` cùng `render.version`. Dữ liệu `uint8` không stretch |
| Chọn band | Có R/G/B (+alpha) theo color interpretation → `rgb`/`rgba`. 1 band có colormap → `palette`. 1 band → `gray`. Còn lại → band 1, `fallback-gray` |
| Render lỗi khi upload | Xoá thư mục raster, trả lỗi `UNSUPPORTED_RASTER`. Gallery không có item hỏng |
| Giới hạn upload | `MAX_UPLOAD_BYTES` = 750 MB (CR-02; ban đầu 1 GB), frontend kiểm tra trước khi gửi, `MAX_RASTER_DIMENSION` = 50 000 px mỗi chiều. Cấu hình qua env |
| Tương tác | Chỉ hover bằng chuột. Bàn phím để sau, cảm ứng ngoài phạm vi. Trang detail (CR-01) cuộn được bằng bàn phím khi khung nhìn có focus |
| Detail viewer (CR-01) | Khung cuộn native + `<img>` ảo hoá, không thêm dependency. Một mức zoom, tỷ lệ 1:1. Căn giữa và viền tile đã chọn. Tải tile trong khung nhìn + 1 vòng. Cuộn và kéo chuột để pan. URL giữ nguyên. Không đổi Backend/API. Chi tiết ở mục 7 |
| Môi trường | Docker phương án A: backend trong container (`python:3.13-slim`), frontend chạy `npm run dev` trên host. Demo dùng Dockerfile multi-stage |
| Frontend | Tailwind CSS (v4, plugin `@tailwindcss/vite`). Không dùng Pinia, không dùng thư viện UI component. FE giữ tối giản; MVP tập trung vào xử lý ở BE |
| Cache path | `storage/{id}/cache/tiles/v{renderVersion}/{x}_{y}/{size}.png`. Spec §6.1 dùng `cache/tiles/{x}_{y}/{size}.png`; thêm thư mục `v{renderVersion}` như §6.1 yêu cầu khi có cấu hình render. Chi tiết ở mục 3.1 |
| Test UI | Checklist thủ công. Không dùng Playwright/E2E tự động |

### 3.1. Render version trong cache

**Vấn đề:** Ảnh tile phụ thuộc vào hai thứ: dữ liệu TIFF gốc (không bao giờ đổi) và **quy tắc render** (chọn band, cách tính stretch, cách xử lý NoData, bảng màu). Nếu sau này sửa quy tắc render trong code, file PNG đã cache vẫn là ảnh theo quy tắc cũ. Cache key chỉ gồm `(id, x, y, size)` sẽ tiếp tục trả ảnh cũ, và tile mới sinh ra sẽ lệch màu với tile cũ.

**Cách làm:**
- Trong code có hằng số `RENDER_VERSION = 1`, tăng lên mỗi khi đổi quy tắc render.
- Lúc upload, giá trị này được ghi vào `metadata.render.version` cùng với `mode`, `bands`, `stretch`.
- Cache key thành `(id, renderVersion, x, y, size)`. Đường dẫn ví dụ: `storage/3f2b…/cache/tiles/v1/4_2/128.png`.
- ETag của file đổi theo đường dẫn mới, nên trình duyệt cũng không dùng lại ảnh cũ.

**Khi tăng version (sau MVP):**
- Raster cũ có `stretch` trong metadata tính theo quy tắc cũ, cần tính lại thumbnail và metadata. Có thể dùng một script nhỏ hoặc xoá raster rồi upload lại.
- Thư mục `v1/` cũ không còn được dùng, có thể xoá thủ công. Dữ liệu gốc không bị ảnh hưởng.

**Trong MVP:** version luôn là `1`. Mục này chỉ là chuẩn bị để đổi quy tắc render sau này không gây lỗi cache. Chi phí gần như bằng 0: thêm một tầng thư mục.

## 4. Definition of Done (áp dụng cho mọi task)

- [ ] Tất cả Acceptance Criteria của task đạt.
- [ ] Test case `Auto` pass: `docker compose run --rm backend pytest` (BE) hoặc `npm run test` (FE).
- [ ] Test case `Manual` đã chạy và ghi kết quả vào mục "Kết quả test" của task.
- [ ] Không có lỗi hoặc warning mới khi khởi động backend/frontend.
- [ ] Không có thông tin nhạy cảm hoặc stack trace trong response lỗi.
- [ ] Đã commit với message tham chiếu ID task, ví dụ `BE-02: render pipeline`.
- [ ] Đã đánh dấu `[x]` trong `PROGRESS.md` của nhóm.

## 5. Truy vết tiêu chí nghiệm thu (§10 của spec)

| # | Tiêu chí §10 | Task | Test case |
|---|---|---|---|
| 1 | Upload TIFF RGB không CRS và GeoTIFF có CRS | BE-03, INT-01 | TC-BE03-01, TC-BE03-02, TC-INT01-03 |
| 2 | File gốc giữ nguyên; metadata + thumbnail còn sau restart | BE-01, BE-03, INT-01 | TC-BE03-03, TC-INT01-04 |
| 3 | Gallery đúng thumbnail, đúng tỷ lệ; không tải tile trước | FE-02 | TC-FE02-02, TC-FE02-03 |
| 4 | Hover đúng tile; không request lại khi cùng tile | FE-01, FE-03 | TC-FE01-01..05, TC-FE03-02, TC-FE03-03 |
| 5 | Tooltip 128 px, click được View (button nổi bật); click tile trên thumbnail hoặc ảnh preview cũng mở (CR-02) | FE-03, FE-06 | TC-FE03-01, TC-FE03-05, TC-FE06-03..09 |
| 6 | View mở tab mới, cùng vùng, tối đa 512 px mỗi tile; căn giữa tile đã chọn, tải tile lân cận theo khung nhìn, tải tiếp khi cuộn/kéo (CR-01) | FE-04, FE-05, BE-04 | TC-FE04-01, TC-BE04-01, TC-FE05-01..10 |
| 7 | Tile biên đúng với raster không chia hết | BE-04, FE-01 | TC-BE04-02, TC-BE04-03, TC-FE01-04 |
| 8 | 1 band / 16-bit / NoData render đúng hoặc lỗi rõ ràng; fallback band 1 có nhãn cảnh báo (CR-03) | BE-02, FE-07 | TC-BE02-03..08, TC-FE07-01..04 |
| 9 | Request trùng dùng lại cache | BE-04 | TC-BE04-05 |
| 10 | Lỗi rõ ràng cho size/tọa độ/upload không hợp lệ | BE-03, BE-04, FE-02 | TC-BE03-04..07, TC-BE04-06..08, TC-FE02-04 |
| 11 | Chạy dev; FastAPI serve được bản build | SH-01, INT-01 | TC-SH01-01, TC-SH01-03, TC-INT01-01 |
| 12 | Có README | INT-01 | TC-INT01-05 |
| 13 | Test cho tile window, tile biên, upload/metadata, render, cache hit | BE-01..BE-04, FE-01 | Các TC `Auto` |

## 6. Chiến lược test

- **Backend:** pytest + `fastapi.testclient`. Dùng TIFF tổng hợp sinh bằng rasterio trong `conftest.py` (BE-01), không commit file TIFF nhị phân.
- **Frontend:** Vitest cho logic thuần (`tileMath`). UI kiểm tra thủ công trên trình duyệt theo checklist trong từng task.
- **Nghiệm thu cuối:** INT-01 chạy lại toàn bộ §10 trên bản build demo trong Docker.

## 7. Change requests

| CR | Ngày | Nội dung | Task | Trạng thái |
|---|---|---|---|---|
| CR-01 | 2026-12-28 | Trang detail thành khung nhìn trên toàn raster: căn giữa tile đã chọn, chỉ tải tile trong khung nhìn + 1 vòng, tải tiếp khi cuộn/kéo | FE-05; cập nhật INT-01 | Xong (FE-05), đã nghiệm thu ở INT-01 |
| CR-02 | 2026-12-28 | Giới hạn upload 750 MB (ghi chú trên UI, chặn ngay ở trình duyệt); nút View dạng button; click tile/ảnh preview để mở | FE-06 | Xong (FE-06) |
| CR-03 | 2026-12-28 | Nhãn cảnh báo "Chỉ hiển thị band 1 / N band" cho raster `fallback-gray` | FE-07 | Xong (FE-07) |

### 7.1. CR-01 — Detail viewer với tile lân cận

**Yêu cầu:** Bấm View vẫn mở tab mới `/rasters/{id}/tiles/{x}/{y}`, nhưng trang hiện tile đó trong toàn bộ raster ở độ phân giải gốc. Không tải toàn bộ ảnh: chỉ tải tile cần để lấp khung nhìn, và tải tiếp khi người dùng cuộn sang hướng khác.

**Quyết định đã chốt (2026-12-28):**
1. Một mức zoom, tỷ lệ 1:1 với pixel gốc. Không phóng to/thu nhỏ.
2. Di chuyển bằng cuộn (chuột, trackpad, thanh cuộn, bàn phím) và kéo chuột để pan.
3. Giữ viền quanh tile đã chọn trong lúc cuộn.
4. URL giữ nguyên tile ban đầu, không cập nhật theo vị trí cuộn.
5. Mặc định: khung nhìn chiếm phần chiều cao còn lại của cửa sổ; tải sẵn 1 vòng tile quanh khung nhìn.

**Phương án:** khung cuộn native + `<img>` ảo hoá (không thêm thư viện bản đồ). Đã cân nhắc Leaflet/OpenLayers/OpenSeadragon: chỉ đáng dùng khi cần zoom nhiều cấp, việc này cần backend có tile pyramid và vẫn nằm ngoài phạm vi.

**Ảnh hưởng:**
- Spec: §1, §3.3, §4.2, §9, §10 mục 6; lịch sử ở §12.
- Backend, API contract, cache: không đổi. API tile `size=512` đã trả tile 1:1, tile biên đúng kích thước thật; quay lại vùng cũ dùng HTTP cache của trình duyệt.
- FE-04: giữ làm lịch sử; phần hiển thị được thay bởi FE-05.
- INT-01: thêm phụ thuộc FE-05, cập nhật tiêu chí 6, TC-INT01-02 và giới hạn đã biết trong README.

**Ảnh lớn hơn 512 px:** 512 là kích thước một tile tính bằng pixel gốc, không phải độ phân giải của cả ảnh. Với mặc định (`TILE_SIZE` = 512, `size` = 512), mọi raster đều hiện đủ chi tiết gốc; ảnh càng lớn thì càng nhiều tile và vùng cuộn càng rộng. Chỉ không đạt 1:1 khi cấu hình `TILE_SIZE` lớn hơn output size lớn nhất.

### 7.2. CR-02 — Upload file nặng, nút View, click tile

**Bối cảnh:** đo ngày 2026-12-28, file 902 MB (20 000 × 20 000, nén, không overview) upload và xử lý mất ~33 s trên máy cục bộ, RAM ổn định. Rủi ro chính với file nặng: giới hạn chỉ được kiểm tra sau khi nhận hết file, không có tiến độ, file ghi 2 lần lên đĩa, timeout 5 phút của Node khi qua Vite dev.

**Quyết định đã chốt (2026-12-28):**
1. Với MVP chỉ giới hạn dung lượng để luồng upload chạy ổn: mặc định **750 MB** (`750 × 1024 × 1024` byte). Không làm thanh tiến độ, xử lý nền hay upload chia phần.
2. Frontend **ghi cứng** giới hạn (không thêm endpoint cấu hình); backend vẫn kiểm tra lại.
3. Có dòng ghi chú cho người dùng về định dạng và giới hạn ngay dưới ô chọn file.
4. Nút View dạng button nổi bật, không dễ bị bỏ sót.
5. Click thẳng vào tile cũng mở trang detail như bấm View. Giả định: áp dụng cho tile trên thumbnail và ảnh preview trong popover.

**Ảnh hưởng:** spec §3.2, §3.3, §6.2, §10 mục 5 (lịch sử ở §12); backend chỉ đổi giá trị mặc định; API contract không đổi; README cập nhật giới hạn.
