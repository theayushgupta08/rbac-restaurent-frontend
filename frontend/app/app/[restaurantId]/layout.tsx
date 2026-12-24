import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace";

export const metadata: Metadata = { title: "Workspace", robots: { index: false } };

export default async function Layout({ children, params }: LayoutProps<"/app/[restaurantId]">) {
  const { restaurantId } = await params;
  // A new key resets page state when switching restaurants.
  return (
    <WorkspaceShell key={restaurantId} restaurantId={restaurantId}>
      {children}
    </WorkspaceShell>
  );
}
