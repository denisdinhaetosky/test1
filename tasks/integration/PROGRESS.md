# Integration — Progress

Thứ tự thực hiện. Đánh dấu `[x]` khi task đạt Definition of Done ([tasks/README.md §4](../README.md#4-definition-of-done-áp-dụng-cho-mọi-task)).

| Thứ tự tổng | Xong | ID | Task | Ước lượng | Phụ thuộc |
|---|---|---|---|---|---|
| 11 | [ ] | [INT-01](INT-01-build-serve-readme-acceptance.md) | Serve build, Docker demo, README, nghiệm thu | 45m | SH-01, BE-01..04, FE-01..05 |

## Checklist

- [ ] **INT-01** — Serve build, Docker demo, README, nghiệm thu

## Nghiệm thu cuối (§10 của spec)

Chạy trên bản demo Docker trong INT-01 (TC-INT01-09). Đánh dấu khi đạt:

- [ ] 1. Upload thành công TIFF RGB không CRS và GeoTIFF có CRS.
- [ ] 2. File gốc giữ nguyên; metadata + thumbnail còn sau restart.
- [ ] 3. Gallery đúng thumbnail và tỷ lệ; không tải tile trước.
- [ ] 4. Hover đúng tile; không request lại khi cùng tile.
- [ ] 5. Tooltip 128 px, click được View.
- [ ] 6. View mở tab mới, cùng vùng, tối đa 512 px mỗi tile; căn giữa tile đã chọn, tải tile lân cận theo khung nhìn, tải tiếp khi cuộn/kéo (CR-01).
- [ ] 7. Tile biên đúng với raster không chia hết cho tile size.
- [ ] 8. 1 band / 16-bit / NoData render đúng quy tắc hoặc báo lỗi rõ ràng.
- [ ] 9. Request trùng dùng lại cache.
- [ ] 10. Lỗi rõ ràng cho size/tọa độ/upload không hợp lệ.
- [ ] 11. Chạy được dev; FastAPI serve được bản build.
- [ ] 12. Có README.
- [ ] 13. Có test tối thiểu (tile window, tile biên, upload/metadata, render, cache hit).

## Ghi chú

_Ghi blocker, thay đổi phạm vi hoặc quyết định phát sinh tại đây._
