/**
 * Free stock photo hosts. Markdown images in slides already load from any
 * https URL; this list lets next/image optimise photos from these sources.
 */
const FREE_IMAGE_HOSTS = [
  "images.unsplash.com", // Unsplash
  "images.pexels.com", // Pexels
  "cdn.pixabay.com", // Pixabay
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    agentUpgrade: "latest",
    requestInsights: true,
  },
  images: {
    remotePatterns: FREE_IMAGE_HOSTS.map((hostname) => ({
      protocol: "https",
      hostname,
    })),
  },
};

export default nextConfig;
