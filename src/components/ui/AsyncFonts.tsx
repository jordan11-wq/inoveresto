"use client";

import { useEffect } from "react";

const FONT_HREF =
  "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";

/** Charge Google Fonts de façon 100 % non-bloquante pour un affichage instantané sur 3G / mobile */
export function AsyncFonts() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_HREF;
    document.head.appendChild(link);
  }, []);

  return null;
}
