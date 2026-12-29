import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Girls Leading Tech",
    short_name: "GLT",
    start_url: "/",
    display: "standalone",
    theme_color: "#7136d5",
    background_color: "#f8f6ff",
    icons: [192, 512].map((n) => ({
      src: "/glt-" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
    })),
  };
}
