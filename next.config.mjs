/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      // Dev only: VS Code / Microsoft dev tunnels forward requests with a
      // localhost Origin, which Next's server-action CSRF check would reject.
      allowedOrigins: process.env.NODE_ENV === "development" ? ["localhost:3000", "*.devtunnels.ms", "**.devtunnels.ms"] : [],
    },
  },
};

export default nextConfig;
