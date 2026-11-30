import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
  serverExternalPackages: ['yt-search', 'ytpl', 'cheerio'],
  images: {
    unoptimized: true,
    dangerouslyAllowSVG: true,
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
      { protocol: 'https', hostname: 'firebasestorage.googleapis.com', port: '', pathname: '/**' },
    ],
  },
};

export default nextConfig;
