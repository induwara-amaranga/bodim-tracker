import { ImageResponse } from "next/og";
import { SITE_NAME, UNIVERSITY } from "@/lib/constants";

export const alt = `${SITE_NAME}: boarding places near the ${UNIVERSITY.name}, Kandy`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#4f46e5", color: "white" }}>
        <div style={{ fontSize: 40, opacity: 0.85 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 76, lineHeight: 1.15, marginTop: 24 }}>Boarding places near Peradeniya University with free beds</div>
        <div style={{ fontSize: 34, opacity: 0.85, marginTop: 36 }}>Prices, room sizes, photos and student reviews</div>
      </div>
    ),
    size,
  );
}
