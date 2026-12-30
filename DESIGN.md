---
version: "alpha"
name: "Drafting Paper & Blueprint Ink v3: PDF 0đ"
description: "Hệ thống thiết kế biên tập chống AI slop v3 cho pdf.thayquansi.id.vn (bộ 12 tiện ích xử lý PDF cục bộ 0đ): giữ xanh lam cũ (#124E96) trên nền giấy ấm (#FAF8F4), giữ aqua nhẹ (#EAF4F4/#85CED1/#0D5F66), thay hoàn toàn màu đỏ UI bằng đồng ấm tone sur tone (#6E5423/#523E18/#F5EFE3), bỏ bo viên thuốc, khóa đúng 2 họ phông (Lora 700 chỉ cho h1/h2 và Be Vietnam Pro 1rem/400 đồng nhất cho phần còn lại), giữ viền giấy mảnh 1px-2px và hiệu ứng hover nhẹ có prefers-reduced-motion."
colors:
  ground: "#FAF8F4"
  surface: "#FFFFFF"
  soft: "#F3EFE7"
  surface-tint: "#EDF3FA"
  heading: "#18202B"
  ink: "#343D4B"
  muted: "#555F6E"
  primary: "#124E96"
  primary-hover: "#0B3970"
  accent: "#162238"
  on-accent: "#F7F8FA"
  focus-ring: "#1B66C9"
  aqua-tint: "#EAF4F4"
  aqua: "#85CED1"
  aqua-ink: "#0D5F66"
  bronze-soft: "#F5EFE3"
  bronze: "#6E5423"
  bronze-ink: "#523E18"
typography:
  display:
    fontFamily: "Lora"
    fontSize: "2.25rem"
    fontWeight: "700"
    lineHeight: "1.18"
  heading:
    fontFamily: "Lora"
    fontSize: "1.5rem"
    fontWeight: "700"
    lineHeight: "1.3"
  body:
    fontFamily: "Be Vietnam Pro"
    fontSize: "1rem"
    fontWeight: "400"
    lineHeight: "1.65"
rounded:
  sm: "6px"
  md: "10px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
components:
  page-shell:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "24px"
  navbar:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.heading}"
    typography: "{typography.body}"
    height: "68px"
    padding: "16px"
  privacy-banner:
    backgroundColor: "{colors.surface-tint}"
    textColor: "{colors.primary-hover}"
    typography: "{typography.body}"
    padding: "8px 16px"
  hero-band:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    padding: "28px"
  guide-band:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "28px"
  tool-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "20px"
  dropzone:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "24px"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.heading}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  button-bronze:
    backgroundColor: "{colors.bronze}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  button-bronze-hover:
    backgroundColor: "{colors.bronze-ink}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 20px"
    height: "44px"
  step-index:
    backgroundColor: "{colors.bronze}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "4px 12px"
  status-success:
    backgroundColor: "{colors.aqua-tint}"
    textColor: "{colors.aqua-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  status-warning:
    backgroundColor: "{colors.bronze-soft}"
    textColor: "{colors.bronze-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  status-error:
    backgroundColor: "{colors.bronze-soft}"
    textColor: "{colors.bronze-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "6px 12px"
  footer-bar:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body}"
    padding: "40px"
  focus-indicator:
    backgroundColor: "{colors.focus-ring}"
    height: "3px"
---

## Overview

**Drafting Paper & Blueprint Ink (Sửa nhẹ v3)** cho `pdf.thayquansi.id.vn` đồng bộ hoàn toàn hệ thống thiết kế của blog giáo dục cá nhân **Học và làm từ nhu cầu** (`thayquansi.id.vn`) sang bộ 12 tiện ích xử lý PDF chạy 100% cục bộ trên trình duyệt (AGPL-3.0-only, 0 CDN ngoài). Hệ thống giữ xanh lam bản vẽ (`#124E96`) trên nền giấy ngà ấm (`#FAF8F4`), giữ aqua nhẹ bổ trợ (`#EAF4F4`/`#85CED1`/`#0D5F66`), thay hoàn toàn mọi màu đỏ UI bằng đồng ấm tone sur tone với nền giấy (`#6E5423`/`#523E18`/`#F5EFE3`), bỏ khung viên thuốc, khóa 2 họ phông chữ tự lưu trữ với toàn bộ phần ngoài tiêu đề đồng nhất một cỡ `1rem` một nét `400`, giữ viền giấy mảnh tiết chế và hiệu ứng hover nhẹ có `prefers-reduced-motion`.

## Colors

Toàn bộ giao diện giữ đúng **3 cụm sắc độ hài hòa (Xanh lam bản vẽ, Aqua nhẹ, Giấy ấm / Đồng ấm)** cùng mực chữ trung tính, đạt **0% màu đỏ ở vỏ UI** và **0% đen tuyền `#000000`**, mọi cặp chữ/nền đều đạt chuẩn WCAG 2.2 AA/AAA (`>= 4.5:1`):

- **Nhóm 1: Xanh lam chủ đạo & Mực chữ (Blueprint Ink):**
  - `primary` (`#124E96`) và `primary-hover` (`#0B3970`): Nút xử lý PDF chính, biểu tượng công cụ, tab đang chọn và liên kết (`8.22:1` và `11.45:1` với `#FFFFFF`; `7.75:1` trên `#FAF8F4`).
  - `surface-tint` (`#EDF3FA`) và `focus-ring` (`#1B66C9`): Dải cam kết quyền riêng tư, vùng kéo-thả tệp khi rê chuột và vòng lấy nét `:focus-visible` (kèm viền xanh nhạt `#B9CFE9` trong CSS).
  - `accent` (`#162238`) và `on-accent` (`#F7F8FA`): Chân trang mực xanh đen đồng bộ `thayquansi.id.vn` (`14.97:1`).
  - `heading` (`#18202B`, `15.46:1`), `ink` (`#343D4B`, `10.34:1`) và `muted` (`#555F6E`, `6.09:1`): Phân tầng tiêu đề, nội dung hướng dẫn và nhãn phụ trên `#FAF8F4`.
- **Nhóm 2: Giấy ấm (Warm Drafting Paper):**
  - `ground` (`#FAF8F4`): Nền giấy ngà ấm toàn trang (Hue `40.0°`).
  - `surface` (`#FFFFFF`): Thẻ công cụ, khung làm việc PDF và nút phụ.
  - `soft` (`#F3EFE7`): Dải hướng dẫn 3 bước, thanh tab phụ và khung nền xem trước trang PDF.
  - Viền giấy mảnh tiết chế trong CSS dùng `#DFDCD4` và `#C7C2B7`.
- **Nhóm 3: Aqua nhẹ (Bổ trợ trạng thái hoàn thành & an toàn cục bộ):**
  - `aqua-tint` (`#EAF4F4`), `aqua` (`#85CED1`), `aqua-ink` (`#0D5F66`): Trạng thái hoàn thành, dải cam kết cục bộ và đường nhấn phụ (`6.59:1` trên `#EAF4F4`, `7.38:1` trên `#FFFFFF`).
- **Nhóm 4: Đồng ấm thay hoàn toàn màu đỏ UI (Tone sur tone nền giấy, Hue `39.2°`):**
  - `bronze` (`#6E5423`), `bronze-ink` (`#523E18`), `bronze-soft` (`#F5EFE3`, kèm viền mảnh `#CFC1A3` trong CSS): Chỉ mục bước `01..03`, ngôi sao ghim yêu thích, nút xóa tệp/xác nhận cảnh báo, hộp lưu ý PDF ảnh scan, cảnh báo lỗi và tiêu đề `404` (`7.11:1` với `#FFFFFF`, `8.90:1` AAA trên `#F5EFE3`). Luôn đi kèm ký hiệu `✓`, `!`, `✕`.

## Typography

Tự lưu trữ 100% (`@fontsource`, bảo toàn CSP `font-src 'self'`, chỉ nạp subset `vietnamese` + `latin`), khóa chặt **đúng 2 họ phông chữ (`R15`)**, **chỉ 2 trọng số Bold `700` cho tiêu đề chính và Regular `400` cho toàn bộ phần còn lại (`R11`)**, và **tối đa 4 cỡ chữ (`R12`)**:

- **Tiêu đề chính (`Lora`, generic `serif`):** Chỉ dùng cho `h1` (`display`: `2.25rem`, `700`, `1.18`) và `h2` (`heading`: `1.5rem`, `700`, `1.3`).
- **Toàn bộ phần ngoài tiêu đề (`Be Vietnam Pro`, generic `sans-serif`):** Mọi `h3`, đoạn văn, nhãn biểu mẫu, nút bấm, tab, khung chọn tệp, hướng dẫn, câu hỏi thường gặp, hộp thoại và chân trang dùng chung **một cỡ `1rem` (`16px`)** và **một trọng số `400`** (`line-height: 1.65`; giữ `font-variant-numeric: tabular-nums` cho số trang, dung lượng KB/MB và tỷ lệ nén). Cấm bôi đậm nhấn mạnh rải rác, cấm `italic`/`oblique` và cấm `text-transform: uppercase`.
- **Cấm phông AI-slop & bỏ phông kỹ thuật monospace trên vỏ UI (`R01` đến `R04`, `R15`):** Cấm tuyệt đối `Inter`, `Instrument Serif`, `Geist`, `Georgia` và mọi họ `monospace` (`ui-monospace`, `Consolas`, `JetBrains Mono`, `Fira Code`, `font-mono`). Mọi thẻ `<code>`, `<pre>`, `<kbd>`, `<samp>` và khung xem Markdown giữ `font-family: inherit`.

## Layout

- **Khung trang gọn thoáng:** Tối đa `1160px` cho Trang chủ 12 công cụ lưới `3x4`, `920px` cho khung làm việc công cụ chuẩn (`1160px` cho khung chia đôi Markdown/HTML sang PDF), và `68ch` cho khối hướng dẫn giáo viên.
- **Lưới giấy bản vẽ tiết chế:** Họa tiết lưới mảnh (`28px`) chỉ đặt ở vùng Hero trang chủ; 12 trang công cụ giữ nền giấy sạch `#FAF8F4` để kiểm tra trang PDF rõ nét.
- **Không đường kẻ `<hr>` (`R14`) & an toàn di động:** Cấm `<hr>`, `.section-divider`, `.divider*`, `divide-y` và `---` phân đoạn trong thân Markdown. Header `sticky` tự chuyển về `position: static` khi `max-width: 760px` hoặc `max-height: 500px`; mọi vùng chạm tương tác tối thiểu `44x44px`.

## Elevation & Depth

- **Viền giấy mảnh & hover có kiểm soát (`R07`, `R08`):** Thẻ công cụ và khung làm việc dùng nền giấy `#FFFFFF` kết hợp viền giấy mảnh `1px-2px` (`#DFDCD4`, `#C7C2B7`, `#B9CFE9`, `#CFC1A3`) và bóng dịu (cấm viền thô `>= 4px` và cấm `box-shadow: 0 0 0 ...` giả viền). Hiệu ứng hover ngắn `150-180ms ease` chỉ đặt trong CSS trên thuộc tính cụ thể (`background-color`, `border-color`, `color`, `box-shadow`, `transform`) và bắt buộc kèm `@media (prefers-reduced-motion: reduce)`.
- **Cấm hoạt họa trang trí:** Cấm tuyệt đối `@keyframes`, `@view-transition`, `scroll-behavior: smooth`, `transition-all`, `animate-spin`/`animate-pulse`/`animate-bounce` và hoạt họa SVG SMIL.

## Shapes

- **Hai bán kính bo góc vuông mềm (`R06`):** `{rounded.sm}` (`6px`) cho nút bấm, ô nhập, nhãn trạng thái, chỉ mục bước `01..03` và nút cuộn đầu trang; `{rounded.md}` (`10px`) cho thẻ công cụ, vùng kéo-thả tệp, khung làm việc và hộp thoại.
- **Cấm khung viên thuốc (`R06`):** Cấm `border-radius: 999px`, `border-radius: 9999px`, `rounded-full`, `--ds-rounded-full`, `.pill`, `.lp-pill-btn*`, `.lp-badge`, `.lp-chip`.

## Components

Mọi thành phần giao diện đảm bảo tương phản `>= 4.5:1`, vùng chạm `>= 44x44px`, vòng lấy nét `:focus-visible { outline: 3px solid #1B66C9; outline-offset: 2px; }`, tiếng Việt tự nhiên rõ ràng:

- **Vùng chọn tệp cục bộ (`.dp-dropzone`):** Viền đứt nét `2px dashed #C7C2B7` trên nền `#FAF8F4`, chuyển sang `#EDF3FA` và viền `#124E96` khi rê chuột, kéo thả tệp hoặc lấy nét bàn phím.
- **Hộp thoại trạng thái & cảnh báo:** Dùng thẻ vuông mềm `10px`, biểu tượng và nhãn trạng thái bo `6px` (`#EAF4F4`/`#0D5F66` cho thành công, `#EDF3FA`/`#124E96` cho thông tin, `#F5EFE3`/`#523E18` cho cảnh báo và lỗi), đóng được bằng phím `Esc` và trả lại tiêu điểm.
- **Khối hướng dẫn giáo viên (`#huong-dan-cong-cu`):** Giữ nguyên cấu trúc 3 tình huống, 3 bước thực hiện, lưu ý kỹ thuật cục bộ (viền trái `2px solid #124E96`), `<details>` hỏi đáp và liên kết chéo công cụ PDF liên quan.

## Do's and Don'ts

### Do's:
- DO giữ xanh lam cũ (`#124E96`) làm màu chủ đạo trên nền giấy ấm (`#FAF8F4`/`#FFFFFF`/`#F3EFE7`), aqua nhẹ (`#EAF4F4`/`#85CED1`/`#0D5F66`) cho trạng thái hoàn thành và đồng ấm (`#6E5423`/`#523E18`/`#F5EFE3`) thay toàn bộ màu đỏ UI.
- DO giữ đúng 2 họ phông tự lưu trữ (`Lora` `700` chỉ dùng cho `h1`/`h2`, và `Be Vietnam Pro` `1rem`/`400` đồng nhất cho phần còn lại), viền giấy mảnh `1px-2px`, bo góc `6px`/`10px` và hiệu ứng hover cục bộ có `prefers-reduced-motion`.
- DO bảo toàn 100% logic xử lý PDF/WASM cục bộ, cổng kiểm định fail-closed AGPL-3.0 (`scripts/build-thayquansi.mjs`), `0` dấu em dash (`U+2014`) và `0` đường kẻ phân đoạn.

### Don'ts:
- DON'T dùng màu đỏ/gốm cũ (`#9E4726`, `#7C361C`, `#991B1B`, `#DC2626`, `#EF4444`, `#FDECEC`) hay đen tuyền (`#000000`) trên vỏ UI Drafting Paper v3.
- DON'T dùng `Inter`, `Instrument Serif`, `Geist`, `Georgia`, `monospace`, `font-semibold`/`font-medium`/`italic`, `uppercase`, dấu em dash (`U+2014`), khung viên thuốc (`999px`/`9999px`/`rounded-full`/`.pill*`), viền thô `>= 4px`, `box-shadow` giả viền, `<hr>`/`divide-y`/`.section-divider`, hay `@keyframes`/`transition-all`/`animate-*`/`scroll-behavior: smooth`.
- DON'T thay đổi `vendor/**`, `public/**`, logic lõi xử lý PDF/WASM, hoặc làm lệch bộ thẻ SEO/meta description đã chốt.
