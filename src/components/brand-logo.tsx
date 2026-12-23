import Image from "next/image";
const widths = { header: 150, footer: 180, login: 220, sidebar: 160 } as const;
export function BrandLogo({
  variant = "header",
}: {
  variant?: keyof typeof widths;
}) {
  const width = widths[variant];
  return (
    <Image
      src="/brand/d4-logo.png"
      alt="D4 Chess Academy & Education Center"
      width={width}
      height={Math.round((width * 853) / 1280)}
      sizes={`${width}px`}
      className={`d4-logo d4-logo-${variant}`}
      style={{
        display: "block",
        background: "transparent",
        width: variant === "header" ? "clamp(120px, 12vw, 150px)" : width,
        maxWidth: "100%",
        height: "auto",
        objectFit: "contain",
        flexShrink: 0,
      }}
    />
  );
}
