import type { MetadataRoute } from "next";

// Web app manifest: lets phones "Add to Home Screen" and open Buddy like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Buddy",
    short_name: "Buddy",
    description:
      "A scheduling app with an AI planning assistant and accountability partners.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#FFFFFF",
    icons: [
      // Placeholder icons. Replace the files in public/ when there is a real logo.
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
