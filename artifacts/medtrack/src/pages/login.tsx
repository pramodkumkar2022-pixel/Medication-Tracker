import React, { useState } from "react";
import { useLocation } from "wouter";
import { useLogin, useSeedDefaultAccount } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

export function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const login = useLogin();
  const seed = useSeedDefaultAccount();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast({ title: "Error", description: "Username and password required", variant: "destructive" });
      return;
    }
    
    login.mutate({ data: { username, password } }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Logged in successfully" });
        setLocation("/dashboard");
      },
      onError: () => {
        toast({ title: "Error", description: "Invalid credentials", variant: "destructive" });
      }
    });
  };

  const handleSeed = () => {
    seed.mutate(undefined, {
      onSuccess: () => {
        toast({ title: "Success", description: "Default account created" });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to create account", variant: "destructive" });
      }
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md shadow-xl border-primary/10">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-3xl font-bold tracking-tight text-primary">MedTrack</CardTitle>
          <CardDescription>Clinical Command Center</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" type="text" value={username} onChange={e => setUsername(e.target.value)} disabled={login.isPending} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} disabled={login.isPending} />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button className="w-full" type="submit" disabled={login.isPending}>
              {login.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Sign In
            </Button>
            <Button variant="outline" type="button" className="w-full" onClick={handleSeed} disabled={seed.isPending}>
              {seed.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create Default Account
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
