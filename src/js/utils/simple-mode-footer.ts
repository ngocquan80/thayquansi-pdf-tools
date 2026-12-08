// Handle simple mode adjustments for tool pages (Vietnamese-only slim edition)
if (__SIMPLE_MODE__) {
  const sectionsToHide = [
    'How It Works',
    'Related PDF Tools',
    'Related Tools',
    'Frequently Asked Questions',
    'Compress to Specific Size',
    'Cách thức hoạt động',
    'Công cụ PDF liên quan',
    'Câu hỏi thường gặp',
    'Nén đến dung lượng cụ thể',
  ];

  const keysToHide = [
    'howItWorks.title',
    'relatedTools.title',
    'faq.sectionTitle',
  ];

  document.querySelectorAll('section').forEach((section) => {
    if (section.hasAttribute('data-teacher-guide')) {
      return;
    }
    const h2 = section.querySelector('h2');
    if (h2) {
      const heading = h2.textContent?.trim() || '';
      const key = h2.getAttribute('data-i18n') || '';
      if (
        keysToHide.includes(key) ||
        sectionsToHide.some((text) => heading.includes(text))
      ) {
        (section as HTMLElement).style.display = 'none';
      }
    }
  });
}
