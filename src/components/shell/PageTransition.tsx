"use client";

import React from "react";

export const SILKY_EASE = [0.22, 1, 0.36, 1] as const;

export const staggerContainerVariants = {
  hidden: { opacity: 1 },
  visible: { opacity: 1 },
};

export const staggerItemVariants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0 },
};

export function PageTransition({ children }: { children: React.ReactNode }) {
  return <div className="page-fade">{children}</div>;
}
