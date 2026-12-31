# BE-20: Script tính lại mặc định cho raster đã upload (CR-12)

| Trường | Giá trị |
|---|---|
| Type | Task |
| Epic | Backend |
| Ước lượng | 75m |
| Phụ thuộc | BE-19 |
| Spec | `default-render-mode-spec.md` §5 |

## Mô tả

As an operator, I want one command that moves already uploaded rasters to the new default rule, with a dry run and a backup, so that old and new rasters look the same and I can undo it.

## Phạm vi

**Làm:**
1. `backend/scripts/rerender_defaults.py` (`python -m scripts.rerender_defaults [--apply]`), chạy trong container backend, dùng `Settings`/`Storage` của app.
2. Mặc định chạy thử: bảng `id`, tên file, trước → sau (mode, band, source); không ghi.
3. `--apply`, mỗi raster `render.version` < 2: sao lưu `metadata.v1.json`, `thumbnail.v1.png` (không ghi đè bản đã có); áp quy tắc BE-19; dựng thumbnail như lúc upload; ghi nguyên tử thumbnail rồi metadata (`render` với version 2 và `source`, `thumbnailUrl` `?v=2`, kích thước thumbnail, `map.renderVersion`, `tileUrlTemplate`).
4. Lỗi một raster → log (không lộ đường dẫn tuyệt đối ra ngoài log máy chủ), bỏ qua, chạy tiếp; tổng kết cuối; exit code ≠ 0 khi có lỗi.
5. README (phần backend): cách chạy, kiểm tra sau khi chạy (spec §5.1), rollback (spec §5.2), xoá tay cache `v1`/`r1-…`.

**Không làm:**
- Xoá cache cũ tự động. Tạo lại overview. Chạy script trên `storage/` của người dùng (chỉ chạy trên bản sao trong test và trên bản demo ở INT-07; chạy trên dữ liệu thật do người dùng quyết định).

## Acceptance Criteria

- [ ] AC1: Chạy thử không đổi file nào trong `storage/` (so mtime/hash).
- [ ] AC2: `--apply` tính lại đúng, có sao lưu; tile và thumbnail sau đó theo quy tắc mới, URL tile có `v=r2-…`.
- [ ] AC3: Chạy lại lần hai không làm gì; raster version 2 (upload mới) bị bỏ qua.
- [ ] AC4: Một raster lỗi (file gốc mất) không chặn raster khác; tổng kết và exit code đúng.
- [ ] AC5: Rollback bằng bản sao lưu trả lại đúng hiển thị cũ (dùng lại cache v1).

## Test cases

| ID | Loại | AC | Điều kiện ban đầu | Bước | Kết quả mong đợi |
|---|---|---|---|---|---|
| TC-BE20-01 | Auto | AC1 | `storage` tạm với 3 raster version 1 | Chạy thử | Không file nào đổi; bảng có 3 dòng |
| TC-BE20-02 | Auto | AC2 | Như trên | `--apply` | Metadata version 2, `source`, bản sao lưu có; map tile `v=r2-…` |
| TC-BE20-03 | Auto | AC3 | Sau TC-BE20-02 | `--apply` lần hai | Không ghi gì |
| TC-BE20-04 | Auto | AC4 | Một raster mất `original.tif` | `--apply` | Raster khác xong; exit code ≠ 0; tổng kết nêu lỗi |
| TC-BE20-05 | Manual | AC5 | Một raster đã tính lại | Chép bản sao lưu về | Hiển thị như trước khi chạy |

## Kết quả test

_Điền khi hoàn thành: ngày, lệnh đã chạy, pass/fail, ghi chú._
