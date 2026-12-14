import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The admin product editor lists the image library at request time.
  outputFileTracingIncludes: { "/admin/products/**": ["./public/products/*"] },
  async headers() {
    // Prototype deployment must not be indexed (PLAN P9 / SPEC NFR-02).
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
