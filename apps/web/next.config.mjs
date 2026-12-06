/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const api = process.env.API_INTERNAL_URL || 'http://localhost:3001';
    const reco = process.env.RECO_INTERNAL_URL || 'http://localhost:8000';
    return [
      { source: '/api/reco/:path*', destination: `${reco}/recommend/:path*` },
      { source: '/api/:path*', destination: `${api}/:path*` },
    ];
  },
};

export default nextConfig;
