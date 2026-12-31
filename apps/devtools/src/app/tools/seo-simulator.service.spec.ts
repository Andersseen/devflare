import { SeoSimulator } from './seo-simulator.service';

describe('SeoSimulator', () => {
  const seo = new SeoSimulator();

  it('extracts the hostname, with a placeholder for invalid URLs', () => {
    expect(seo.getDomain('https://docs.example.org/a/b?c=1')).toBe(
      'docs.example.org',
    );
    expect(seo.getDomain('not a url')).toBe('example.com');
  });

  it('emits title, description, canonical, Open Graph and Twitter tags', () => {
    const tags = seo.generateMetaTags(
      'Title',
      'Description',
      'https://example.com/post',
      null,
    );

    expect(tags).toContain('<title>Title</title>');
    expect(tags).toContain('<meta name="description" content="Description">');
    expect(tags).toContain(
      '<link rel="canonical" href="https://example.com/post">',
    );
    expect(tags).toContain('<meta property="og:title" content="Title">');
    expect(tags).toContain(
      '<meta name="twitter:card" content="summary_large_image">',
    );
    expect(tags).toContain('<meta property="og:image" content="">');
  });

  it('escapes what would break the copied HTML', () => {
    const tags = seo.generateMetaTags(
      'Q&A: "<b>"',
      'Tom & "Jerry" </script>',
      'https://x.dev/?a=1&b="2"',
      null,
    );
    const page = new DOMParser().parseFromString(tags, 'text/html');

    expect(page.title).toBe('Q&A: "<b>"');
    expect(
      page.querySelector('meta[name="twitter:description"]'),
    ).toHaveProperty('content', 'Tom & "Jerry" </script>');
    expect(page.querySelector('link')?.getAttribute('href')).toBe(
      'https://x.dev/?a=1&b="2"',
    );
    expect(page.querySelector('b')).toBeNull();
    expect(tags).toContain('<title>Q&amp;A: &quot;&lt;b&gt;&quot;</title>');
  });

  it('uses a placeholder rather than inlining an uploaded image', () => {
    const tags = seo.generateMetaTags('T', 'D', 'https://x.dev', 'data:...');
    expect(tags).toContain('content="YOUR_IMAGE_URL"');
    expect(tags).not.toContain('data:...');
  });
});
