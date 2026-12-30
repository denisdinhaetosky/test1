# FE-29: Lưu vùng đã vẽ thành Dataset (CR-09)

| Trường | Giá trị |
|---|---|
| Type | Story |
| Epic | Frontend |
| Ước lượng | 60m |
| Phụ thuộc | FE-26 (danh sách vùng ở FE-28 nếu đã có) |
| Spec | `region-index-analysis-spec.md` §3 #3, #10; §7.5 |
| Trạng thái | **Hoãn 30/12/2026** (người dùng quyết định: chưa cần lưu vùng lên server, CR-09 chỉ dùng vùng trong phiên). Làm ở CR sau. |

## Mô tả

As an analyst, I want to save a region I drew as a vector dataset, so that I can reuse it later and share it with others.

## Phạm vi

**Làm:**
1. Nút "Lưu thành Dataset" cho vùng đang chọn; hộp nhập tên (mặc định `vung-YYYYMMDD-HHmmss`, kiểm tra ký tự tên file), Esc/huỷ trả focus.
2. Module thuần dựng FeatureCollection một feature `properties: { name }` → `File` `{tên}.geojson`; Vitest.
3. Gửi qua `uploadVectorWithProgress` hiện có, toast tiến độ → kết quả; làm mới danh sách Dataset.
4. Không tự thêm layer; vùng vẽ giữ nguyên.

**Không làm:**
- Lưu nhiều vùng một lần; sửa dataset đã lưu.

## Acceptance Criteria

- [ ] AC1: Lưu thành công → dataset mới trong tab Dataset, thêm lên map đúng vị trí, chọn lại được làm vùng (`fid` 0).
- [ ] AC2: GeoJSON gửi đi hợp lệ RFC 7946, đúng một feature.
- [ ] AC3: Lỗi (mạng, giới hạn) → toast lỗi, vùng không mất.
- [ ] AC4: Bàn phím dùng được; focus đúng sau lưu/huỷ.
- [ ] AC5: Vitest và build pass.

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-FE29-01 | Auto | AC2 | — | Vitest dựng file | Đúng cấu trúc, tên file |
| TC-FE29-02 | Manual | AC1 | 1 vùng vẽ | Lưu, thêm dataset lên map, chọn feature | Khớp vùng vẽ |
| TC-FE29-03 | Manual | AC3 | Backend dừng | Lưu | Toast lỗi, vùng còn |
| TC-FE29-04 | Auto | AC5 | — | `npm run test`, `npm run build` | Pass |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
