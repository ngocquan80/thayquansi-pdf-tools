# AGENTS.md — Tiện ích PDF 0đ (`thayquansi-pdf-tools`, AGPL-3.0-only)

## [RELEASE & NON-OVERWRITE VERSIONING CONTRACT — TIER 2]
1. **Phân 2 mức thay đổi:**
   - **Vá lỗi nhỏ (Hotfix / Patch):** sửa lỗi hiển thị, chính tả tiếng Việt, vá lỗi công cụ nhỏ → commit trực tiếp trên nhánh hiện hành, giữ nguyên kiểm định build fail-closed (`npm run build:thayquansi`).
   - **Nâng cấp thực chất (Minor / Major Upgrade):** thêm công cụ mới, nâng cấp lõi WASM/PyMuPDF, thay đổi kiến trúc build hoặc giao diện lớn → **bắt buộc chốt annotated Git Tag bất biến** (`git tag -a "vX.Y-<moc>-YYYY-MM-DD" -m "..."`) trên commit ổn định trước khi nâng cấp, và ghi nhận thẻ mốc lịch sử Tầng 2 (không sao chép nhị phân WASM nặng sang kho tĩnh lưu trữ).
2. **Đại tu kiến trúc lớn:** Khi thay đổi cấu trúc không tương thích ngược cần duy trì song song bản cũ, tạo kho/dự án triển khai mới thay vì ghi đè phá vỡ bản ổn định.
3. **Bất biến tuân thủ AGPL-3.0 & Air-gapped:** Giữ nguyên cổng kiểm định fail-closed của `scripts/build-thayquansi.mjs` (`<= 25 MiB`/tệp, `0` CDN ngoài, cập nhật ngày & tóm tắt sửa đổi trong `CHANGES_THAYQUANSI.md`, bảo toàn `LICENSE` và `/LICENSE.txt`).
