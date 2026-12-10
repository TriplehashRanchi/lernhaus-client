import path from "node:path";
import { customerBrandPath } from "./customers/resolve.mjs";

// Which customer this deployment is (customers/<id>/). Fails the build for an unknown one.
const brandFile = customerBrandPath(process.env.NEXT_PUBLIC_CUSTOMER);

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  // Lets a build run beside `next dev`: NEXT_DIST_DIR=.next-build npm run build
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  // Server actions default to a 1 MB body limit. A single image is up to 2 MB, and a community post can carry
  // four in one request, made smaller in the browser first (src/lib/shrink-image.js). The limit matches what
  // the host (Vercel) accepts, so a request that is too large fails here too.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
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
  webpack: (config) => {
    config.resolve.alias["@customer-brand"] = path.resolve(brandFile);
    return config;
  },
  turbopack: {
    resolveAlias: { "@customer-brand": brandFile },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
