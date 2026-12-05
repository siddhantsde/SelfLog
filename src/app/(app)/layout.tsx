import React from "react";
import { PersistentAppShell } from "@/components/shell/PersistentAppShell";

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PersistentAppShell>{children}</PersistentAppShell>;
}
