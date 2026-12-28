export default {
  allowedDevOrigins: ["127.0.0.1"],
  devIndicators: false,
  async rewrites() {
    const port = Number(process.env.API_PORT || 4100);
    return [
      ...(process.env.NEXT_PUBLIC_DEMO === "yes"
        ? [
            {
              source: "/sandbox/v1/:path*",
              destination: `http://127.0.0.1:${port + 1}/api/v1/:path*`,
            },
          ]
        : []),
      {
        source: "/api/:path*",
        destination: `http://127.0.0.1:${port}/api/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
