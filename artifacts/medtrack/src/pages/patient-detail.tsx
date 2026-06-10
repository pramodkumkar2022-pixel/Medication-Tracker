import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useParams, Link, useLocation } from "wouter";
import { 
  useGetPatient, 
  useListMedications, 
  useFetchAdherenceStats,
  useCreateMedication,
  useDeletePatient,
  getGetPatientQueryKey,
  getListMedicationsQueryKey,
  getFetchAdherenceStatsQueryKey,
  getListPatientsQueryKey,
  useGetMedicalRecord,
  useListSymptomLogs,
  useUpsertMedicalRecord,
  getGetMedicalRecordQueryKey,
  getListSymptomLogsQueryKey,
  useListDocuments,
  useSaveDocument,
  getListDocumentsQueryKey,
  useListVitals,
  useRecordVitals,
  useListSoapNotes,
  useCreateSoapNote,
  getListVitalsQueryKey,
  getListSoapNotesQueryKey
} from "@workspace/api-client-react";
import { Loader2, ArrowLeft, Plus, Pill, Clock, Trash2, Calendar, Save, AlertTriangle, FileText, Image as ImageIcon, File as FileIcon, Upload, Stethoscope, ClipboardList, TrendingUp, TrendingDown, Pencil, ChevronDown, ChevronUp, UserCircle } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { ObjectUploader } from "@workspace/object-storage-web";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Line } from 'recharts';
import { format, parseISO } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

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
    if (level === 'green' || (rate && rate >= 85)) return <Badge className="bg-green-600 hover:bg-green-700 border-none text-white">Low Risk</Badge>;
    if (level === 'yellow' || (rate && rate >= 60)) return <Badge className="bg-yellow-500 hover:bg-yellow-600 border-none text-white">Medium Risk</Badge>;
    return <Badge className="bg-red-600 hover:bg-red-700 border-none text-white">High Risk</Badge>;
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
          <TabsList className="flex w-full mb-6 bg-muted/50 p-1 h-auto gap-1">
            <TabsTrigger value="profile" className="flex-1">Profile</TabsTrigger>
            <TabsTrigger value="medications" className="flex-1">Medications</TabsTrigger>
            <TabsTrigger value="adherence" className="flex-1">Adherence</TabsTrigger>
            <TabsTrigger value="history" className="flex-1 whitespace-nowrap">Medical History</TabsTrigger>
            <TabsTrigger value="clinical" className="flex-1">Clinical</TabsTrigger>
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

          <TabsContent value="history" className="space-y-6">
            <MedicalHistorySection patientId={patientId} />
            <PatientDocumentsSection patientId={patientId} />
            <SymptomLogFeed patientId={patientId} />
          </TabsContent>

          <TabsContent value="clinical" className="space-y-6">
            <VitalsSection patientId={patientId} />
            <CorrelationChart patientId={patientId} />
            <SoapNotesSection patientId={patientId} />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
}

function MedicalHistorySection({ patientId }: { patientId: number }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const upsertRecord = useUpsertMedicalRecord();

  const { data: record, isLoading } = useGetMedicalRecord(patientId, {
    query: { enabled: !!patientId, queryKey: getGetMedicalRecordQueryKey(patientId) }
  });

  const [formData, setFormData] = useState({
    allergies: "",
    pastDiagnoses: "",
    currentMedications: "",
    surgicalHistory: "",
    familyHistory: "",
    doctorNotes: ""
  });

  useEffect(() => {
    if (record) {
      setFormData({
        allergies: record.allergies || "",
        pastDiagnoses: record.pastDiagnoses || "",
        currentMedications: record.currentMedications || "",
        surgicalHistory: record.surgicalHistory || "",
        familyHistory: record.familyHistory || "",
        doctorNotes: record.doctorNotes || ""
      });
    }
  }, [record]);

  const handleSave = () => {
    upsertRecord.mutate({
      patientId,
      data: {
        ...formData,
        lastEditedBy: user?.name
      }
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Medical records updated." });
        queryClient.invalidateQueries({ queryKey: getGetMedicalRecordQueryKey(patientId) });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to update medical records.", variant: "destructive" });
      }
    });
  };

  if (isLoading) {
    return <div className="p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></div>;
  }

  return (
    <Card className="border-primary/20">
      <CardHeader className="bg-primary/5 pb-4">
        <CardTitle className="flex items-center gap-2">
          Doctor Records
          <Badge variant="outline" className="ml-2 bg-background">Edit Only</Badge>
        </CardTitle>
        <CardDescription>Comprehensive clinical history and notes.</CardDescription>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Allergies (Drugs, Foods, Environmental)</Label>
            <Textarea 
              value={formData.allergies} 
              onChange={e => setFormData(p => ({ ...p, allergies: e.target.value }))}
              placeholder="E.g., Penicillin, Peanuts..."
              className="resize-none"
            />
          </div>
          <div className="space-y-2">
            <Label>Past Diagnoses</Label>
            <Textarea 
              value={formData.pastDiagnoses} 
              onChange={e => setFormData(p => ({ ...p, pastDiagnoses: e.target.value }))}
              placeholder="Previous medical conditions..."
              className="resize-none"
            />
          </div>
          <div className="space-y-2">
            <Label>Current Medications (Non-MedTrack)</Label>
            <Textarea 
              value={formData.currentMedications} 
              onChange={e => setFormData(p => ({ ...p, currentMedications: e.target.value }))}
              placeholder="Over-the-counter or other prescriptions..."
              className="resize-none"
            />
          </div>
          <div className="space-y-2">
            <Label>Surgical History</Label>
            <Textarea 
              value={formData.surgicalHistory} 
              onChange={e => setFormData(p => ({ ...p, surgicalHistory: e.target.value }))}
              placeholder="Past surgeries and dates..."
              className="resize-none"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Family History</Label>
            <Textarea 
              value={formData.familyHistory} 
              onChange={e => setFormData(p => ({ ...p, familyHistory: e.target.value }))}
              placeholder="Relevant genetic or familial conditions..."
              className="resize-none"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Clinical Notes</Label>
            <Textarea 
              value={formData.doctorNotes} 
              onChange={e => setFormData(p => ({ ...p, doctorNotes: e.target.value }))}
              placeholder="Private observations..."
              className="min-h-[100px]"
            />
          </div>
        </div>
        <div className="pt-4 flex justify-between items-center">
          <div>
            {(record as any)?.lastEditedBy && record?.updatedAt && (
              <p className="text-xs text-muted-foreground italic flex items-center gap-1">
                <Pencil className="h-3 w-3" />
                Last edited by {(record as any).lastEditedBy} on {new Date(record.updatedAt).toLocaleString()}
              </p>
            )}
          </div>
          <Button onClick={handleSave} disabled={upsertRecord.isPending} className="gap-2">
            {upsertRecord.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Records
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function SymptomLogFeed({ patientId }: { patientId: number }) {
  const { data: logs, isLoading } = useListSymptomLogs(patientId, {
    query: { enabled: !!patientId, queryKey: getListSymptomLogsQueryKey(patientId) }
  });

  if (isLoading) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Patient History Feed</CardTitle>
        <CardDescription>Symptom reports submitted by the patient.</CardDescription>
      </CardHeader>
      <CardContent>
        {(!logs || logs.length === 0) ? (
          <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/10">
            No symptoms reported yet.
          </div>
        ) : (
          <div className="space-y-4">
            {logs.map(log => (
              <div key={log.id} className="p-4 border rounded-lg bg-card flex flex-col gap-3">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <div className="font-semibold">{new Date(log.createdAt).toLocaleString()}</div>
                    <div className="text-sm mt-1">{log.symptoms}</div>
                  </div>
                  <Badge className={`shrink-0 ${
                    log.severity <= 2 ? 'bg-green-600 hover:bg-green-700' : 
                    log.severity === 3 ? 'bg-yellow-500 hover:bg-yellow-600 text-yellow-950' : 
                    'bg-red-600 hover:bg-red-700'
                  }`}>
                    Severity: {log.severity}/5
                  </Badge>
                </div>
                
                {log.notes && (
                  <div className="text-sm text-muted-foreground bg-muted/30 p-2 rounded">
                    <strong>Notes:</strong> {log.notes}
                  </div>
                )}
                
                {log.flaggedConditions && log.flaggedConditions.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {log.flaggedConditions.map((cond, i) => (
                      <Badge key={i} variant="outline" className="bg-orange-50 border-orange-200 text-orange-800 dark:bg-orange-950/30 dark:border-orange-900 dark:text-orange-300">
                        <AlertTriangle className="h-3 w-3 mr-1" /> {cond}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PatientDocumentsSection({ patientId }: { patientId: number }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const saveDoc = useSaveDocument();
  
  const { data: documents, isLoading } = useListDocuments(patientId, {
    params: { context: "history" },
    query: { enabled: !!patientId, queryKey: getListDocumentsQueryKey(patientId, { context: "history" }) }
  });

  const objectPathMapRef = useRef<Record<string, string>>({});

  return (
    <Card className="border-primary/20">
      <CardHeader className="bg-primary/5 pb-4 flex flex-row items-center justify-between">
        <div>
          <CardTitle>Patient Documents</CardTitle>
          <CardDescription>X-rays, lab results, rash photos, scan reports</CardDescription>
        </div>
        <ObjectUploader
          maxNumberOfFiles={5}
          maxFileSize={20971520}
          onGetUploadParameters={async (file) => {
            const res = await fetch("/api/storage/uploads/request-url", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "application/octet-stream" }),
            });
            const { uploadURL, objectPath } = await res.json();
            objectPathMapRef.current[file.name] = objectPath;
            return { method: "PUT", url: uploadURL, headers: { "Content-Type": file.type || "application/octet-stream" } };
          }}
          onComplete={(result) => {
            result.successful?.forEach(f => {
              const op = objectPathMapRef.current[f.name];
              if (op && user) {
                saveDoc.mutate({
                  patientId,
                  data: {
                    patientId,
                    context: "history",
                    fileName: f.name,
                    contentType: f.type || "application/octet-stream",
                    objectPath: op,
                    uploadedBy: user.name
                  }
                }, {
                  onSuccess: () => {
                    queryClient.invalidateQueries({ queryKey: getListDocumentsQueryKey(patientId, { context: "history" }) });
                  }
                });
              }
            });
          }}
          buttonClassName="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 h-10 px-4 py-2 gap-2"
        >
          <Upload className="h-4 w-4" /> Upload Documents
        </ObjectUploader>
      </CardHeader>
      <CardContent className="p-6">
        {saveDoc.isPending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
            <Loader2 className="h-4 w-4 animate-spin" /> Saving document metadata...
          </div>
        )}
        
        {isLoading ? (
          <div className="py-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></div>
        ) : !documents || documents.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/10">
            No documents uploaded yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {documents.map((doc) => {
              const isImage = doc.contentType.startsWith("image/");
              const isPdf = doc.contentType === "application/pdf";
              const fileUrl = "/api/storage" + doc.objectPath;
              const date = new Date(doc.createdAt).toLocaleDateString();
              
              return (
                <div key={doc.id} className="border rounded-lg overflow-hidden bg-card shadow-sm flex flex-col">
                  {isImage ? (
                    <img 
                      src={fileUrl} 
                      alt={doc.fileName}
                      className="w-full h-24 object-cover cursor-pointer hover:opacity-90 transition-opacity" 
                      onClick={() => window.open(fileUrl, "_blank")}
                    />
                  ) : (
                    <div 
                      className="w-full h-24 bg-muted/30 flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors text-muted-foreground"
                      onClick={() => window.open(fileUrl, "_blank")}
                    >
                      {isPdf ? <FileText className="h-8 w-8 mb-2" /> : <FileIcon className="h-8 w-8 mb-2" />}
                      <span className="text-xs max-w-[90%] truncate">{doc.fileName}</span>
                    </div>
                  )}
                  <div className="p-3 bg-card text-xs flex-1 border-t">
                    <div className="font-medium truncate" title={doc.fileName}>{doc.fileName}</div>
                    <div className="text-muted-foreground mt-1 flex justify-between">
                      <span className="truncate mr-2">By {doc.uploadedBy}</span>
                      <span className="shrink-0">{date}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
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
