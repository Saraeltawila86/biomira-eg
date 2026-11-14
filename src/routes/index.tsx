import { createFileRoute } from "@tanstack/react-router";
import Dashboard from "@/views/Dashboard";

const TITLE = "BioMira | Patient Health Management Platform";
const DESCRIPTION = "BioMira is a comprehensive patient health management platform designed to simplify medical tracking, health data organization, and clinical information management.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "keywords", content: "BioMira, Patient Health Management, Medical Tracking, Health Data Management" },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:site_name", content: "BioMira" },
      { property: "og:url", content: "https://biomira-eg.com/" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://biomira-eg.com/__l5e/assets-v1/9f6057cf-a5cb-4a94-9720-6e4fa847cf3d/biomira-og-share.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
      { name: "twitter:image", content: "https://biomira-eg.com/__l5e/assets-v1/9f6057cf-a5cb-4a94-9720-6e4fa847cf3d/biomira-og-share.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://biomira-eg.com/" }],
  }),
  component: Dashboard,
});
