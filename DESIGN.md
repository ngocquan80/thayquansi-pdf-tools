---
version: "alpha"
name: "Drafting Paper & Blueprint Ink — PDF 0đ"
description: "Hệ thống thiết kế giáo dục biên tập tối ưu tiếng Việt cho pdf.thayquansi.id.vn — đồng bộ 100% chuẩn Drafting Paper & Blueprint Ink từ thayquansi.id.vn (WCAG 2.2 AA >= 4.5:1, tự lưu trữ Lora + Be Vietnam Pro, 0 CDN ngoài)."
colors:
  ground: "#FAF8F4"
  primary: "#124E96"
  on-primary: "#FFFFFF"
  primary-hover: "#0B3970"
  secondary: "#555F6E"
  on-secondary: "#FFFFFF"
  accent: "#162238"
  on-accent: "#F7F8FA"
  craft: "#9E4726"
  on-craft: "#FFFFFF"
  craft-hover: "#7C361C"
  surface: "#FFFFFF"
  on-surface: "#343D4B"
  surface-tint: "#EDF3FA"
  surface-muted: "#F3EFE7"
  heading: "#18202B"
  border: "#DFDCD4"
  border-strong: "#C7C2B7"
  focus-ring: "#1B66C9"
  success: "#0F5132"
  success-surface: "#E7F5ED"
  warning: "#7C2D12"
  warning-surface: "#FEF3C7"
  danger: "#991B1B"
  danger-surface: "#FDECEC"
typography:
  display:
    fontFamily: "Lora"
    fontSize: "2.75rem"
    fontWeight: "600"
    lineHeight: "1.18"
  heading:
    fontFamily: "Lora"
    fontSize: "1.5rem"
    fontWeight: "600"
    lineHeight: "1.28"
  body:
    fontFamily: "Be Vietnam Pro"
    fontSize: "1rem"
    fontWeight: "400"
    lineHeight: "1.65"
  caption:
    fontFamily: "Be Vietnam Pro"
    fontSize: "0.875rem"
    fontWeight: "500"
    lineHeight: "1.5"
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
components:
  navbar:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.heading}"
    typography: "{typography.body}"
    height: "68px"
    padding: "16px"
  privacy-banner:
    backgroundColor: "{colors.surface-tint}"
    textColor: "{colors.primary-hover}"
    typography: "{typography.caption}"
    padding: "8px 16px"
  hero-band:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.on-surface}"
    typography: "{typography.display}"
    padding: "32px"
  guide-band:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "32px"
  tool-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "24px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  button-craft:
    backgroundColor: "{colors.craft}"
    textColor: "{colors.on-craft}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  button-craft-hover:
    backgroundColor: "{colors.craft-hover}"
    textColor: "{colors.on-craft}"
    height: "44px"
  badge-step-index:
    backgroundColor: "{colors.craft}"
    textColor: "{colors.on-craft}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  badge-success:
    backgroundColor: "{colors.success-surface}"
    textColor: "{colors.success}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  badge-warning:
    backgroundColor: "{colors.warning-surface}"
    textColor: "{colors.warning}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  badge-danger:
    backgroundColor: "{colors.danger-surface}"
    textColor: "{colors.danger}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  footer-bar:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.caption}"
    padding: "48px"
  divider:
    backgroundColor: "{colors.border}"
    height: "1px"
  divider-strong:
    backgroundColor: "{colors.border-strong}"
    height: "1px"
  focus-indicator:
    backgroundColor: "{colors.focus-ring}"
    height: "2px"
---

## Overview

**Drafting Paper & Blueprint Ink — PDF 0đ** là bản đồng bộ hoàn toàn hệ thống thiết kế của blog giáo dục cá nhân **Học và làm từ nhu cầu** (`thayquansi.id.vn`) sang bộ 10 tiện ích xử lý PDF chạy 100% cục bộ trên trình duyệt tại `https://pdf.thayquansi.id.vn/`. Ngôn ngữ thị giác kết hợp nền giấy bản vẽ ngà ấm (`#FAF8F4`), mực xanh bản vẽ (`#124E96`), điểm nhấn gốm đất nung (`#9E4726`) và chân trang mực xanh đen (`#162238`) giúp giáo viên thao tác dễ chịu trên máy tính, máy chiếu và điện thoại.

## Colors

Mọi cặp chữ/nền đều đạt hoặc vượt chuẩn **WCAG 2.2 AA** (`>= 4.5:1` cho văn bản thường, `>= 3:1` cho viền tương tác và vòng `:focus-visible`):

- **Ground (`#FAF8F4`) & Surface (`#FFFFFF`):** Nền giấy ngà ấm cho trang, thẻ công cụ và khung làm việc PDF sáng rõ.
- **Surface Tint (`#EDF3FA`) & Surface Muted (`#F3EFE7`):** Dải cam kết quyền riêng tư, vùng kéo-thả tệp khi rê chuột, khối hướng dẫn 3 bước và khung nền xem trước trang PDF.
- **Primary (`#124E96`) & Primary Hover (`#0B3970`) với On-Primary (`#FFFFFF`) — `8.22:1` & `11.45:1`:** Nút xử lý PDF chính, biểu tượng công cụ và liên kết điều hướng.
- **Craft (`#9E4726`), Craft Hover (`#7C361C`) & On-Craft (`#FFFFFF`) — `6.21:1` & `8.32:1`:** Số chỉ mục bước `01..03`, ngôi sao ghim công cụ yêu thích, xác nhận hành động cảnh báo và điểm nhấn `404`.
- **Accent (`#162238`) & On-Accent (`#F7F8FA`) — `14.97:1`:** Chân trang neo mực đồng bộ `thayquansi.id.vn`.
- **Heading (`#18202B`, `15.46:1`), On-Surface (`#343D4B`, `10.34:1`) & Secondary (`#555F6E`, `6.09:1`):** Phân tầng rõ tiêu đề, nội dung hướng dẫn và nhãn phụ.
- **Semantic Status on Light Paper:** Thành công (`#0F5132` trên `#E7F5ED`, `8.7:1`), Cảnh báo (`#7C2D12` trên `#FEF3C7`, `8.8:1`), Lỗi (`#991B1B` trên `#FDECEC`, `7.5:1`) — luôn đi kèm ký hiệu `✓`, `!`, `✕`.

## Typography

Tự lưu trữ 100% (`@fontsource`, bảo toàn CSP `font-src 'self'`, chỉ nạp subset `vietnamese` + `latin`):

- **Display & Heading (`Lora`, `500/600/700`, `500-italic`):** Tiêu đề thương hiệu, tiêu đề trang `<h1>`, phân mục `<h2>` và tên 10 công cụ.
- **Body & UI (`Be Vietnam Pro`, `400/500/600/700`):** Hướng dẫn, nhãn biểu mẫu, nút bấm và số liệu (`font-variant-numeric: tabular-nums` cho số trang, dung lượng KB/MB, tỷ lệ nén).

## Layout & Shapes

- Khung trang chính tối đa `1160px`, khối hướng dẫn đọc dài `760px` (`max-w-3xl`).
- Họa tiết lưới giấy bản vẽ mảnh (`28px`) **chỉ** dùng ở vùng Hero trang chủ; 10 trang công cụ giữ nền giấy sạch `#FAF8F4` để không làm nhiễu thị giác khi kiểm tra trang PDF.
- Bo góc nhất quán: nút/ô nhập `6px` (`sm`), thẻ công cụ `10px` (`md`), khung làm việc/dải hướng dẫn `14px` (`lg`), nhãn đếm/chỉ mục `9999px` (`full`).
- Mọi vùng chạm tối thiểu `44×44px`, tôn trọng `@media (prefers-reduced-motion: reduce)`.
