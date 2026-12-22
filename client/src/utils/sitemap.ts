export interface SitemapEntry {
  path: string;
  lastModified?: string;
}

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export function buildSitemap(baseUrl: string, entries: SitemapEntry[]) {
  const base = baseUrl.replace(/\/+$/, "");
  const urls = entries
    .map(({ path, lastModified }) => {
      const lastmod = lastModified
        ? `<lastmod>${escapeXml(lastModified)}</lastmod>`
        : "";
      return `<url><loc>${escapeXml(base + path)}</loc>${lastmod}</url>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}
