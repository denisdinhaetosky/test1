# FE-38: Mục Cài đặt và lựa chọn "Chuyển vị trí" (CR-11)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 120m |
| Phụ thuộc | mockup SH-07 đã duyệt |
| Spec | `map-viewer-refinements-spec.md` §3 #1, #2; §4 |

## Mô tả

As a map user, I want the map to jump straight to a layer, region or feature, with an option to turn the fly animation back on, so that I do not wait for the animation every time.

Bối cảnh: 5 chỗ chuyển vị trí đều gọi `fitBounds`/`flyTo` mặc định (bay): `map/layerSync.ts` `zoomToLayer` (menu Zoom tới layer, `DatasetList` sau khi thêm, `MapView` sau upload, nút phóng tới raster của tab Phân tích), `useDraw.zoomTo`, `usePickFeature.zoomToSelected`.

## Phạm vi

**Làm:**
1. `lib/cameraMotion.ts` (thuần): kiểu `CameraMotion = 'jump' | 'fly'`, danh sách lựa chọn có nhãn và câu mô tả (từ module messages), `readCameraMotion`/`writeCameraMotion` (khóa `mapViewer.cameraMotion`, mặc định `jump`, giống `lib/theme.ts`), hàm cho tùy chọn camera theo lựa chọn (`animate: false` cho `jump`).
2. Composable (ví dụ `useCameraMotion`) giữ lựa chọn trong phiên; `MapView` tạo một lần và `provide`.
3. `layerSync.zoomToLayer`, `MapLike`: nhận lựa chọn; `jump` → `fitBounds(…, { padding, maxZoom, animate: false })`, điểm đơn → `jumpTo({ center, zoom })`. `useLayers.zoomTo`, `useDraw.zoomTo`, `usePickFeature.zoomToSelected` đọc lựa chọn. Khung (padding, `maxZoom`, `REGION_FIT`) giữ nguyên.
4. `SettingsPopover.vue` (hoặc tên theo mockup): nút `UiIconButton` `#mv-settings-button` "Cài đặt" (icon `Settings`) trước nút theme; popover `role="dialog"` "Cài đặt", `<fieldset>` "Chuyển vị trí", radio gốc `name="cameraMotion"` kèm câu mô tả (`aria-describedby`). Mở/đóng và trả focus theo spec §4.3, cách làm như `BasemapPicker`.
5. Câu chữ trong `lib/settingsMessages.ts` (hoặc tên tương đương) kèm Vitest.
6. `frontend/CLAUDE.md`: mục Cài đặt và quy tắc "mọi chỗ chuyển vị trí đọc `cameraMotion`".

**Không làm:**
- Lựa chọn "Trượt nhanh"; đưa theme vào Cài đặt.

## Acceptance Criteria

- [ ] AC1: Chưa từng chọn → cả 5 chỗ chuyển ngay (`animate: false` / `jumpTo`), khung như trước.
- [ ] AC2: Chọn "Bay" → cả 5 chỗ bay như trước; có hiệu lực ngay, không tải lại trang.
- [ ] AC3: Ghi nhớ qua tải lại; giá trị lạ, không có, storage bị chặn → `jump`; ghi lỗi không làm hỏng trang.
- [ ] AC4: Popover: mở/đóng bằng chuột và bàn phím, phím mũi tên đổi lựa chọn, Esc trả focus về nút, click ngoài đóng; nhãn đầy đủ; hai theme; không bị che ở 1024/1366/1920.
- [ ] AC5: Vitest, build pass; `frontend/CLAUDE.md` cập nhật.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE38-01 | Auto | AC1, AC2 | Map giả ghi lại lời gọi | `zoomToLayer` (bounds và điểm đơn) với `jump` và `fly` | `jump`: `fitBounds` có `animate: false`, `jumpTo`; `fly`: như trước |
| TC-FE38-02 | Auto | AC1 | Map giả | `useDraw.zoomTo`, `usePickFeature.zoomToSelected` với `jump` | Tùy chọn có `animate: false`, giữ `REGION_FIT` |
| TC-FE38-03 | Auto | AC3 | Storage giả | Đọc: rỗng, `fly`, giá trị lạ, ném lỗi; ghi: ném lỗi | `jump`, `fly`, `jump`, `jump`; ghi không ném |
| TC-FE38-04 | Manual | AC1, AC2 | Chrome, 2 raster ở xa nhau | Zoom tới layer, thêm dataset, upload, phóng tới vùng/feature/raster; đo thời gian camera | `jump`: tới đích trong 1 khung hình; `fly`: có hiệu ứng |
| TC-FE38-05 | Manual | AC4 | Chrome | Chỉ bàn phím: Tab tới nút, Enter, ←/→, Esc; axe; 2 theme × 3 viewport | Đạt, axe không có lỗi `serious`/`critical` |

## Ghi chú / Rủi ro

- `prefers-reduced-motion`: MapLibre tự bỏ hiệu ứng, "Bay" cũng chuyển ngay; không xử lý thêm (spec §4.1).

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
