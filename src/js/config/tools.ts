// Curated 10 essential client-side PDF tools for Vietnamese teachers (thayquansi.id.vn)
const baseCategories = [
  {
    name: 'Popular Tools',
    tools: [
      {
        href: import.meta.env.BASE_URL + 'merge-pdf.html',
        name: 'Merge PDF',
        icon: 'ph-browsers',
        subtitle: 'Combine multiple PDFs into one file. Preserves Bookmarks.',
      },
      {
        href: import.meta.env.BASE_URL + 'split-pdf.html',
        name: 'Split PDF',
        icon: 'ph-scissors',
        subtitle: 'Extract a range of pages into a new PDF.',
      },
      {
        href: import.meta.env.BASE_URL + 'organize-pdf.html',
        name: 'Organize & Duplicate',
        icon: 'ph-files',
        subtitle: 'Duplicate, reorder, and delete pages.',
      },
      {
        href: import.meta.env.BASE_URL + 'rotate-pdf.html',
        name: 'Rotate PDF',
        icon: 'ph-arrow-clockwise',
        subtitle: 'Turn pages in 90-degree increments.',
      },
      {
        href: import.meta.env.BASE_URL + 'image-to-pdf.html',
        name: 'Images to PDF',
        icon: 'ph-images',
        subtitle: 'Convert JPG, PNG, WebP, BMP, GIF images to PDF.',
      },
      {
        href: import.meta.env.BASE_URL + 'pdf-to-jpg.html',
        name: 'PDF to JPG',
        icon: 'ph-file-image',
        subtitle: 'Convert each PDF page into a JPG image.',
      },
      {
        href: import.meta.env.BASE_URL + 'compress-pdf.html',
        name: 'Compress PDF',
        icon: 'ph-lightning',
        subtitle: 'Reduce the file size of your PDF.',
      },
      {
        href: import.meta.env.BASE_URL + 'page-numbers.html',
        name: 'Page Numbers',
        icon: 'ph-list-numbers',
        subtitle: 'Insert page numbers into your document.',
      },
      {
        href: import.meta.env.BASE_URL + 'n-up-pdf.html',
        name: 'N-Up PDF',
        icon: 'ph-squares-four',
        subtitle: 'Arrange multiple pages onto a single sheet.',
      },
      {
        href: import.meta.env.BASE_URL + 'add-watermark.html',
        name: 'Add Watermark',
        icon: 'ph-drop',
        subtitle: 'Stamp text or an image over your PDF pages.',
      },
    ],
  },
];

const getToolIdFromHref = (href: string): string => {
  const match = href.match(/\/([^/]+)\.html$/);
  return match?.[1] ?? href;
};

export const categories = baseCategories.map((category) => ({
  ...category,
  tools: category.tools.map((tool) => ({
    ...tool,
    id: getToolIdFromHref(tool.href),
  })),
}));
