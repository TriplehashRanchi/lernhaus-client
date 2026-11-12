/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  // Lets a build run beside `next dev`: NEXT_DIST_DIR=.next-build npm run build
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  // Server actions default to a 1 MB body limit; image uploads are allowed up to 2 MB.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  partialPrefetching: true,
  // Allow next/image for files in the Supabase Storage public bucket.
  images: {
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [
          {
            protocol: "https",
            hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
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
