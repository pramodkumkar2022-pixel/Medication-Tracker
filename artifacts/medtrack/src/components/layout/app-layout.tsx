import React from "react";
import { useLocation } from "wouter";
import { useLogout } from "@workspace/api-client-react";
import { LayoutDashboard, Users, UserCheck, LogOut } from "lucide-react";
import { useAuth } from "@/context/auth-context";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { user, logout: clearUser } = useAuth();
  const logoutMutation = useLogout();

  React.useEffect(() => {
    if (!user) {
      setLocation("/login");
    }
  }, [user, setLocation]);

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        clearUser();
        setLocation("/login");
      },
    });
  };

  const navItems = [
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/patients", label: "Patients", icon: Users },
    { path: "/patient-view", label: "Patient View", icon: UserCheck },
  ];

  return (
    <div className="min-h-screen flex bg-muted/20">
      <aside className="w-64 bg-primary text-primary-foreground flex flex-col shrink-0">
        <div className="h-16 flex items-center px-6 font-bold text-xl border-b border-primary-foreground/10 tracking-tight">
          MedTrack
        </div>
        <nav className="flex-1 py-4 flex flex-col gap-1 px-3">
          {navItems.map(({ path, label, icon: Icon }) => (
            <button
              key={path}
              onClick={() => setLocation(path)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                location === path
                  ? "bg-primary-foreground/20"
                  : "hover:bg-primary-foreground/10"
              }`}
              data-testid={`nav-${label.toLowerCase().replace(" ", "-")}`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-primary-foreground/10">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium truncate px-2">{user.name}</div>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-primary-foreground/10 rounded-md transition-colors"
              title="Logout"
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-6xl mx-auto">{children}</div>
        </div>
      </main>
    </div>
  );
}
