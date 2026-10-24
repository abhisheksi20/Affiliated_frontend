"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CopyIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { PasswordField } from "@/components/password-field";
import {
  EmptyState,
  ErrorState,
  ShellSkeleton,
  TableSkeleton,
} from "@/components/dashboard/state-panel";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiRequestError } from "@/lib/api/client";
import type { Role } from "@/lib/api/types";
import { canManageUsers, getSession } from "@/lib/auth/session";
import { formatDate } from "@/lib/formatters";

const roles = [
  { value: "AFFILIATE_MANAGER", label: "Affiliate manager" },
  { value: "FINANCE", label: "Finance" },
  { value: "ADMIN", label: "Admin" },
  { value: "AFFILIATE", label: "Affiliate" },
] as const;

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter a name")
    .max(80, "Use 80 characters or fewer"),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(254, "Enter a valid email address"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Use 72 characters or fewer"),
  role: z.enum([
    "AFFILIATE",
    "AFFILIATE_MANAGER",
    "FINANCE",
    "ADMIN",
  ]),
  payoutLabel: z
    .string()
    .trim()
    .max(80, "Use 80 characters or fewer")
    .optional(),
});

type FormValues = z.infer<typeof schema>;

type CreatedUser = {
  user: { name: string; email: string; role: Role };
  affiliate: { referralCode: string } | null;
  password: string;
};

type ListedUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
};

const roleLabels: Record<Role, string> = {
  AFFILIATE: "Affiliate",
  AFFILIATE_MANAGER: "Affiliate manager",
  FINANCE: "Finance",
  ADMIN: "Admin",
};

function copyText(value: string, message: string) {
  if (!value) return;
  void navigator.clipboard.writeText(value).then(() => {
    toast.success(message);
  });
}

export default function UsersPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [formError, setFormError] = useState("");
  const [created, setCreated] = useState<CreatedUser | null>(null);
  const [users, setUsers] = useState<ListedUser[]>([]);
  const [listError, setListError] = useState("");
  const [loading, setLoading] = useState(true);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "AFFILIATE_MANAGER",
      payoutLabel: "",
    },
  });
  const role = form.watch("role");

  function loadUsers() {
    setLoading(true);
    setListError("");
    api<ListedUser[]>("/api/v1/users?limit=100")
      .then((response) => setUsers(response.data))
      .catch((reason) =>
        setListError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load users.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const isAdmin = canManageUsers(getSession()?.user.role || "AFFILIATE");
    setAllowed(isAdmin);
    if (isAdmin) loadUsers();
    else setLoading(false);
  }, []);

  async function onSubmit(values: FormValues) {
    setFormError("");
    try {
      const response = await api<CreatedUser>("/api/v1/users", {
        method: "POST",
        body: {
          name: values.name,
          email: values.email,
          password: values.password,
          role: values.role,
          payoutLabel:
            values.role === "AFFILIATE" ? values.payoutLabel || undefined : undefined,
        },
      });
      setCreated(response.data);
      loadUsers();
      form.reset({
        name: "",
        email: "",
        password: "",
        role: values.role,
        payoutLabel: "",
      });
    } catch (error) {
      setFormError(
        error instanceof ApiRequestError
          ? error.message
          : "Could not create the user.",
      );
    }
  }

  if (allowed === null) {
    return <ShellSkeleton />;
  }

  if (!allowed) {
    return (
      <section>
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Only an admin can create accounts.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">Users</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Create an account and send the email and password yourself. The
        password is shown once.
      </p>
      <form
        className="mt-6 max-w-lg space-y-4"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            maxLength={80}
            aria-invalid={Boolean(form.formState.errors.name)}
            {...form.register("name")}
          />
          {form.formState.errors.name ? (
            <p className="text-sm text-destructive">
              {form.formState.errors.name.message}
            </p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Input
              id="email"
              type="email"
              maxLength={254}
              className="pr-9"
              aria-invalid={Boolean(form.formState.errors.email)}
              {...form.register("email")}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="absolute top-1/2 right-1 -translate-y-1/2"
              aria-label="Copy email"
              onClick={() => copyText(form.getValues("email"), "Email copied")}
            >
              <CopyIcon />
            </Button>
          </div>
          {form.formState.errors.email ? (
            <p className="text-sm text-destructive">
              {form.formState.errors.email.message}
            </p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          <select
            id="role"
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
            aria-invalid={Boolean(form.formState.errors.role)}
            {...form.register("role")}
          >
            {roles.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordField
            id="password"
            autoComplete="new-password"
            maxLength={72}
            copyValue={form.watch("password")}
            aria-invalid={Boolean(form.formState.errors.password)}
            {...form.register("password")}
          />
          {form.formState.errors.password ? (
            <p className="text-sm text-destructive">
              {form.formState.errors.password.message}
            </p>
          ) : null}
        </div>
        {role === "AFFILIATE" ? (
          <div className="space-y-2">
            <Label htmlFor="payoutLabel">Payout label (optional)</Label>
            <Input
              id="payoutLabel"
              maxLength={80}
              aria-invalid={Boolean(form.formState.errors.payoutLabel)}
              {...form.register("payoutLabel")}
            />
            {form.formState.errors.payoutLabel ? (
              <p className="text-sm text-destructive">
                {form.formState.errors.payoutLabel.message}
              </p>
            ) : null}
          </div>
        ) : null}
        {formError ? (
          <p className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <Button type="submit" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null}
          {form.formState.isSubmitting ? "Creating..." : "Create user"}
        </Button>
      </form>
      {created ? (
        <div className="mt-6 space-y-2 rounded-lg border bg-background p-4 text-sm">
          <p className="font-medium">Share these details now</p>
          <p>Name: {created.user.name}</p>
          <p>Email: {created.user.email}</p>
          <p>Role: {created.user.role.replaceAll("_", " ")}</p>
          <p>Password: {created.password}</p>
          {created.affiliate ? (
            <p>Referral code: {created.affiliate.referralCode}</p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Copy details"
            onClick={() => {
              const lines = [
                `Email: ${created.user.email}`,
                `Password: ${created.password}`,
                `Role: ${created.user.role}`,
              ];
              if (created.affiliate) {
                lines.push(`Referral code: ${created.affiliate.referralCode}`);
              }
              copyText(lines.join("\n"), "Details copied");
            }}
          >
            <CopyIcon />
          </Button>
        </div>
      ) : null}
      <div className="mt-10">
        <h2 className="text-lg font-semibold">Accounts you created</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Passwords are not stored here. Copy an email to share the account.
        </p>
        <div className="mt-4">
          {loading ? <TableSkeleton columns={4} /> : null}
          {listError ? (
            <ErrorState message={listError} onRetry={loadUsers} />
          ) : null}
          {!loading && !listError && users.length === 0 ? (
            <EmptyState
              title="No accounts yet"
              body="Users you create from this page appear in the list."
            />
          ) : null}
          {!loading && !listError && users.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>{user.name}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1">
                        {user.email}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Copy ${user.email}`}
                          onClick={() => copyText(user.email, "Email copied")}
                        >
                          <CopyIcon />
                        </Button>
                      </span>
                    </TableCell>
                    <TableCell>{roleLabels[user.role]}</TableCell>
                    <TableCell>{formatDate(user.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : null}
        </div>
      </div>
    </section>
  );
}
