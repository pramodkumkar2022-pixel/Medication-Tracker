import React, { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useLocation } from "wouter";
import { useListPatients, useListDoctors, getListDoctorsQueryKey, useGetUnreadCounts, getGetUnreadCountsQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/context/auth-context";
import { Input } from "@/components/ui/input";
import { Search, MessageSquare, UserCircle } from "lucide-react";
import { Card } from "@/components/ui/card";

export function MessagesList() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");

  const isDoctor = user?.role === "doctor";

  const { data: patients, isLoading: patientsLoading } = useListPatients();
  const { data: doctors, isLoading: doctorsLoading } = useListDoctors({
    query: { enabled: !isDoctor, queryKey: getListDoctorsQueryKey() }
  });
  const { data: unreadCounts } = useGetUnreadCounts({
    query: { enabled: !!user, queryKey: getGetUnreadCountsQueryKey() }
  });

  const unreadByPatient = new Map((unreadCounts ?? []).map(u => [u.patientId, u.unread]));
  const primaryDoctorName = doctors?.[0]?.name ?? "Your Doctor";

  const isLoading = isDoctor ? patientsLoading : (patientsLoading || doctorsLoading);

  const filtered = (patients ?? [])
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => (unreadByPatient.get(b.id) ?? 0) - (unreadByPatient.get(a.id) ?? 0));

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Messages</h1>
          <p className="text-muted-foreground mt-1">
            {isDoctor
              ? "Chat with any of your patients"
              : "Select your patient profile to chat with your doctor"}
          </p>
        </div>

        {isDoctor && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search patients..."
              className="pl-9"
            />
          </div>
        )}

        <Card className="border-primary/10 divide-y overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">No patients found.</div>
          ) : (
            filtered.map(p => {
              const unread = unreadByPatient.get(p.id) ?? 0;
              return (
                <button
                  key={p.id}
                  onClick={() => setLocation(`/messages/${p.id}`)}
                  className="w-full flex items-center gap-4 p-4 hover:bg-muted/50 transition-colors text-left"
                >
                  <div className="h-11 w-11 shrink-0 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <UserCircle className="h-7 w-7" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate flex items-center gap-2">
                      {isDoctor ? p.name : primaryDoctorName}
                      {unread > 0 && (
                        <span className="bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full font-bold">
                          {unread > 99 ? "99+" : unread}
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground truncate">
                      {isDoctor ? p.diagnosis : `Chat as ${p.name}`}
                    </div>
                  </div>
                  <MessageSquare className="h-4 w-4 text-muted-foreground shrink-0" />
                </button>
              );
            })
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
