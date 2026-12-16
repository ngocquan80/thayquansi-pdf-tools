import DOMPurify from 'dompurify';
import type { A4PurifierLike, A4RenderOptions, A4RenderResult } from '@/types';
import {
  buildA4PrintCss,
  renderA4DocumentWithPurifier,
  resolvePaperMetrics,
  sanitizeDocumentTitle,
} from './a4-print-template.mjs';

export { buildA4PrintCss, resolvePaperMetrics, sanitizeDocumentTitle };

export const SAMPLE_PHYSICS_MARKDOWN = `# PHIẾU HỌC TẬP VẬT LÍ 10 — ĐỘNG NĂNG & THẾ NĂNG

**Trường:** THPT Phước Kiển · **Thời gian:** 15 phút · **Họ và tên HS:** ........................................

> **Mục tiêu:** Vận dụng công thức tính động năng, thế năng trọng trường và định luật bảo toàn cơ năng trong bài toán thả rơi tự do.

## I. Tóm tắt kiến thức trọng tâm

1. **Động năng** của vật khối lượng $m$ chuyển động với tốc độ $v$:

$$W_{\\text{đ}} = \\frac{1}{2} m v^2$$

2. **Thế năng trọng trường** của vật ở độ cao $h$ so với mốc thế năng ($g = 9,8\\text{ m/s}^2$):

$$W_t = m g h$$

3. **Cơ năng** được bảo toàn khi vật chỉ chịu tác dụng của trọng lực: $W = W_{\\text{đ}} + W_t = \\text{hằng số}$.

## II. Bảng số liệu thí nghiệm mẫu

| Lần đo | Khối lượng $m$ (kg) | Độ cao $h$ (m) | Tốc độ $v$ (m/s) | Cơ năng $W$ (J) |
| :---: | :---: | :---: | :---: | :---: |
| 1 | 0,50 | 2,00 | 0,00 | 9,80 |
| 2 | 0,50 | 1,00 | 4,43 | 9,80 |
| 3 | 0,50 | 0,00 | 6,26 | 9,80 |

## III. Bài tập tự luyện

- [ ] **Câu 1:** Một viên bi khối lượng $m = 200\\text{ g}$ được thả rơi không vận tốc đầu từ độ cao $h = 5\\text{ m}$. Bỏ qua sức cản không khí, lấy $g = 10\\text{ m/s}^2$. Tính tốc độ của viên bi ngay trước khi chạm đất.
- [ ] **Câu 2:** Ở độ cao nào thì thế năng bằng một nửa động năng của viên bi?

<!-- pagebreak -->

## IV. Hướng dẫn chấm (Dành cho giáo viên)

- **Câu 1:** Áp dụng bảo toàn cơ năng $mgh = \\frac{1}{2}mv^2 \\Rightarrow v = \\sqrt{2gh} = \\sqrt{2 \\cdot 10 \\cdot 5} = 10\\text{ m/s}$.
- **Câu 2:** $W_t = \\frac{1}{2}W_{\\text{đ}} \\Rightarrow W = 3W_t \\Rightarrow h' = \\frac{h}{3} \\approx 1,67\\text{ m}$.
`;

export const SAMPLE_TEACHER_HTML = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <title>Thông báo họp tổ chuyên môn</title>
  </head>
  <body>
    <h1>BIÊN BẢN SINH HOẠT TỔ VẬT LÍ — HỌC KÌ I</h1>
    <p><strong>Thời gian:</strong> 14h00 ngày 16/12/2026 &middot; <strong>Địa điểm:</strong> Phòng thí nghiệm Vật lí.</p>
    <h2>1. Nội dung thống nhất</h2>
    <ul>
      <li>Hoàn thiện ma trận đề kiểm tra cuối kì theo cấu trúc mới (trắc nghiệm nhiều lựa chọn, đúng/sai, trả lời ngắn).</li>
      <li>Chuẩn hóa ngân hàng phiếu học tập định dạng A4 để in 2 trang/tờ tiết kiệm giấy.</li>
    </ul>
    <h2>2. Phân công nhiệm vụ</h2>
    <table>
      <thead>
        <tr>
          <th>STT</th>
          <th>Hạng mục</th>
          <th>Phụ trách</th>
          <th>Hạn hoàn thành</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1</td>
          <td>Rà soát câu hỏi chương Động lực học</td>
          <td>Nhóm Vật lí 10</td>
          <td>20/12/2026</td>
        </tr>
        <tr>
          <td>2</td>
          <td>Tổng hợp phiếu ôn tập PDF chuẩn A4</td>
          <td>Thầy Nguyễn Ngọc Quân</td>
          <td>22/12/2026</td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
`;

/**
 * Collects same-origin stylesheet URLs currently loaded on the page
 * (e.g., self-hosted Be Vietnam Pro, Lora, and KaTeX CSS bundled by Vite)
 * so the isolated blob preview/print iframe renders identically offline.
 */
export function collectSameOriginStylesheetHrefs(): string[] {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return [];
  }
  const origin = window.location.origin;
  const hrefs: string[] = [];
  const seen = new Set<string>();

  document
    .querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]')
    .forEach((link) => {
      try {
        const resolved = new URL(link.href, origin);
        if (resolved.origin === origin && !seen.has(resolved.href)) {
          seen.add(resolved.href);
          hrefs.push(resolved.href);
        }
      } catch {
        // Ignore malformed hrefs
      }
    });

  return hrefs;
}

/**
 * Collects inline Vite dev stylesheets (<style data-vite-dev-id="...">)
 * when running `npm run dev` so KaTeX and @fontsource styles also load in preview.
 */
export function collectViteDevInlineStyles(): string[] {
  if (typeof document === 'undefined') return [];
  const styles: string[] = [];
  document
    .querySelectorAll<HTMLStyleElement>('style[data-vite-dev-id]')
    .forEach((el) => {
      const id = el.getAttribute('data-vite-dev-id') || '';
      if (/katex|fontsource|tokens\.css/i.test(id) && el.textContent) {
        styles.push(el.textContent);
      }
    });
  return styles;
}

export function renderA4Document(
  rawSource: string,
  options: A4RenderOptions
): A4RenderResult {
  const purifier = DOMPurify as unknown as A4PurifierLike;
  return renderA4DocumentWithPurifier(rawSource, options, purifier);
}
