/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: { typedRoutes: false, cpus: 2 },
  async headers() {
    const developmentScriptPolicy = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' 'unsafe-inline'${developmentScriptPolicy} https://maps.googleapis.com https://maps.gstatic.com https://platform.twitter.com https://syndication.twitter.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https://*.supabase.co https://res.cloudinary.com https://images.unsplash.com https://platform-lookaside.fbsbx.com https://tiles.openfreemap.org; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.open-meteo.com https://marine-api.open-meteo.com https://air-quality-api.open-meteo.com https://maps.googleapis.com https://places.googleapis.com https://api.spotify.com https://accounts.spotify.com https://api.openai.com https://tiles.openfreemap.org; frame-src https://open.spotify.com https://platform.twitter.com https://syndication.twitter.com; media-src 'self' blob: https://*.spotifycdn.com; worker-src 'self' blob:; upgrade-insecure-requests` },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    ] }];
  },
  async redirects() {
    return [
      { source: '/contenu/:id', destination: '/content/:id', permanent: true },
      { source: '/contenu', destination: '/content', permanent: true },
      { source: '/idees/:id', destination: '/pillars/:id', permanent: true },
      { source: '/idees', destination: '/ideas', permanent: true },
      { source: '/piliers/:id/tree', destination: '/pillars/:id/tree', permanent: true },
      { source: '/piliers/:id', destination: '/pillars/:id', permanent: true },
      { source: '/piliers', destination: '/pillars', permanent: true },
      { source: '/veille/competitors/:id', destination: '/research/competitors/:id', permanent: true },
      { source: '/veille/competitors', destination: '/research/competitors', permanent: true },
      { source: '/veille/posts/:id', destination: '/research/posts/:id', permanent: true },
      { source: '/veille', destination: '/research', permanent: true },
      { source: '/scraped/:id', destination: '/research/posts/:id', permanent: true },
      { source: '/scraped', destination: '/research', permanent: true },
      { source: '/galerie', destination: '/gallery', permanent: true },
      { source: '/objectifs', destination: '/goals', permanent: true },
      { source: '/calendrier', destination: '/calendar', permanent: true },
      { source: '/scripts', destination: '/content', permanent: true },
    ];
  },
};
export default nextConfig;
