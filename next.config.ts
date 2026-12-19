import type { NextConfig } from "next";

const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {},
  serverExternalPackages: ['yt-search', 'ytpl', 'cheerio'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  images: {
    unoptimized: true,
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      { protocol: 'https', hostname: 'image.tmdb.org', port: '', pathname: '/**' },
      { protocol: 'https', hostname: '*.tmdb.org', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'api.dicebear.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'img.youtube.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'i.ytimg.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'www.redditstatic.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'styles.redditmedia.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'preview.redd.it', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'cdn.myanimelist.net', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'media.giphy.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'media0.giphy.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'media1.giphy.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'media2.giphy.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'media3.giphy.com', port: '', pathname: '/**' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com', port: '', pathname: '/**' },
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: storageBucket ? `/v0/b/${storageBucket}/**` : '/**',
      },
    ],
  },
};

export default nextConfig;
