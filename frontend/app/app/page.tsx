"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth";
import { Button, Empty, LoadError, Loading } from "@/components/ui";
import { homePath } from "@/components/workspace";

/** Sends people to the first screen of their first restaurant. */
export default function AppEntry() {
  const { user, error, reload, signOut } = useAuth();
  const router = useRouter();
  const first = user?.memberships[0];
  useEffect(() => {
    if (user === null) router.replace("/login");
    if (first) router.replace(homePath(first.restaurantId, first.role));
  }, [user, first, router]);

  if (error && !user) {
    return (
      <main className="mx-auto max-w-lg p-6 pt-24">
        <LoadError error={error} retry={() => void reload()} />
      </main>
    );
  }
  if (user && !first) {
    return (
      <main className="mx-auto max-w-lg p-6 pt-24">
        <Empty title="You are not on a team right now" action={<Button onClick={signOut}>Sign out</Button>}>
          Ask the restaurant&apos;s owner for a new invite link.
        </Empty>
      </main>
    );
  }
  return <Loading label="Opening your restaurant" />;
}
