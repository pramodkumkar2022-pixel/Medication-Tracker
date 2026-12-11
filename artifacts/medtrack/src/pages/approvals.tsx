import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Check, X, Clock, ShieldCheck, Mail, Loader2 } from "lucide-react";

interface AccountUser {
  id: number;
  username: string;
  role: "doctor" | "patient";
  name: string;
  email: string | null;
  status: "approved" | "pending" | "rejected";
  createdAt: string;
}

const APPROVAL_EMAIL = "pramodkumkar2022@gmail.com";

export function Approvals() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: users = [], isLoading } = useQuery<AccountUser[]>({
    queryKey: ["auth-users"],
    queryFn: async () => {
      const res = await fetch(`${import.meta.env.BASE_URL}api/auth/users`);
      if (!res.ok) throw new Error("Failed to load accounts");
      return res.json();
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: "approved" | "rejected" }) => {
      const res = await fetch(`${import.meta.env.BASE_URL}api/auth/users/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to update status");
      return data as AccountUser;
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["auth-users"] });
      toast({
        title: updated.status === "approved" ? "Account approved" : "Account rejected",
        description: `${updated.name} (${updated.username}) is now ${updated.status}.`,
      });
    },
    onError: (err: unknown) => {
      toast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Could not update account status",
        variant: "destructive",
      });
    },
  });

  const pendingUsers = users.filter((u) => u.status === "pending");
  const reviewedUsers = users.filter((u) => u.status !== "pending");

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Account Approvals</h1>
          <p className="text-muted-foreground mt-1">
            Review new sign-up requests sent to <span className="font-medium text-foreground">{APPROVAL_EMAIL}</span> and approve or reject access.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-amber-600" />
                  Pending Requests
                </CardTitle>
                <CardDescription>
                  Users cannot sign in until you approve their account here.
                </CardDescription>
              </div>
              <Badge variant={pendingUsers.length > 0 ? "default" : "secondary"}>
                {pendingUsers.length} pending
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                Loading accounts...
              </div>
            ) : pendingUsers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                No pending account requests right now.
              </div>
            ) : (
              <div className="divide-y">
                {pendingUsers.map((account) => (
                  <div
                    key={account.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    data-testid={`pending-user-${account.username}`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{account.name}</span>
                        <Badge variant="outline" className="capitalize">{account.role}</Badge>
                        <span className="text-xs text-muted-foreground">@{account.username}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                        {account.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3.5 w-3.5" />
                            {account.email}
                          </span>
                        )}
                        <span>Requested {new Date(account.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        onClick={() => updateStatus.mutate({ id: account.id, status: "approved" })}
                        disabled={updateStatus.isPending}
                        data-testid={`button-approve-${account.username}`}
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateStatus.mutate({ id: account.id, status: "rejected" })}
                        disabled={updateStatus.isPending}
                        data-testid={`button-reject-${account.username}`}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              All Accounts
            </CardTitle>
            <CardDescription>
              All approved and rejected accounts stored in the database.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-6 text-muted-foreground text-sm">Loading...</div>
            ) : (
              <div className="divide-y">
                {reviewedUsers.map((account) => (
                  <div
                    key={account.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">{account.name}</span>
                        <Badge variant="outline" className="capitalize">{account.role}</Badge>
                        <span className="text-xs text-muted-foreground">@{account.username}</span>
                      </div>
                      {account.email && (
                        <p className="text-xs text-muted-foreground">{account.email}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant={account.status === "approved" ? "secondary" : "destructive"}
                        className="capitalize"
                      >
                        {account.status}
                      </Badge>
                      {account.status === "rejected" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatus.mutate({ id: account.id, status: "approved" })}
                          disabled={updateStatus.isPending}
                        >
                          Approve
                        </Button>
                      )}
                      {account.status === "approved" && account.username !== "doctor" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => updateStatus.mutate({ id: account.id, status: "rejected" })}
                          disabled={updateStatus.isPending}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
