import { Injectable } from '@angular/core';

/** The copied code goes into a page as is, so its text must not be markup. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

@Injectable({
  providedIn: 'root',
})
export class SeoSimulator {
  getDomain(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return 'example.com';
    }
  }

  generateMetaTags(
    title: string,
    description: string,
    url: string,
    imageSrc: string | null,
  ): string {
    const image = imageSrc ? 'YOUR_IMAGE_URL' : '';
    title = escapeHtml(title);
    description = escapeHtml(description);
    url = escapeHtml(url);
    return `
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">

<!-- Open Graph / Facebook -->
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">

<!-- Twitter -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:url" content="${url}">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
    `.trim();
  }
}
