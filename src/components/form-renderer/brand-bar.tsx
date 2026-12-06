"use client";

import { useCallback, useState } from "react";
import { isDark, type Theme } from "@/lib/forms/design";
import { cn } from "@/lib/utils";

/**
 * The form owner's logo: same spot on every screen, lined up with the content
 * column and the theme's alignment. Logos get equal visual area instead of equal height, so a wide wordmark
 * and a square icon carry the same weight.
 */
export function BrandBar({ theme }: { theme: Theme }) {
  if (!theme.logoUrl) return null;
  return (
    <div className="mx-auto w-full max-w-[min(var(--f-width),100%)] shrink-0 [zoom:var(--f-zoom)] group-data-[container=card]/form:max-w-[min(var(--f-width),calc(100%-2rem))] px-5 pt-8 sm:px-8 sm:pt-10">
      <Logo key={theme.logoUrl} theme={theme} />
    </div>
  );
}

const AREA = 4800; // px², e.g. 120 × 40
const MAX_WIDTH = 180;

const SCALE = { sm: 0.75, md: 1, lg: 1.4 };

function logoHeight(ratio: number) {
  const byArea = Math.min(56, Math.max(24, Math.sqrt(AREA / ratio)));
  return Math.round(Math.min(byArea, MAX_WIDTH / ratio));
}

function Logo({ theme }: { theme: Theme }) {
  const [height, setHeight] = useState(40);
  const [broken, setBroken] = useState(false);

  const measure = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth && img.naturalHeight) setHeight(logoHeight(img.naturalWidth / img.naturalHeight));
  }, []);

  if (broken) return null;
  const card = theme.logoBackdrop === "card";
  return (
    <div className={cn("flex w-fit max-w-full group-data-[align=center]/form:mx-auto", card && "rounded-[min(var(--f-radius),12px)] bg-white px-3 py-2")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        // The image can finish loading before React attaches onLoad, so measure on mount too.
        ref={measure}
        src={theme.logoUrl}
        alt="Logo"
        onLoad={(e) => measure(e.currentTarget)}
        onError={() => setBroken(true)}
        style={{ height: height * SCALE[theme.logoSize], maxWidth: MAX_WIDTH * SCALE[theme.logoSize] }}
        className={cn(
          "block w-auto object-contain object-left",
          // Drops the white box of a non-transparent logo on light backgrounds.
          !card && !isDark(theme.background) && "mix-blend-multiply",
        )}
      />
    </div>
  );
}

/** Cover image as a full-width banner above everything. */
export function Cover({ theme }: { theme: Theme }) {
  if (!theme.coverUrl || theme.coverStyle !== "banner") return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={theme.coverUrl} alt="" className="h-40 w-full shrink-0 object-cover sm:h-56" />;
}

const FADE = { light: 0.5, medium: 0.7, strong: 0.88 };

/** Photo behind the form, tinted with the background color so text stays readable. Stays put while the form scrolls. */
export function BackgroundImage({ theme }: { theme: Theme }) {
  const [broken, setBroken] = useState(false);
  if (!theme.backgroundUrl || broken) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="sticky top-0 h-screen max-h-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={theme.backgroundUrl} alt="" onError={() => setBroken(true)} className="size-full object-cover" />
        <div className="absolute inset-0 bg-[var(--f-bg)]" style={{ opacity: FADE[theme.backgroundFade] }} />
      </div>
    </div>
  );
}
