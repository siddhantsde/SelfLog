"use client";

import React, { useEffect } from "react";
import { PageTransition } from "@/components/shell/PageTransition";
import {
  AppTabId,
  PersistentAppShell,
  useAppHeaderSlots,
} from "@/components/shell/PersistentAppShell";

export type { AppTabId };

interface AppShellProps {
  activeTab: AppTabId;
  title: string;
  bandVariant: AppTabId;
  headerLeftExtra?: React.ReactNode;
  headerCenter?: React.ReactNode;
  headerRight?: React.ReactNode;
  mobileHeaderExtra?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  title,
  bandVariant,
  headerLeftExtra,
  headerCenter,
  headerRight,
  mobileHeaderExtra,
  children,
}: AppShellProps) {
  const ctx = useAppHeaderSlots();

  useEffect(() => {
    if (!ctx) return;
    ctx.setSlots({
      title,
      bandVariant,
      headerLeftExtra,
      headerCenter,
      headerRight,
      mobileHeaderExtra,
    });
  }, [
    ctx,
    title,
    bandVariant,
    headerLeftExtra,
    headerCenter,
    headerRight,
    mobileHeaderExtra,
  ]);

  if (!ctx) {
    // Fallback if rendered outside (app)/layout.tsx
    return (
      <PersistentAppShell>
        <PageTransition>{children}</PageTransition>
      </PersistentAppShell>
    );
  }

  return <PageTransition>{children}</PageTransition>;
}
