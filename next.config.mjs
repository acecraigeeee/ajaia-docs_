/** @type {import('next').NextConfig} */
const nextConfig = {
  // Native / Node-only modules must not be bundled into the server chunks.
  serverExternalPackages: ["better-sqlite3", "pg", "mammoth"],
};

export default nextConfig;
