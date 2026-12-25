const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  images: { domains: ['localhost'] },
  async rewrites() { return [{ source: '/api/:path*', destination: `${process.env.API_INTERNAL_URL ?? 'http://localhost:4000/api'}/:path*` }]; },
  async redirects() { return []; }
};
module.exports = nextConfig;
