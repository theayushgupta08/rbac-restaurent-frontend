import type { Metadata } from "next";
import { GuestTable } from "@/components/guest-table";

export const metadata: Metadata = { title: "Menu", robots: { index: false } };

export default async function QrPage({ params }: PageProps<"/qr/[token]">) {
  return <GuestTable token={(await params).token} />;
}
