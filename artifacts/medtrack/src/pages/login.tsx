import React, { useState } from "react";
import { useLocation } from "wouter";
import { useLogin, useSeedDefaultAccount } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Mail, CheckCircle2, Clock } from "lucide-react";
import { useAuth } from "@/context/auth-context";

const APPROVAL_EMAIL = "pramodkumkar2022@gmail.com";

interface SubmittedRegistration {
  name: string;
  email: string;
  username: string;
  role: "doctor" | "patient";
}

function buildApprovalMailto(reg: SubmittedRegistration) {
  const subject = encodeURIComponent(`MedTrack Account Approval Request - ${reg.name} (${reg.username})`);
  const body = encodeURIComponent(
    `Hello,\n\nI have created a new MedTrack account and would like to request approval.\n\nName: ${reg.name}\nUsername: ${reg.username}\nEmail: ${reg.email}\nRole: ${reg.role === "doctor" ? "Doctor" : "Patient"}\n\nThank you.`
  );
  return `mailto:${APPROVAL_EMAIL}?subject=${subject}&body=${body}`;
}

export function Login() {
  const [activeTab, setActiveTab] = useState<"signin" | "signup">("signin");

  // Sign-in state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);

  // Sign-up state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regRole, setRegRole] = useState<"patient" | "doctor">("patient");
  const [regLoading, setRegLoading] = useState(false);
  const [submittedReg, setSubmittedReg] = useState<SubmittedRegistration | null>(null);

  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { setUser } = useAuth();

  const login = useLogin();
  const seed = useSeedDefaultAccount();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPendingNotice(null);

    if (!username || !password) {
      toast({ title: "Error", description: "Username and password required", variant: "destructive" });
      return;
    }

    login.mutate({ data: { username: username.trim(), password } }, {
      onSuccess: (user) => {
        setUser({ id: user.id, username: user.username, role: user.role, name: user.name });
        toast({ title: "Welcome", description: `Signed in as ${user.name}` });
        setLocation(user.role === "patient" ? "/patient-view" : "/dashboard");
      },
      onError: (err: unknown) => {
        const apiErr = err as { status?: number; data?: { error?: string; status?: string }; message?: string };
        const serverMsg = apiErr?.data?.error || (err instanceof Error ? err.message : "Invalid credentials");
        if (apiErr?.status === 403 || apiErr?.data?.status === "pending") {
          setPendingNotice(serverMsg);
        }
        toast({ title: "Login failed", description: serverMsg, variant: "destructive" });
      },
    });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!regName.trim() || !regEmail.trim() || !regUsername.trim() || !regPassword) {
      toast({ title: "Missing details", description: "Please fill in all fields.", variant: "destructive" });
      return;
    }

    setRegLoading(true);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          username: regUsername.trim(),
          password: regPassword,
          role: regRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Sign up failed",
          description: data?.error || "Could not submit account request.",
          variant: "destructive",
        });
        return;
      }

      setSubmittedReg({
        name: regName.trim(),
        email: regEmail.trim(),
        username: regUsername.trim(),
        role: regRole,
      });
      setRegPassword("");
      toast({
        title: "Account request submitted",
        description: `Please email ${APPROVAL_EMAIL} to approve your account.`,
      });
    } catch {
      toast({ title: "Error", description: "Network error while submitting request.", variant: "destructive" });
    } finally {
      setRegLoading(false);
    }
  };

  const handleSeed = () => {
    seed.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "Accounts ready", description: "Doctor: doctor / doctor123 — Patient: patient / patient123" });
        setUsername("doctor");
        setPassword("doctor123");
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to create account", variant: "destructive" });
      },
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md shadow-xl border-primary/10">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-3xl font-bold tracking-tight text-primary">MedTrack</CardTitle>
          <CardDescription>Clinical Command Center</CardDescription>
        </CardHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "signin" | "signup")} className="w-full">
          <div className="px-6">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin" data-testid="tab-signin">Sign In</TabsTrigger>
              <TabsTrigger value="signup" data-testid="tab-signup">Sign Up</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="signin">
            <form onSubmit={handleSubmit}>
              <CardContent className="space-y-4 pt-4">
                {pendingNotice && (
                  <Alert className="border-amber-300 bg-amber-50 text-amber-950">
                    <Clock className="h-4 w-4 text-amber-700" />
                    <AlertTitle>Approval Required</AlertTitle>
                    <AlertDescription className="text-xs space-y-2 mt-1">
                      <p>{pendingNotice}</p>
                      <a
                        href={`mailto:${APPROVAL_EMAIL}?subject=${encodeURIComponent(`MedTrack Account Approval - ${username}`)}`}
                        className="inline-flex items-center gap-1.5 font-medium underline text-amber-900"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Email {APPROVAL_EMAIL}
                      </a>
                    </AlertDescription>
                  </Alert>
                )}

                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={login.isPending}
                    data-testid="input-username"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={login.isPending}
                    data-testid="input-password"
                  />
                </div>
              </CardContent>
              <CardFooter className="flex flex-col space-y-3">
                <Button className="w-full" type="submit" disabled={login.isPending} data-testid="button-signin">
                  {login.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Sign In
                </Button>
                <Button
                  variant="outline"
                  type="button"
                  className="w-full"
                  onClick={handleSeed}
                  disabled={seed.isPending}
                  data-testid="button-create-account"
                >
                  {seed.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Create Default Account
                </Button>
                <p className="text-xs text-muted-foreground text-center pt-1">
                  Doctor login: <span className="font-medium">doctor / doctor123</span><br />
                  Patient login: <span className="font-medium">patient / patient123</span>
                </p>
              </CardFooter>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            {submittedReg ? (
              <CardContent className="space-y-4 pt-4 pb-6">
                <Alert className="border-emerald-300 bg-emerald-50 text-emerald-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  <AlertTitle>Account Request Submitted</AlertTitle>
                  <AlertDescription className="text-sm space-y-2 mt-2">
                    <p>
                      Your account for <span className="font-semibold">{submittedReg.username}</span> has been saved and is waiting for admin approval.
                    </p>
                    <p>
                      Please send an email to{" "}
                      <span className="font-semibold">{APPROVAL_EMAIL}</span>{" "}
                      with your details so your account can be approved.
                    </p>
                  </AlertDescription>
                </Alert>

                <div className="flex flex-col gap-2">
                  <Button asChild className="w-full" data-testid="button-send-approval-email">
                    <a href={buildApprovalMailto(submittedReg)}>
                      <Mail className="mr-2 h-4 w-4" />
                      Send Approval Email
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    type="button"
                    className="w-full"
                    onClick={() => {
                      setUsername(submittedReg.username);
                      setSubmittedReg(null);
                      setActiveTab("signin");
                    }}
                  >
                    Back to Sign In
                  </Button>
                </div>
              </CardContent>
            ) : (
              <form onSubmit={handleRegister}>
                <CardContent className="space-y-3.5 pt-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-name">Full Name</Label>
                    <Input
                      id="reg-name"
                      type="text"
                      placeholder="Enter your full name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      disabled={regLoading}
                      data-testid="input-reg-name"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-email">Email Address</Label>
                    <Input
                      id="reg-email"
                      type="email"
                      placeholder="you@example.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      disabled={regLoading}
                      data-testid="input-reg-email"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-role">Account Type</Label>
                    <Select value={regRole} onValueChange={(v) => setRegRole(v as "patient" | "doctor")} disabled={regLoading}>
                      <SelectTrigger id="reg-role" data-testid="select-reg-role">
                        <SelectValue placeholder="Select account type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="patient">Patient</SelectItem>
                        <SelectItem value="doctor">Doctor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-username">Username</Label>
                    <Input
                      id="reg-username"
                      type="text"
                      placeholder="Choose a username"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      disabled={regLoading}
                      data-testid="input-reg-username"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-password">Password</Label>
                    <Input
                      id="reg-password"
                      type="password"
                      placeholder="At least 6 characters"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      disabled={regLoading}
                      data-testid="input-reg-password"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground bg-muted/60 rounded-md p-2.5">
                    After signing up, please send an email to{" "}
                    <a href={`mailto:${APPROVAL_EMAIL}`} className="font-medium text-primary underline">
                      {APPROVAL_EMAIL}
                    </a>{" "}
                    to get your account approved before signing in.
                  </p>
                </CardContent>
                <CardFooter>
                  <Button className="w-full" type="submit" disabled={regLoading} data-testid="button-signup">
                    {regLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Request Account
                  </Button>
                </CardFooter>
              </form>
            )}
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
