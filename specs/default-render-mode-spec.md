# Raster — Chọn cách hiển thị mặc định cho ảnh nhiều band (CR-12)

**Ngày:** 31/12/2026  
**Trạng thái:** hướng làm đã được người dùng chốt ngày 31/12/2026 (mức 4 = phương án B, tính lại raster cũ bằng script, tách khỏi CR-11). Nhãn giao diện duyệt cùng mockup SH-07. Làm trên nhánh `sp4-update1`, song song CR-11.  
**Bối cảnh:** lúc upload, backend chọn mode hiển thị mặc định (`choose_render`, `backend/app/services/raster.py`). RGB chỉ được chọn khi `colorInterp` của file có đủ Red, Green, Blue. Ảnh nhiều band khác (ví dụ ảnh 4 band Blue, Green, Red, NIR dùng để tính NDVI) luôn hiện dạng xám band 1 (`fallback-gray`), kể cả khi file ghi rõ tên band. Ví dụ: `sentinel2_small.tif` có tên band `blue, green, red, nir` nhưng vẫn hiện xám.  
**Yêu cầu (người dùng, 31/12/2026):** ảnh nhiều band, kể cả ảnh tính NDVI và ảnh thiếu thông tin, mặc định hiển thị dạng màu RGB.  
**Phạm vi:** quy tắc mặc định trên server, nên áp cho Map Viewer, Raster Viewer cũ và thumbnail.

Tài liệu này sửa quy tắc "Chọn band" ở [`tasks/README.md` §3](../tasks/README.md#3-quyết-định-đã-chốt-ngoài-spec) và [BE-02](../tasks/be/BE-02-raster-metadata-render.md). Nó dùng lại quy tắc đọc thông tin band của CR-09 ([`region-index-analysis-spec.md`](region-index-analysis-spec.md), `services/bands.py`). Đây là thay đổi **mặc định trên server** mà CR-07 cố ý không đụng ("Không bao giờ đổi mặc định trên server" của CR-07 nói về việc người xem chỉnh style, không nói về quy tắc upload).

## 1. Mục tiêu

1. Ảnh nhiều band có thông tin màu trong file (nhãn màu, tên band, bước sóng) hiện đúng màu thật.
2. Ảnh ≥ 3 band không có thông tin vẫn hiện ảnh màu (ghép band 1, 2, 3) kèm nhãn nói rõ là màu ghép theo thứ tự.
3. Mọi raster, cũ và mới, theo cùng một quy tắc; cache không trả ảnh theo quy tắc cũ.

## 2. Phạm vi

**Làm:**
- Backend: quy tắc chọn band R/G/B theo 4 mức; `render.source`; `RENDER_VERSION` 1 → 2; API contract.
- Script chạy một lần để tính lại `metadata.render` và thumbnail của raster đã upload, có chạy thử và bản sao lưu.
- Frontend: nhãn "màu ghép theo thứ tự band" ở Raster Viewer cũ (cùng chỗ nhãn CR-03) và trong khối Style của Map Viewer.

**Không làm:**
- Đổi gợi ý band Red/NIR cho NDVI (`indexBandSuggestion`). Gợi ý này vẫn **không đoán** theo thứ tự band, vì chọn sai band cho số liệu sai mà người dùng không nhận ra.
- Đoán theo mã band (`B4`, `B8`…) hay theo tên vệ tinh.
- Màu giả hồng ngoại (NIR, Red, Green) làm mặc định. Có thể thêm thành lựa chọn nhanh trong khối Style ở CR sau.
- Đổi Palette, ảnh 1 band, ảnh 2 band, overview.

## 3. Quyết định đã chốt (31/12/2026)

| # | Chủ đề | Quyết định |
|---|---|---|
| 1 | Nguồn tìm R/G/B | 4 mức theo thứ tự: `colorInterp` → tên band → bước sóng → thứ tự band; dừng ở mức đầu tiên cho đủ 3 band |
| 2 | Ảnh không có thông tin (mức 4) | **Phương án B:** ≥ 3 band (không tính alpha) → RGB = 3 band đầu không phải alpha, kèm nhãn "màu ghép theo thứ tự band" |
| 3 | Raster cũ | **Tính lại bằng script chạy một lần** (chạy thử trước, sao lưu `metadata.json` và thumbnail) |
| 4 | Cache | `RENDER_VERSION` 1 → 2 theo cơ chế `tasks/README.md` §3.1: đường dẫn cache và `?v=` của tile đổi, nên không dùng lại ảnh cũ |
| 5 | Tách CR | CR riêng (CR-12), song song CR-11; nghiệm thu chung ở INT-07 |

## 4. Quy tắc chọn mặc định (BE-19)

### 4.1. Thứ tự

1. **1 band:** như hiện nay (Palette nếu có bảng màu, ngược lại Gray).
2. **Nhiều band**, tìm band cho Red, Green, Blue theo từng mức. Một mức chỉ được dùng khi nó chỉ ra **đúng một band cho mỗi màu** và 3 band khác nhau; nếu không thì sang mức sau. Không trộn kết quả của hai mức.

| Mức | `render.source` | Band là màu X khi | Ghi chú |
|---|---|---|---|
| 1 | `colorInterp` | `colorInterp` của band là `red` / `green` / `blue` | Như hiện nay |
| 2 | `description` | Tên band (chữ thường, gộp khoảng trắng) đúng bằng `red` / `green` / `blue` | Cùng cách chuẩn hoá với `bands.py` (CR-09) |
| 3 | `wavelength` | `CENTRAL_WAVELENGTH_UM` (domain `IMAGERY`) trong: blue 0,45–0,52; green 0,52–0,60; red 0,62–0,69 µm | Khoảng red trùng `RED_WAVELENGTH_UM` của CR-09 |
| 4 | `bandOrder` | Không có mức nào ở trên đạt, và có ≥ 3 band không phải alpha | R, G, B = 3 band đầu tiên không phải alpha |

3. **Còn lại** (2 band, hoặc chỉ có 1–2 band không phải alpha): như hiện nay, `fallback-gray` band 1 (nhãn CR-03 giữ nguyên).

- Có band `colorInterp = alpha` → mode `rgba` (như hiện nay), ở mọi mức.
- Stretch giữ quy tắc BE-02: `uint8` không kéo giãn; kiểu khác P2–98 riêng từng band trên thumbnail.
- Quy tắc đặt trong module thuần (đầu vào là danh sách `bandInfo` như `extract_band_info`), để test không cần file và dùng chung với script.

### 4.2. Metadata và API

- `metadata.render` thêm `source`: `colorInterp` | `description` | `wavelength` | `bandOrder` khi mode là `rgb`/`rgba`; `null` với mode khác.
- `render.version` = 2 cho raster upload mới và raster đã tính lại.
- `thumbnailUrl` = `/api/rasters/{id}/thumbnail.png?v={render.version}` (endpoint bỏ qua query như hiện nay), để thumbnail mới không bị cache trình duyệt che (mục 8).
- Mode vẫn là `rgb`/`rgba`, không thêm mode mới. Logic style CR-07 (`isUploadCombination`, `_matches_upload`) và preset "Mặc định" không phải sửa.
- `docs/api-contract.md`: mô tả `render.source`, quy tắc 4 mức, `render.version` = 2.

### 4.3. Ví dụ mong đợi

| File | Trước | Sau |
|---|---|---|
| Ảnh RGB thường (nhãn màu) | `rgb` 1,2,3 | Không đổi, `source = colorInterp` |
| `sentinel2_small.tif` (tên `blue, green, red, nir`) | `fallback-gray` 1 | `rgb` 3,2,1, `source = description` |
| Ảnh 4 band không ghi gì | `fallback-gray` 1 | `rgb` 1,2,3, `source = bandOrder`, có nhãn |
| Ảnh 2 band | `fallback-gray` 1 | Không đổi |
| DEM 1 band, ảnh palette | `gray` / `palette` | Không đổi |

## 5. Tính lại raster cũ (BE-20)

Script `backend/scripts/rerender_defaults.py`, chạy trong container: `docker compose run --rm backend python -m scripts.rerender_defaults [--apply]`.

- **Mặc định là chạy thử:** in bảng `id`, tên file, mode/band/source trước → sau, không ghi gì. `--apply` mới ghi.
- Chỉ xử lý raster có `render.version` < 2. Chạy lại lần hai không làm gì (idempotent).
- Mỗi raster, khi `--apply`:
  1. Sao lưu `metadata.json` → `metadata.v1.json` và `thumbnail.png` → `thumbnail.v1.png` (không ghi đè bản sao lưu đã có).
  2. Mở `original.tif`, áp quy tắc mục 4, dựng thumbnail mới (lấy stretch như lúc upload).
  3. Ghi thumbnail rồi `metadata.json` bằng ghi nguyên tử (`write_bytes_atomic`, `save_metadata`): `render` mới với `version = 2`, `thumbnailUrl` có `?v=2`, `thumbnailWidth`/`Height`, `map.renderVersion` và `tileUrlTemplate` theo version mới (dùng lại hàm của `geo.py`).
  4. Lỗi đọc một raster → ghi log, bỏ qua raster đó, chạy tiếp; tổng kết số thành công/bỏ qua/lỗi ở cuối. Exit code ≠ 0 nếu có lỗi.
- Overview ngoài không tạo lại (resampling chỉ khác với Palette, mà Palette không đổi).
- Thư mục cache cũ (`cache/tiles/v1/`, `cache/map-tiles/r1-…`) **không bị xoá**; ghi trong README là xoá tay được. Không có cờ xoá tự động.
- Raster chưa tính lại vẫn chạy bình thường theo metadata version 1 (đường dẫn cache v1); chỉ khác là hiển thị theo quy tắc cũ.
- **Thứ tự triển khai:** deploy code (raster mới dùng v2) → chạy thử script → xem bảng → chạy `--apply` → kiểm tra (mục 5.1).

### 5.1. Kiểm tra sau khi chạy

- `GET /api/health` trả 200; `GET /api/rasters` trả đủ raster như trước khi chạy (số lượng bằng nhau).
- Mở Raster Viewer cũ và Map Viewer: thumbnail và tile của 1 raster RGB, `sentinel2_small.tif`, 1 ảnh 1 band hiện đúng; URL tile có `v=r2-…`.

### 5.2. Rollback

- Code: revert commit CR-12. Raster upload mới trong thời gian đó có metadata version 2 vẫn đọc được bằng code cũ (version chỉ là số trong đường dẫn cache; `source` bị bỏ qua), nhưng hiện theo `render.mode`/`bands` đã lưu (vẫn là RGB).
- Dữ liệu: với mỗi raster đã tính lại, chép `metadata.v1.json` → `metadata.json` và `thumbnail.v1.png` → `thumbnail.png`. Cache v1 còn nguyên nên dùng lại ngay. Ghi các bước này trong README.

## 6. Nhãn trên giao diện (FE-42, theo mockup SH-07)

| Nơi | Khi nào | Nội dung |
|---|---|---|
| Raster Viewer cũ (`RasterCard`, `TileDetailView`, cùng chỗ và cùng kiểu với nhãn CR-03) | `render.source = bandOrder` | Nhãn: "Màu ghép theo thứ tự band 1, 2, 3". Tooltip: "File không ghi band nào là đỏ, xanh lá, xanh dương, nên 3 band đầu được ghép thành ảnh màu theo thứ tự. Màu có thể không đúng." |
| Map Viewer, khối Style của raster | `source = bandOrder` **và** mode/band đang là của lúc upload | Một dòng `text-xs text-muted` dưới hàng R/G/B: "Màu ghép theo thứ tự band, file không ghi màu của band. Đổi band ở trên nếu màu không đúng." |

- Số band trong nhãn lấy từ `render.bands` (ví dụ ảnh có alpha ở band 1 thì là "band 2, 3, 4").
- Câu chữ trong `lib/renderNotice.ts` (legacy) và `lib/rasterStyleMessages.ts` (Map Viewer), kèm Vitest.
- Legacy chỉ thêm câu chữ vào cơ chế nhãn có sẵn (`renderNotice`), không đổi giao diện (quy ước `frontend/CLAUDE.md`).
- Kiểu `RasterMetadata.render` thêm `source?` (raster chưa tính lại không có trường này → không nhãn).

## 7. Không đổi

- Gợi ý band NDVI, endpoint phân tích, `/stats`, tham số style CR-07/CR-11.
- Ảnh 1 band, Palette, ảnh 2 band, overview.
- Upload (giới hạn, kiểm tra, lỗi), API legacy (trừ nội dung ảnh theo quy tắc mới).

## 8. Rủi ro và cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Mức 4 cho màu sai (ví dụ file xếp Blue, Green, Red) | Nhãn nói rõ là màu ghép; người xem đổi band ở khối Style; README ghi |
| Ảnh vệ tinh nhiều band bắt đầu bằng band coastal (Sentinel-2 đủ 13 band không tên) cho ảnh ghép xám nhạt | Chấp nhận (vẫn là phương án B đã chốt); nhãn; đổi band ở khối Style |
| Tên band không chuẩn ("Red band", "R") không được nhận | Chỉ nhận tên đúng như CR-09 để tránh đoán; rơi xuống mức 3/4 |
| Script hỏng metadata giữa chừng | Ghi nguyên tử; sao lưu trước; chạy thử mặc định; tiếp tục khi một raster lỗi |
| Cache cũ trả ảnh theo quy tắc cũ | `RENDER_VERSION` 2 → đường dẫn cache và `?v=` mới |
| Thumbnail và tile legacy cũ trong cache trình duyệt (`public, max-age=86400`, URL không có version) | Thumbnail: `thumbnailUrl` trong metadata thêm `?v=2` (server bỏ qua query), nên trình duyệt tải ảnh mới. Tile legacy: chấp nhận tối đa 1 ngày như đính chính ở `tasks/README.md` §3.1 (legacy không làm thêm); README ghi tải lại cứng |
| Tile và thumbnail của mọi raster render lại một lần | Chấp nhận; chỉ tốn lần đầu |

## 9. Tiêu chí nghiệm thu CR-12

- [ ] 1. Upload mới: ví dụ mục 4.3 cho đúng mode, band, `source`, `render.version = 2`.
- [ ] 2. Mỗi mức chỉ dùng khi đủ 3 band duy nhất; không trộn mức; alpha → `rgba`; ảnh 2 band và 1 band như cũ (test thuần).
- [ ] 3. Gợi ý band NDVI không đổi với mọi file mẫu.
- [ ] 4. Script: chạy thử không ghi gì; `--apply` tính lại, có sao lưu, chạy lần hai không làm gì; raster lỗi bị bỏ qua và báo; kiểm tra mục 5.1 đạt; rollback mục 5.2 thử được trên một raster.
- [ ] 5. Nhãn "màu ghép" hiện đúng chỗ ở legacy và Map Viewer, chỉ khi `source = bandOrder` (và với Map Viewer, khi đang ở tổ hợp lúc upload).
- [ ] 6. "Mặc định" của khối Style khớp quy tắc mới; khôi phục mặc định về đúng.
- [ ] 7. pytest, Vitest, build pass; tile/thumbnail không trả ảnh theo quy tắc cũ sau khi tính lại.
- [ ] 8. README (quy tắc mặc định, nhãn, script, xoá cache cũ, rollback) và `docs/api-contract.md` cập nhật.

## 10. Task

| # | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|
| 1 | BE-19 | Quy tắc chọn R/G/B theo 4 mức, `render.source`, `RENDER_VERSION` 2 | 120m | — |
| 2 | BE-20 | Script tính lại mặc định cho raster đã upload | 75m | BE-19 |
| 3 | FE-42 | Nhãn "màu ghép theo thứ tự band" ở legacy và khối Style | 60m | BE-19, mockup SH-07 duyệt |
| 4 | SH-07 (thêm) | Màn nhãn "màu ghép" trong khối Style | +15m | — |
| 5 | INT-07 (thêm) | Nghiệm thu chung CR-11 + CR-12, chạy script trên bản demo | +45m | BE-19, BE-20, FE-42 |

Tổng ~315 phút ≈ 5,25 giờ. BE-19, BE-20 làm trong lúc chờ duyệt mockup.
