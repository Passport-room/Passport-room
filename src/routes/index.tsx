import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  loader: () => {
    throw redirect({ href: "/index.html" });
  },
  head: () => ({
    meta: [
      { title: "Passport Room — Free Passport & Visa Photo Maker" },
      {
        name: "description",
        content:
          "Make passport and visa photos in your browser with Passport Room’s free, private photo studio.",
      },
      { property: "og:title", content: "Passport Room — Free Passport & Visa Photo Maker" },
      {
        property: "og:description",
        content: "Create passport and visa photos in your browser with Passport Room.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://passport-room.com/og-image.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://passport-room.com/og-image.jpg" },
    ],
  }),
  component: () => null,
});
