"use client";

import React from "react";
import { useAppContext } from "@/components/providers/AppProviders";
import {
  NoriCoffeeSticker,
  NoriHeadphonesSticker,
  NoriHeartSticker,
  NoriCoolSticker,
  PipWizardSticker,
  PipDetectiveSticker,
  PipThinkingSticker,
  PipRocketSticker,
  KuroCoffeeSticker,
  KuroLaptopSticker,
  KuroCoolSticker,
  KuroHeadphonesSticker,
  MochiHeartSticker,
  MochiCoffeeSticker,
  MochiRocketSticker,
  type StickerProps,
} from "stick-it-up";

export interface MascotOption {
  id: string;
  label: string;
  Component: React.FC<StickerProps>;
}

export const MASCOT_OPTIONS: MascotOption[] = [
  { id: "nori-coffee", label: "Nori Coffee", Component: NoriCoffeeSticker },
  {
    id: "nori-headphones",
    label: "Nori Music",
    Component: NoriHeadphonesSticker,
  },
  { id: "nori-heart", label: "Nori Heart", Component: NoriHeartSticker },
  { id: "nori-cool", label: "Nori Cool", Component: NoriCoolSticker },
  { id: "pip-wizard", label: "Pip Wizard", Component: PipWizardSticker },
  {
    id: "pip-detective",
    label: "Pip Detective",
    Component: PipDetectiveSticker,
  },
  { id: "pip-thinking", label: "Pip Thinking", Component: PipThinkingSticker },
  { id: "pip-rocket", label: "Pip Rocket", Component: PipRocketSticker },
  { id: "kuro-coffee", label: "Kuro Coffee", Component: KuroCoffeeSticker },
  { id: "kuro-laptop", label: "Kuro Laptop", Component: KuroLaptopSticker },
  { id: "kuro-cool", label: "Kuro Cool", Component: KuroCoolSticker },
  {
    id: "kuro-headphones",
    label: "Kuro Music",
    Component: KuroHeadphonesSticker,
  },
  { id: "mochi-heart", label: "Mochi Heart", Component: MochiHeartSticker },
  { id: "mochi-coffee", label: "Mochi Coffee", Component: MochiCoffeeSticker },
  { id: "mochi-rocket", label: "Mochi Rocket", Component: MochiRocketSticker },
];

export const MASCOT_MAP: Record<string, MascotOption> = Object.fromEntries(
  MASCOT_OPTIONS.map((m) => [m.id, m])
);

export function isValidMascotId(id: unknown): id is string {
  return typeof id === "string" && id in MASCOT_MAP;
}

export function MascotAvatar({
  mascotId,
  size = 32,
  peel = false,
  className = "",
}: {
  mascotId: string;
  size?: number;
  peel?: boolean;
  className?: string;
}) {
  const { resolvedTheme } = useAppContext();
  const entry = MASCOT_MAP[mascotId];
  if (!entry) return null;
  const Comp = entry.Component;
  return (
    <Comp
      key={`${mascotId}-${resolvedTheme}`}
      size={size}
      peel={peel}
      className={className}
    />
  );
}
