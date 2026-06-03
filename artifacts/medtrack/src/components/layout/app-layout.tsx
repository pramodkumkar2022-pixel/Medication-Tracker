import React from "react";
import { useLocation } from "wouter";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { Loader2, LayoutDashboard, Users, UserCheck, LogOut } from "lucide-react";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [, setLocation] = useLocation();
  const { data: user, isLoading, isError } = useGetMe({ query: { retry: false } });
  const logout = useLogout();

  React.useEffect(() => {
    if (isError) {
      setLocation("/login");
    }
  }, [isError, setLocation]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-muted/20">
      {/* Sidebar */}
      <aside className="w-64 bg-primary text-primary-foreground flex flex-col shrink-0">
        <div className="h-16 flex items-center px-6 font-bold text-xl border-b border-primary-foreground/10 tracking-tight">
          MedTrack
        </div>
        <nav className="flex-1 py-4 flex flex-col gap-1 px-3">
          <button onClick={() => setLocation("/dashboard")} className="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-primary-foreground/10 text-sm font-medium transition-colors">
            <LayoutDashboard className="h-4 w-4" /> Dashboard
          </button>
          <button onClick={() => setLocation("/patients")} className="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-primary-foreground/10 text-sm font-medium transition-colors">
            <Users className="h-4 w-4" /> Patients
          </button>
          <button onClick={() => setLocation("/patient-view")} className="flex items-center gap-3 px-3 py-2.5 rounded-md hover:bg-primary-foreground/10 text-sm font-medium transition-colors">
            <UserCheck className="h-4 w-4" /> Patient View
          </button>
        </nav>
        <div className="p-4 border-t border-primary-foreground/10">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium truncate px-2">{user.name}</div>
            <button 
              onClick={() => logout.mutate(undefined, { onSuccess: () => setLocation("/login") })}
              className="p-2 hover:bg-primary-foreground/10 rounded-md transition-colors"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
