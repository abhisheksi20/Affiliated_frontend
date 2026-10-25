"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CampaignForm } from "@/components/dashboard/campaign-form";
import { ShellSkeleton } from "@/components/dashboard/state-panel";
import { canManageUsers, getSession } from "@/lib/auth/session";

export default function EditCampaignPage() {
  const params = useParams<{ id: string }>();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    setAllowed(canManageUsers(getSession()?.user.role || "AFFILIATE"));
  }, []);

  if (allowed === null) return <ShellSkeleton />;
  if (!allowed) {
    return (
      <section>
        <h1 className="text-2xl font-semibold">Edit campaign</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Only an admin can manage campaigns.
        </p>
      </section>
    );
  }

  return <CampaignForm campaignId={params.id} />;
}
