import React, { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useLogout, useGetUnreadCounts, getGetUnreadCountsQueryKey } from "@workspace/api-client-react";
import { LayoutDashboard, Users, UserCheck, LogOut, ChevronLeft, ChevronRight, MessageSquare, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/auth-context";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { user, logout: clearUser } = useAuth();
  const logoutMutation = useLogout();
  
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem("sidebar_collapsed") === "true";
  });

  useEffect(() => {
    localStorage.setItem("sidebar_collapsed", String(isCollapsed));
  }, [isCollapsed]);

  const { data: unreadCounts } = useGetUnreadCounts({
    query: { enabled: !!user, queryKey: getGetUnreadCountsQueryKey() }
  });

  const { data: allUsers } = useQuery<Array<{ status: string }>>({
    queryKey: ["auth-users"],
    queryFn: async () => {
      const res = await fetch(`${import.meta.env.BASE_URL}api/auth/users`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: user?.role === "doctor",
  });
  
  const totalUnread = unreadCounts?.reduce((sum, item) => sum + item.unread, 0) || 0;
  const pendingApprovals = allUsers?.filter((u) => u.status === "pending").length || 0;

  const doctorOnlyPaths = ["/dashboard", "/patients", "/approvals"];

  useEffect(() => {
    if (!user) {
      setLocation("/login");
      return;
    }
    if (
      user.role === "patient" &&
      doctorOnlyPaths.some((p) => location === p || location.startsWith(p + "/"))
    ) {
      setLocation("/patient-view");
    }
  }, [user, location, setLocation]);

  if (!user) {
    return null;
  }

  if (user.role === "patient" && doctorOnlyPaths.some((p) => location === p || location.startsWith(p + "/"))) {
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

  const navItems = user.role === "doctor"
    ? [
        { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { path: "/patients", label: "Patients", icon: Users },
        { path: "/messages", label: "Messages", icon: MessageSquare, badge: totalUnread > 0 ? totalUnread : undefined },
        { path: "/approvals", label: "Approvals", icon: ShieldCheck, badge: pendingApprovals > 0 ? pendingApprovals : undefined },
      ]
    : [
        { path: "/patient-view", label: "Patient Portal", icon: UserCheck },
        { path: "/messages", label: "Messages", icon: MessageSquare, badge: totalUnread > 0 ? totalUnread : undefined },
      ];

  return (
    <div className="min-h-screen flex bg-muted/20">
      <aside className={`bg-primary text-primary-foreground flex flex-col shrink-0 transition-all duration-200 ${isCollapsed ? 'w-16' : 'w-64'}`}>
        <div className="h-16 flex items-center justify-between px-4 font-bold text-xl border-b border-primary-foreground/10 tracking-tight">
          {!isCollapsed && <span className="truncate">MedTrack</span>}
          <button 
            onClick={() => setIsCollapsed(!isCollapsed)} 
            className={`p-1.5 hover:bg-primary-foreground/20 rounded-md transition-colors ${isCollapsed ? 'mx-auto' : ''}`}
          >
            {isCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>
        </div>
        <nav className="flex-1 py-4 flex flex-col gap-1 px-3">
          {navItems.map(({ path, label, icon: Icon, badge }) => {
            const isActive = location === path || (path.startsWith("/messages") && location.startsWith("/messages"));
            return (
              <button
                key={label}
                onClick={() => setLocation(path)}
                className={`flex items-center gap-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isCollapsed ? 'justify-center px-0' : 'px-3'
                } ${
                  isActive
                    ? "bg-primary-foreground/20"
                    : "hover:bg-primary-foreground/10"
                }`}
                title={isCollapsed ? label : undefined}
              >
                <div className="relative flex items-center justify-center">
                  <Icon className="h-5 w-5" />
                  {badge !== undefined && (
                    <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full font-bold">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
                {!isCollapsed && <span>{label}</span>}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-primary-foreground/10">
          <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
            {!isCollapsed && <div className="text-sm font-medium truncate px-2">{user.name}</div>}
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-primary-foreground/10 rounded-md transition-colors"
              title="Logout"
              data-testid="button-logout"
            >
              <LogOut className="h-5 w-5" />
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
