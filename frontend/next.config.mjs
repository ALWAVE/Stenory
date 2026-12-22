export default {
  ...(process.env.API_ORIGIN && { output: "standalone" }),
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_ORIGIN || "http://127.0.0.1:5187"}/api/:path*`,
      },
    ];
  },
  experimental: {
    proxyTimeout: 155000,
    optimizePackageImports: ["@hugeicons/core-free-icons"],
  },
};
