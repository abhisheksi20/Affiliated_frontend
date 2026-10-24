"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { MenuIcon } from "lucide-react";
import { ShellSkeleton } from "@/components/dashboard/state-panel";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { api } from "@/lib/api/client";
import type { PublicConfig, SessionUser } from "@/lib/api/types";
import {
  canManageUsers,
  canProcessPayouts,
  clearSession,
  getSession,
} from "@/lib/auth/session";

const links: Array<{
  href: string;
  label: string;
  financeOnly?: boolean;
  adminOnly?: boolean;
}> = [
  { href: "/overview", label: "Overview" },
  { href: "/affiliates", label: "Affiliates" },
  { href: "/referrals", label: "Referrals" },
  { href: "/commissions", label: "Commissions" },
  { href: "/payouts", label: "Payouts", financeOnly: true },
  { href: "/campaigns", label: "Campaigns", adminOnly: true },
  { href: "/campaign-applications", label: "Applications", adminOnly: true },
  { href: "/users", label: "Users", adminOnly: true },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    setUser(session.user);
    api<PublicConfig>("/api/v1/config", { auth: false })
      .then((response) => setConfig(response.data))
      .catch(() => setConfig(null));
  }, [router]);

  if (!user) {
    return <ShellSkeleton />;
  }

  if (user.role === "AFFILIATE") {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-6">
        <h1 className="text-2xl font-semibold">
          This dashboard is for internal teams
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Affiliate accounts use the mobile app. Sign in with a manager,
          finance, or admin account to continue.
        </p>
        <Button
          className="mt-6 w-fit"
          onClick={() => {
            clearSession();
            router.replace("/login");
          }}
        >
          Sign out
        </Button>
      </main>
    );
  }

  const visibleLinks = links.filter((link) => {
    if (link.financeOnly && !canProcessPayouts(user.role)) return false;
    if (link.adminOnly && !canManageUsers(user.role)) return false;
    return true;
  });

  const nav = (
    <nav className="flex flex-col gap-1" aria-label="Dashboard">
      {visibleLinks.map((link) => {
        const active =
          pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={() => setOpen(false)}
            className={`rounded-lg px-3 py-2 text-sm ${active ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            aria-current={active ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen w-full bg-muted/30">
      <div className="grid min-h-screen w-full md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden border-r bg-background p-4 md:sticky md:top-0 md:block md:h-screen">
          <p className="px-3 pb-4 text-sm font-semibold">
            Affiliate operations
          </p>
          {nav}
        </aside>
        <div className="min-w-0">
          <header className="flex w-full items-center justify-between gap-3 border-b bg-background px-4 py-3">
            <div className="flex items-center gap-2">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      className="md:hidden"
                      aria-label="Open navigation"
                    />
                  }
                >
                  <MenuIcon />
                </SheetTrigger>
                <SheetContent side="left">
                  <SheetHeader>
                    <SheetTitle>Affiliate operations</SheetTitle>
                  </SheetHeader>
                  <div className="px-4">{nav}</div>
                </SheetContent>
              </Sheet>
              <div>
                <p className="text-sm font-medium">{user.name}</p>
                <p className="text-xs text-muted-foreground">
                  {user.role.replaceAll("_", " ")}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                const refreshToken = getSession()?.refreshToken;
                clearSession();
                if (refreshToken) {
                  void api("/api/v1/auth/logout", {
                    method: "POST",
                    body: { refreshToken },
                    auth: false,
                  });
                }
                router.replace("/login");
              }}
            >
              Sign out
            </Button>
          </header>
          <div className="px-4 py-6 md:px-8">
            <ConfigContext.Provider value={config}>
              {children}
            </ConfigContext.Provider>
          </div>
        </div>
      </div>
    </div>
  );
}

const ConfigContext = createContext<PublicConfig | null>(null);

export function useMoneyConfig() {
  return useContext(ConfigContext);
}
