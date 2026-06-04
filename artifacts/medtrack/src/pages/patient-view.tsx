import React, { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  useListPatients, 
  useGetTodaySchedule, 
  useLogAdherence,
  useAddSymptomLog,
  useListSymptomLogs,
  getGetTodayScheduleQueryKey,
  getGetPatientQueryKey,
  getListSymptomLogsQueryKey
} from "@workspace/api-client-react";
import { Loader2, CheckCircle, Clock, XCircle, Pill, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

export function PatientView() {
  const { data: patients, isLoading: patientsLoading } = useListPatients();
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);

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
            <p className="text-muted-foreground mt-1">Daily medication checklist and symptom logging.</p>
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
          <div className="space-y-8">
            <DailySchedule patientId={selectedPatientId} />
            <SymptomLogSection patientId={selectedPatientId} />
          </div>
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

  const timeSlots = [...new Set(schedule.map(s => s.timeSlot))].sort();

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold tracking-tight">Today's Schedule</h2>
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

function SymptomLogSection({ patientId }: { patientId: number }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const addSymptom = useAddSymptomLog();

  const [formData, setFormData] = useState({
    symptoms: "",
    severity: 1,
    notes: ""
  });

  const { data: recentLogs } = useListSymptomLogs(patientId, {
    query: { enabled: !!patientId, queryKey: getListSymptomLogsQueryKey(patientId) }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.symptoms.trim()) return;

    addSymptom.mutate({
      patientId,
      data: {
        patientId,
        symptoms: formData.symptoms,
        severity: formData.severity,
        notes: formData.notes
      }
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Symptoms logged successfully." });
        setFormData({ symptoms: "", severity: 1, notes: "" });
        queryClient.invalidateQueries({ queryKey: getListSymptomLogsQueryKey(patientId) });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to log symptoms.", variant: "destructive" });
      }
    });
  };

  const recent = recentLogs?.slice(0, 5) || [];
  const hasAlert = recent.some(log => log.flaggedConditions && log.flaggedConditions.length > 0);

  return (
    <div className="space-y-6 pt-4 border-t">
      <h2 className="text-2xl font-bold tracking-tight">Log Symptoms</h2>
      
      <Card className="border-primary/10">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label>Describe your symptoms</Label>
              <Textarea 
                value={formData.symptoms}
                onChange={(e) => setFormData(p => ({ ...p, symptoms: e.target.value }))}
                placeholder="How are you feeling today?"
                required
                className="resize-none"
              />
            </div>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Label>Severity</Label>
                <span className="font-semibold text-primary">{formData.severity} / 5</span>
              </div>
              <Slider
                value={[formData.severity]}
                min={1}
                max={5}
                step={1}
                onValueChange={(val) => setFormData(p => ({ ...p, severity: val[0] }))}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>1 - Mild</span>
                <span>3 - Moderate</span>
                <span>5 - Severe</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Additional notes (optional)</Label>
              <Textarea 
                value={formData.notes}
                onChange={(e) => setFormData(p => ({ ...p, notes: e.target.value }))}
                placeholder="Any other details..."
                className="resize-none min-h-[80px]"
              />
            </div>

            <Button type="submit" disabled={!formData.symptoms.trim() || addSymptom.isPending} className="w-full sm:w-auto">
              {addSymptom.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Submit Log
            </Button>
          </form>
        </CardContent>
      </Card>

      {hasAlert && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-4 flex items-start gap-3 dark:bg-red-950/30 dark:border-red-900 dark:text-red-200">
          <AlertCircle className="h-5 w-5 mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <h4 className="font-semibold">Your doctor has been notified of potential concerns</h4>
            <p className="text-sm mt-1">Based on your recent symptom reports, we have alerted your healthcare provider. Please contact emergency services if you need immediate assistance.</p>
          </div>
        </div>
      )}

      {recent.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Recent Logs</h3>
          <div className="grid gap-3">
            {recent.map(log => (
              <div key={log.id} className="p-4 rounded-lg bg-muted/30 border text-sm flex flex-col gap-2">
                <div className="flex justify-between items-start">
                  <span className="font-medium">{new Date(log.createdAt).toLocaleString()}</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    log.severity <= 2 ? 'bg-green-100 text-green-800' :
                    log.severity === 3 ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    Sev: {log.severity}
                  </span>
                </div>
                <p>{log.symptoms}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
