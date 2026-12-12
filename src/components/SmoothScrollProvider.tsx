"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

function hasScrollableAncestor(node: HTMLElement | null): boolean {
  let cur: HTMLElement | null = node;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    if (
      cur.hasAttribute("data-lenis-prevent") ||
      cur.classList.contains("ProseMirror") ||
      cur.tagName === "TEXTAREA" ||
      cur.getAttribute("role") === "dialog" ||
      cur.getAttribute("aria-modal") === "true"
    ) {
      return true;
    }
    const style = window.getComputedStyle(cur);
    const overflowY = style.overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      cur.scrollHeight > cur.clientHeight + 1
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

export function SmoothScrollProvider() {
  const pathname = usePathname();
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduced) return;

    const lenis = new Lenis({
      lerp: 0.11,
      smoothWheel: true,
      syncTouch: false,
      autoRaf: true,
      prevent: (node) => hasScrollableAncestor(node),
    });

    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [pathname]);

  return null;
}
