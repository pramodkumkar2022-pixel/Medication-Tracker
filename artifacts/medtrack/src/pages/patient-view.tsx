import React, { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  useListPatients, 
  useGetTodaySchedule, 
  useLogAdherence,
  getGetTodayScheduleQueryKey,
  getGetPatientQueryKey
} from "@workspace/api-client-react";
import { Loader2, CheckCircle, Clock, XCircle, Pill } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

export function PatientView() {
  const { data: patients, isLoading: patientsLoading } = useListPatients();
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);

  // If we have patients and none is selected, default to the first one
  React.useEffect(() => {
    if (patients && patients.length > 0 && selectedPatientId === null) {
      setSelectedPatientId(patients[0].id);
    }
  }, [patients, selectedPatientId]);

  return (
    <AppLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Patient Portal</h1>
            <p className="text-muted-foreground mt-1">Daily medication checklist and schedule.</p>
          </div>
          
          <div className="w-64 shrink-0">
            <Select 
              value={selectedPatientId?.toString() || ""} 
              onValueChange={v => setSelectedPatientId(parseInt(v, 10))}
              disabled={patientsLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select active patient" />
              </SelectTrigger>
              <SelectContent>
                {patients?.map(p => (
                  <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {selectedPatientId ? (
          <DailySchedule patientId={selectedPatientId} />
        ) : (
          <div className="text-center py-12 text-muted-foreground border rounded-lg bg-muted/20">
            {patientsLoading ? <Loader2 className="h-6 w-6 animate-spin mx-auto" /> : "Please select a patient to view their schedule."}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function DailySchedule({ patientId }: { patientId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  
  const { data: schedule, isLoading } = useGetTodaySchedule(patientId, {
    query: { enabled: !!patientId, queryKey: getGetTodayScheduleQueryKey(patientId) }
  });

  const logAdherence = useLogAdherence();

  const handleLogDose = (medicationId: number, timeSlot: string, status: 'taken' | 'missed') => {
    logAdherence.mutate({
      data: {
        patientId,
        medicationId,
        date: todayStr,
        timeSlot,
        status
      }
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: `Dose marked as ${status}.` });
        queryClient.invalidateQueries({ queryKey: getGetTodayScheduleQueryKey(patientId) });
        queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(patientId) });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to log dose.", variant: "destructive" });
      }
    });
  };

  if (isLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (!schedule || schedule.length === 0) {
    return (
      <Card className="border-primary/10">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center space-y-4">
          <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center text-muted-foreground">
            <CheckCircle className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-xl font-bold">No Medications Today</h3>
            <p className="text-muted-foreground mt-2">There are no scheduled doses for this patient today.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Group schedule by time
  const timeSlots = [...new Set(schedule.map(s => s.timeSlot))].sort();

  return (
    <div className="space-y-8">
      {timeSlots.map(time => {
        const medsAtTime = schedule.filter(s => s.timeSlot === time);
        return (
          <div key={time} className="space-y-4">
            <h3 className="text-xl font-bold flex items-center gap-2 border-b pb-2">
              <Clock className="h-5 w-5 text-primary" />
              {time}
            </h3>
            <div className="grid grid-cols-1 gap-4">
              {medsAtTime.map((slot, i) => (
                <Card key={`${slot.medicationId}-${i}`} className={`border-l-4 transition-colors ${
                  slot.status === 'taken' ? 'border-l-green-500 bg-green-50/50 dark:bg-green-950/20' : 
                  slot.status === 'missed' ? 'border-l-red-500 bg-red-50/50 dark:bg-red-950/20' : 
                  'border-l-yellow-500'
                }`}>
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Pill className="h-6 w-6 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-bold text-lg leading-none">{slot.drug}</h4>
                        <p className="text-muted-foreground mt-1">{slot.dose}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 shrink-0">
                      {slot.status === 'pending' ? (
                        <>
                          <Button 
                            variant="outline" 
                            className="border-red-200 text-red-700 hover:bg-red-50"
                            onClick={() => handleLogDose(slot.medicationId, slot.timeSlot, 'missed')}
                            disabled={logAdherence.isPending}
                          >
                            <XCircle className="h-4 w-4 mr-2" /> Missed
                          </Button>
                          <Button 
                            className="bg-green-600 hover:bg-green-700 text-white"
                            onClick={() => handleLogDose(slot.medicationId, slot.timeSlot, 'taken')}
                            disabled={logAdherence.isPending}
                          >
                            <CheckCircle className="h-4 w-4 mr-2" /> Mark Taken
                          </Button>
                        </>
                      ) : (
                        <div className={`flex items-center font-semibold px-4 py-2 rounded-md ${
                          slot.status === 'taken' ? 'text-green-700 bg-green-100 dark:bg-green-900/50' : 'text-red-700 bg-red-100 dark:bg-red-900/50'
                        }`}>
                          {slot.status === 'taken' ? (
                            <><CheckCircle className="h-5 w-5 mr-2" /> Dose Taken</>
                          ) : (
                            <><XCircle className="h-5 w-5 mr-2" /> Dose Missed</>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
