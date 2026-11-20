/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  // Lets a build run beside `next dev`: NEXT_DIST_DIR=.next-build npm run build
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  // Server actions default to a 1 MB body limit; image uploads are allowed up to 2 MB.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  partialPrefetching: true,
  images: {
    // next/image may load from the public R2 bucket (covers, profile photos) and, while old
    // links still exist, from the Supabase public bucket.
    remotePatterns: [
      ...(process.env.R2_PUBLIC_URL
        ? [{ protocol: "https", hostname: new URL(process.env.R2_PUBLIC_URL).hostname, pathname: "/**" }]
        : []),
      ...(process.env.NEXT_PUBLIC_SUPABASE_URL
        ? [{ protocol: "https", hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname, pathname: "/storage/v1/object/public/**" }]
        : []),
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
