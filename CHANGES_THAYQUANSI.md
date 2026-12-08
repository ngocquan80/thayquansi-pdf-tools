# Thông báo Sửa đổi — Tiện ích PDF 0đ (`thayquansi-pdf-tools`)

Tệp này ghi nhận các thay đổi thực hiện trên mã nguồn gốc **BentoPDF** theo **Điều 5** (Thông báo sửa đổi nổi bật kèm ngày tháng) và **Điều 13** (Cung cấp mã nguồn cho người dùng tương tác qua mạng) của giấy phép **GNU Affero General Public License v3.0 (AGPL-3.0-only)**.

- **Ngày phát hành bản sửa đổi:** `2026-12-08` (đồng bộ giao diện **Drafting Paper & Blueprint Ink** trên toàn bộ 12 trang & DOM động, phông tự lưu trữ `Lora` + `Be Vietnam Pro`, bộ Favicon Blueprint Ink và Service Worker `thayquansi-pdf-v4`)
- **Dự án gốc (Upstream):** [alam00000/bentopdf](https://github.com/alam00000/bentopdf) — phiên bản `v2.8.12` (commit `f1d685bcf607c904f0c6fb385e8048974a2bc8b0`)
- **Kho mã nguồn bản fork công khai (AGPL-3.0):** [https://github.com/ngocquan80/thayquansi-pdf-tools](https://github.com/ngocquan80/thayquansi-pdf-tools)
- **Giấy phép áp dụng:** `GNU AGPL-3.0-only` (xem toàn văn tại [`LICENSE`](./LICENSE) và `/LICENSE.txt` trên bản dựng web)
- **Mục đích sử dụng:** Bộ 10 tiện ích xử lý PDF miễn phí 0đ, chạy 100% cục bộ trên trình duyệt (không gửi tệp lên máy chủ), phục vụ cộng đồng giáo viên Việt Nam tại `https://pdf.thayquansi.id.vn` (`thayquansi.id.vn`).

## 1. Danh sách 10 công cụ PDF được giữ lại

1. **Ghép PDF** (`merge-pdf.html`) — Nối nhiều tệp PDF (Chế độ Tệp & Chế độ Trang), giữ mục lục.
2. **Tách trang PDF** (`split-pdf.html`) — Tách theo khoảng trang, chẵn/lẻ, từng trang, chọn trực quan, bookmark, hoặc chia N trang/tệp.
3. **Sắp xếp & Nhân bản trang** (`organize-pdf.html`) — Kéo thả, nhân bản, xóa và nhập thứ tự trang.
4. **Xoay trang PDF** (`rotate-pdf.html`) — Xoay từng trang hoặc xoay hàng loạt theo bước 90°.
5. **Ảnh sang PDF** (`image-to-pdf.html`) — Chuyển ảnh `JPG, PNG, WebP, BMP, GIF` sang PDF ngay trên trình duyệt.
6. **PDF sang JPG** (`pdf-to-jpg.html`) — Xuất từng trang PDF thành ảnh JPG tùy chọn chất lượng.
7. **Nén dung lượng PDF** (`compress-pdf.html`) — Giảm dung lượng PDF qua `hyper-compress-wasm` cục bộ.
8. **Đánh số trang** (`page-numbers.html`) — Chèn số trang theo vị trí, định dạng, cỡ chữ và màu.
9. **In nhiều trang/tờ (N-Up PDF)** (`n-up-pdf.html`) — Ghép 2, 4, 9 hoặc 16 trang lên 1 tờ (mặc định A4).
10. **Chèn chữ chìm (Watermark)** (`add-watermark.html`) — Chèn chữ/ảnh chìm (đơn hoặc lặp kín trang), hỗ trợ khóa thành ảnh.

## 2. Các thay đổi chính so với `alam00000/bentopdf@v2.8.12`

### 2.1. Cô lập mạng (Air-gapped), Bảo mật & Tuân thủ AGPL-3.0
- **Build tinh gọn & cổng bảo vệ fail-closed (`scripts/build-thayquansi.mjs`, `vite.config.ts`, `src/data/teacher-tool-guides.vi.json`):** Chỉ biên dịch 10 công cụ + `index.html` (`simple-index.html`) + `404.html`; loại bỏ tài nguyên nặng không dùng (`libreoffice-wasm`, `pdfjs-annotation-viewer`, ảnh OG/đối tác BentoPDF, font chữ ký/editor không dùng & font Phosphor cũ `.svg`/`.woff`/`.ttf`); giữ lại `dist/pdfjs-viewer/wasm/` (`openjpeg.wasm`, `qcms_bg.wasm`) cho PDF ảnh JPEG2000/ICC; tự động xuất `dist/LICENSE.txt`, `dist/site.webmanifest` tiếng Việt, `dist/_headers` và `dist/robots.txt` (+ `dist/sitemap.xml` `11` URL sạch khi bật `ALLOW_INDEXING=true`, mặc định `false` khóa 3 lớp cho thí điểm Gate 3).
- **Kiểm định fail-closed lúc build:** Chặn phát hành (`exit 1`) nếu có tệp `> 25 MiB`, phát hiện chuỗi CDN ngoài (`cdn.jsdelivr.net`, `unpkg.com`, `cdnjs.cloudflare.com`, `fonts.googleapis.com`, `fonts.gstatic.com`, `rawcdn.githack.com`, `bentopdf-cors-proxy`, `api.github.com/repos/alam00000`), liên kết nội bộ chết hoặc còn đuôi `.html`, trùng `<title>` hoặc `<meta name="description">`, sót `<meta name="keywords">` / JSON-LD `HowTo` / `og:image:width` mồ côi, thiếu `canonical` hoặc `<link rel="manifest">`, lệch trạng thái cổng `ALLOW_INDEXING`, thiếu WASM bắt buộc, hoặc bật `STRICT_DEPLOY=true` mà thiếu `VITE_SOURCE_REPO_URL` hợp lệ (`https://...`).
- **HTTP Headers (`public/_headers`) & Service Worker (`public/sw.js`, `src/js/sw-register.ts`):** Áp dụng CSP chặt chỉ cho phép `'self'`, `'wasm-unsafe-eval'`, `blob:`, `data:`; đặt `Referrer-Policy: strict-origin-when-cross-origin`; bổ sung `Cache-Control` cho `/assets/*` (`immutable`) và tệp WASM; đồng bộ trạng thái `X-Robots-Tag` theo `ALLOW_INDEXING` (mặc định khóa `noindex, nofollow` ở `/*`; khi `ALLOW_INDEXING=true` chỉ giữ `noindex, nofollow` cho `/404*` và `/LICENSE.txt`); hỗ trợ điều hướng clean URL ngoại tuyến trong Service Worker (`thayquansi-pdf-v3`), gỡ `SET_TRUSTED_CDN_HOSTS` và dọn sạch cache cũ.
- **Tối giản kho nguồn cho bản dựng 10 công cụ:** Loại bỏ 4 gói nhị phân dựng sẵn không được bản dựng 10 công cụ sử dụng (`bentopdf-airgap-bundle/`, `public/libreoffice-wasm/`, `public/pdfjs-annotation-viewer/`, và các tệp ngoài `wasm/` trong `public/pdfjs-viewer/`, tổng khoảng `155 MiB`). Toàn bộ mã nguồn, bộ kiểm thử, thư mục `vendor/` phục vụ `package.json`, `public/pdfjs-viewer/wasm/` (kèm 4 tệp giấy phép) và `LICENSE` được giữ nguyên để dựng lại `dist/` giống hệt từng byte; bản gốc đầy đủ `v2.8.12` lưu tại [alam00000/bentopdf (v2.8.12)](https://github.com/alam00000/bentopdf/tree/v2.8.12).
- **Nhà cung cấp WASM (`src/js/utils/wasm-provider.ts`):** Mặc định cục bộ cùng nguồn (`cpdf: '/'`), vô hiệu hóa tải ngoài, thoát HTML trước khi dựng thông báo lỗi.
- **Chân trang AGPL-3.0 & E-E-A-T (`src/partials/footer-simple.html`, `src/js/main.ts`):** Hiển thị rõ thông tin biên tập **Thầy Nguyễn Ngọc Quân — Giáo viên Vật lí** (`Trường THPT Phước Kiển, TP.HCM`), dải liên kết nhanh 10 công cụ, liên kết `/gioi-thieu/`, `/contact/`, **Dự án gốc BentoPDF** (`https://github.com/alam00000/bentopdf`), **Mã nguồn mở (AGPL-3.0)** trỏ tới `VITE_SOURCE_REPO_URL`, và **Giấy phép AGPL-3.0** (`/LICENSE.txt`).
- **Vá phụ thuộc (`package-lock.json`):** Chạy `npm audit fix` (không `--force`) vá các lỗ hổng critical/high (`cross-spawn`, `dompurify`, `node-forge`, `fast-xml-parser`, `terser`).

### 2.2. Sửa lỗi lõi xử lý PDF/WASM & Toàn vẹn dữ liệu
- **Ghép PDF (`render-utils.ts`, `merge-pdf-page.ts`, `merge.worker.js`):** Khắc phục mất trang thầm lặng ở Chế độ Trang (>20 trang) và xung đột phiên nhiều tệp bằng `LazySession` độc lập + gắn sẵn `dataset` trên placeholder; dùng `.slice(0)` khi truyền buffer sang worker; từ chối pagespec lỗi (`INVALID_PAGESPEC`) và chặn ghép `< 2` tệp; giải phóng `loadedPdfs`.
- **Tách PDF (`split-pdf-helpers.ts`, `split-pdf-page.ts`):** Sửa tách theo Bookmark bằng ranh giới `[0, ...uniqueSorted, totalPages]`; chặn số trang thập phân (`"1.5"`), `NaN`, trùng listener; bỏ `touchstart preventDefault` gây kẹt cuộn mobile; tách `UserValidationError` khỏi `console.error`.
- **Ảnh sang PDF (`image-compress.ts`, `image-input-utils.ts`, `image-to-pdf-page.ts`):** Tô nền trắng `#ffffff` trước khi nén JPEG cho PNG/WebP/GIF có kênh trong suốt; chuẩn hóa hướng EXIF ở cả mức chất lượng `high`; khóa chặt 6 định dạng (`JPG, PNG, WebP, BMP, GIF`) kèm kiểm magic bytes; giải phóng canvas sau khi xử lý.
- **N-Up, Đánh số trang, Chữ chìm & Xoay PDF (`n-up-pdf-page.ts`, `pdf-operations.ts`, `add-watermark-page.ts`):** Bảo toàn `/Rotate`, tôn trọng `CropBox`, tối ưu hướng `auto` (2-up A4 dọc -> A4 ngang), đặt mặc định khổ `A4`, chặn PDF 0 trang; chuẩn hóa tọa độ/góc vẽ trên trang `/Rotate 90/180/270` và `CropBox != MediaBox`; chuẩn hóa `/Rotate` modulo `360`; hỗ trợ chữ chìm tiếng Việt có dấu nhiều dòng.
- **Tài nguyên & độ ổn định (`organize-pdf-page.ts`, `rotate-pdf-page.ts`, `pdf-to-jpg-page.ts`, `page-numbers-page.ts`, `pdf-decrypt.ts`, `load-pdf-document.ts`, `helpers.ts`):** Bổ sung fallback `.endsWith('.pdf')`; sửa `applyCustomOrder()` trên `organize-pdf`; dọn `pdfJsDoc`, `cpdf`, `canvas`; tránh gọi `qpdf` dư thừa; gói tĩnh `vi/ui.json` trong `src/js/i18n/i18n.ts` để khởi chạy ngoại tuyến tức thì không treo 5 giây.

### 2.3. Việt hóa 100% cho Giáo viên, SEO Kỹ Thuật, Hiệu Năng & Truy Cập WCAG 2.2 AA
- Thay thế toàn bộ khối SEO/Related/FAQ của upstream bằng khối hướng dẫn tiếng Việt độc bản (`150–250` từ/trang công cụ, nạp từ `src/data/teacher-tool-guides.vi.json`) gồm 3 tình huống giáo viên, 3 bước thao tác đúng giao diện, lưu ý kỹ thuật cục bộ, 2 câu `<details>` và 3–4 thẻ công cụ liên quan; pre-render tĩnh 10 thẻ công cụ trên `/` (`H1 → H2 → H3`); chuyển `#back-to-tools` thành `<a href="/">` và chuẩn hóa toàn bộ liên kết nội bộ sang clean URLs (`/<slug>`, không `.html`).
- Làm sạch toàn bộ metadata tiếng Việt (`<title>`, `<meta name="description">`, `apple-mobile-web-app-title`, `canonical`, tích hợp ảnh OG `1200×630` Drafting Paper `public/images/og-pdf-tools.png`, loại bỏ `meta keywords` & `HowTo` cũ, bơm JSON-LD `WebApplication` + `Person` + `BreadcrumbList`, thêm `<link rel="manifest">` cho `/`, giữ nguyên `<title>` tĩnh trên `/`).
- Tối ưu tải trang & trải nghiệm: tách `src/js/home-dom.ts`, `src/js/utils/format-helpers.ts`, `src/js/utils/lucide-icons.ts` (48 biểu tượng dùng thực tế thay cho toàn bộ gói Lucide), tách `pdfjs-dist` khỏi trang chủ, bỏ script `language-redirect` chặn render, khởi tạo lười `mergeWorker` trên `/merge-pdf`, gỡ 6 họ font không dùng + `cropper.css` + font Phosphor cũ (giảm `dist/` từ `17,65 MiB` / `161` tệp xuống `15,44 MiB` / `87` tệp đã gồm ảnh OG `1,19 MiB`; tải đầu trang `/` từ `1.506,8 KB` xuống `625,6 KB`), chỉnh lưới trang chủ `2×5` trên desktop (`>= 1200 px`) và chống cắt tên thương hiệu trên mobile (`375 px`).
- Gỡ bỏ nút chuyển đổi ngôn ngữ (`#language-switcher`) và gói ngôn ngữ thừa (`dist/locales/en`), cố định trải nghiệm thuần tiếng Việt (`lang="vi"`).
- **Nâng cấp giao diện Drafting Paper & Blueprint Ink (`DESIGN.md`, `src/css/tokens.css`, `src/css/styles.css`, `src/css/landing.css`, `simple-index.html`, `404.html`, 10 trang `src/pages/*.html`, partials & các mô-đun JS động):** Đồng bộ 100% hệ thiết kế sáng WCAG 2.2 AA (`#FAF8F4`, `#FFFFFF`, `#EDF3FA`, `#F3EFE7`, `#124E96`, `#0B3970`, `#9E4726`, `#162238`) từ `thayquansi.id.vn`; tự lưu trữ phông `@fontsource/lora` và `@fontsource/be-vietnam-pro` (chỉ nạp subset `vietnamese` + `latin`, `0` CDN ngoài); làm mới bộ Favicon/Manifest sang tông Blueprint Ink (`theme_color: #124E96`); điểm xuyết lưới giấy bản vẽ mảnh riêng ở vùng Hero trang chủ và giữ nền giấy sạch ở vùng làm việc 10 công cụ PDF; nâng `CACHE_VERSION` Service Worker lên `thayquansi-pdf-v4` để dọn sạch cache tài sản giao diện tối cũ.
- Nâng độ tương phản WCAG 2.2 AA (`>= 4.5:1` cho văn bản thường và `>= 3:1` cho viền tương tác/vòng focus `#1B66C9`), nâng vùng chạm `>= 44×44 px`, loại bỏ cỡ chữ dưới `11px` (tối thiểu `12px`), bổ sung landmark `<main>`, `aria-label`, tiêu đề duy nhất 12/12 trang (WCAG 2.4.2), hộp thoại `role="dialog" aria-modal="true"` đóng bằng phím `Esc` + quản lý focus + nhãn trạng thái lỗi/thành công không chỉ dựa vào màu sắc, sửa bố cục mobile `organize-pdf`, hiện nút ngôi sao ghim trên màn hình cảm ứng và thu gọn thanh tiêu đề cố định trên di động.

## 3. Lệnh dựng bản phát hành sản xuất (Cloudflare Pages)

- **Biến môi trường bắt buộc khi triển khai công khai:**
  - `STRICT_DEPLOY=true`
  - `VITE_SOURCE_REPO_URL=https://github.com/ngocquan80/thayquansi-pdf-tools`
  - `ALLOW_INDEXING=false` *(mặc định trong giai đoạn thí điểm Gate 3 — khóa 3 lớp `noindex`)*; đổi thành `ALLOW_INDEXING=true` khi mở lập chỉ mục công khai (`11` URL sạch + `sitemap.xml`).
- **Build command trên Cloudflare Pages (Linux/CI — chế độ thí điểm Gate 3):**
  ```bash
  STRICT_DEPLOY=true VITE_SOURCE_REPO_URL=https://github.com/ngocquan80/thayquansi-pdf-tools npm run build:thayquansi
  ```
- **Build command khi mở lập chỉ mục công khai (sau Gate 3):**
  ```bash
  STRICT_DEPLOY=true VITE_SOURCE_REPO_URL=https://github.com/ngocquan80/thayquansi-pdf-tools ALLOW_INDEXING=true npm run build:thayquansi
  ```
- **Build command cục bộ trên Windows PowerShell 5.1:**
  ```powershell
  $env:STRICT_DEPLOY='true'; $env:VITE_SOURCE_REPO_URL='https://github.com/ngocquan80/thayquansi-pdf-tools'; $env:ALLOW_INDEXING='false'; npm run build:thayquansi
  ```
- **Thư mục đầu ra (Build output directory):** `dist`
