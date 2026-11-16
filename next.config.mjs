/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  experimental: { typedRoutes: false, cpus: 2 },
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
