import React, { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useParams } from "wouter";
import { 
  useGetPatient, 
  useListMedications, 
  useFetchAdherenceStats,
  useCreateMedication,
  useDeletePatient,
  getGetPatientQueryKey,
  getListMedicationsQueryKey,
  getFetchAdherenceStatsQueryKey,
  getListPatientsQueryKey
} from "@workspace/api-client-react";
import { Loader2, ArrowLeft, Plus, Pill, Clock, Trash2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Link, useLocation } from "wouter";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format, parseISO } from "date-fns";

export function PatientDetail() {
  const { id } = useParams<{ id: string }>();
  const patientId = parseInt(id || "0", 10);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: patient, isLoading: patientLoading } = useGetPatient(patientId, { 
    query: { enabled: !!patientId, queryKey: getGetPatientQueryKey(patientId) } 
  });
  
  const { data: medications, isLoading: medsLoading } = useListMedications(
    { patientId }, 
    { query: { enabled: !!patientId, queryKey: getListMedicationsQueryKey({ patientId }) } }
  );
  
  const { data: stats, isLoading: statsLoading } = useFetchAdherenceStats(
    patientId, 
    { days: 30 }, 
    { query: { enabled: !!patientId, queryKey: getFetchAdherenceStatsQueryKey(patientId, { days: 30 }) } }
  );

  const deletePatient = useDeletePatient();

  if (patientLoading || medsLoading || statsLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-[50vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  if (!patient) {
    return (
      <AppLayout>
        <div className="text-center py-12">Patient not found</div>
      </AppLayout>
    );
  }

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this patient?")) {
      deletePatient.mutate({ id: patientId }, {
        onSuccess: () => {
          toast({ title: "Success", description: "Patient deleted" });
          queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
          setLocation("/patients");
        }
      });
    }
  };

  const getRiskBadge = (level: string | null | undefined, rate?: number | null) => {
    if (level === 'green' || (rate && rate >= 85)) return <Badge className="bg-green-600 hover:bg-green-700 border-none">Low Risk</Badge>;
    if (level === 'yellow' || (rate && rate >= 60)) return <Badge className="bg-yellow-500 hover:bg-yellow-600 border-none">Medium Risk</Badge>;
    return <Badge className="bg-red-600 hover:bg-red-700 border-none">High Risk</Badge>;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/patients">
            <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div className="flex-1">
            <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
              {patient.name}
              {getRiskBadge(patient.riskLevel, patient.adherenceRate)}
            </h1>
            <p className="text-muted-foreground mt-1">ID: {patient.id} • Admitted: {new Date(patient.createdAt).toLocaleDateString()}</p>
          </div>
          <Button variant="destructive" onClick={handleDelete} disabled={deletePatient.isPending}>
            <Trash2 className="h-4 w-4 mr-2" /> Delete
          </Button>
        </div>

        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-6 bg-muted/50 p-1">
            <TabsTrigger value="profile">Profile & Details</TabsTrigger>
            <TabsTrigger value="medications">Medications</TabsTrigger>
            <TabsTrigger value="adherence">Adherence History</TabsTrigger>
          </TabsList>
          
          <TabsContent value="profile" className="space-y-4">
            <Card className="border-primary/10">
              <CardHeader>
                <CardTitle>Clinical Profile</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <div className="text-sm font-medium text-muted-foreground">Diagnosis</div>
                    <div className="text-lg font-semibold">{patient.diagnosis}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-muted-foreground">Attending Physician</div>
                    <div className="text-lg font-semibold">{patient.doctor}</div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <div className="text-sm font-medium text-muted-foreground">Demographics</div>
                    <div className="text-lg font-semibold">{patient.age} years • {patient.gender}</div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-muted-foreground">Overall Adherence Rate</div>
                    <div className="text-lg font-semibold">{patient.adherenceRate?.toFixed(1) || 0}%</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="medications" className="space-y-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Prescribed Medications</h2>
              <MedicationFormModal patientId={patientId} />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {medications?.map(med => (
                <Card key={med.id} className="border-primary/10 shadow-sm">
                  <CardContent className="p-5 flex gap-4">
                    <div className="h-10 w-10 shrink-0 bg-primary/10 text-primary rounded-full flex items-center justify-center">
                      <Pill className="h-5 w-5" />
                    </div>
                    <div className="flex-1 space-y-2">
                      <div>
                        <h3 className="font-bold text-lg leading-tight">{med.drug}</h3>
                        <p className="text-sm text-muted-foreground">{med.dose} • {med.frequency}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2">
                        {med.timeSlots.map((time, i) => (
                          <Badge key={i} variant="secondary" className="flex items-center gap-1 bg-muted">
                            <Clock className="h-3 w-3" /> {time}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {(!medications || medications.length === 0) && (
                <div className="col-span-2 text-center py-12 text-muted-foreground border rounded-lg bg-muted/20">
                  No active prescriptions. Add a medication.
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="adherence" className="space-y-4">
            <Card className="border-primary/10">
              <CardHeader>
                <CardTitle>30-Day Adherence History</CardTitle>
                <CardDescription>Daily breakdown of taken, missed, and pending doses</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[400px] w-full mt-4">
                  {stats?.dailyBreakdown && stats.dailyBreakdown.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.dailyBreakdown} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                        <XAxis 
                          dataKey="date" 
                          tickFormatter={(val) => {
                            try { return format(parseISO(val), 'MMM d'); } catch { return val; }
                          }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis axisLine={false} tickLine={false} />
                        <Tooltip />
                        <Legend wrapperStyle={{ paddingTop: '20px' }} />
                        <Bar dataKey="taken" name="Taken" stackId="a" fill="#16a34a" radius={[0, 0, 4, 4]} />
                        <Bar dataKey="missed" name="Missed" stackId="a" fill="#dc2626" />
                        <Bar dataKey="pending" name="Pending" stackId="a" fill="#9ca3af" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      No adherence data available for this period.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

function MedicationFormModal({ patientId }: { patientId: number }) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createMedication = useCreateMedication();
  
  const [formData, setFormData] = useState({
    drug: "",
    dose: "",
    frequency: "Daily",
    timeSlots: "08:00"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const timeSlotsArray = formData.timeSlots.split(",").map(s => s.trim()).filter(Boolean);
    
    createMedication.mutate({ 
      data: { 
        patientId,
        drug: formData.drug,
        dose: formData.dose,
        frequency: formData.frequency,
        timeSlots: timeSlotsArray
      } 
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Medication prescribed." });
        queryClient.invalidateQueries({ queryKey: getListMedicationsQueryKey({ patientId }) });
        queryClient.invalidateQueries({ queryKey: getGetPatientQueryKey(patientId) });
        setOpen(false);
        setFormData({ drug: "", dose: "", frequency: "Daily", timeSlots: "08:00" });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to prescribe medication.", variant: "destructive" });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" /> Add Medication
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Prescribe Medication</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="drug">Drug Name</Label>
              <Input id="drug" value={formData.drug} onChange={e => setFormData(p => ({...p, drug: e.target.value}))} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dose">Dose (e.g., 50mg)</Label>
                <Input id="dose" value={formData.dose} onChange={e => setFormData(p => ({...p, dose: e.target.value}))} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="frequency">Frequency</Label>
                <Input id="frequency" value={formData.frequency} onChange={e => setFormData(p => ({...p, frequency: e.target.value}))} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="timeSlots">Time Slots (comma separated, 24h format)</Label>
              <Input id="timeSlots" placeholder="08:00, 20:00" value={formData.timeSlots} onChange={e => setFormData(p => ({...p, timeSlots: e.target.value}))} required />
              <p className="text-xs text-muted-foreground">E.g. 08:00 for 8 AM, 20:00 for 8 PM</p>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={createMedication.isPending}>
              {createMedication.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Prescribe
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
