export function optimizedAssetUrl(url?: string | null) {
  if (!url) return "";
  if (url.startsWith("/lifesium/") && /\.jpe?g$/i.test(url)) return url.replace(/\.jpe?g$/i, "-960.webp");
  return url;
}
