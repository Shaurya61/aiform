import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const runtime = "edge";
export const alt = `${site.name}: ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FAFAFB", padding: 80, color: "#1A1D24" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="72" height="72" viewBox="0 0 32 32">
            <path d="M7 3h18a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H15l-6.5 5v-5H7a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z" fill="#1A1D24" />
            <rect x="8" y="9.5" width="11" height="3" rx="1.5" fill="#FAFAFB" opacity=".55" />
            <rect x="7" y="15.5" width="18" height="4.5" rx="1" fill="#FBE77A" />
          </svg>
          <span style={{ fontSize: 56, fontWeight: 700, letterSpacing: -2 }}>{site.name}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <span style={{ fontSize: 76, fontWeight: 700, letterSpacing: -3, lineHeight: 1.05, maxWidth: 950 }}>{site.tagline}</span>
          <span style={{ display: "flex", fontSize: 32, color: "#5B6170" }}>
            “Loved it, but&nbsp;
            <span style={{ background: "#FBE77A", color: "#1A1D24", padding: "0 6px" }}>my calendar never synced</span>
            ”
          </span>
        </div>
      </div>
    ),
    size,
  );
}
