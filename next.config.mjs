/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ["pdf-parse", "@libsql/client", "@prisma/adapter-libsql", "bcryptjs"],
  },
};
export default nextConfig;
