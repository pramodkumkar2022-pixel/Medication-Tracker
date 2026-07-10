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
  
  const { data: documents, isLoading } = useListDocuments(patientId, { context: "history" }, {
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

function VitalsSection({ patientId }: { patientId: number }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const recordVitals = useRecordVitals();
  const [expanded, setExpanded] = useState<number | null>(null);

  const { data: vitals, isLoading } = useListVitals(patientId, {
    query: { enabled: !!patientId, queryKey: getListVitalsQueryKey(patientId) }
  });

  const emptyForm = {
    bpSystolic: "", bpDiastolic: "", heartRate: "", spo2: "",
    temperature: "", weight: "", bloodGlucose: "", respiratoryRate: "", clinicalFindings: ""
  };
  const [form, setForm] = useState(emptyForm);

  const handleChange = (field: keyof typeof emptyForm, value: string) => {
    setForm(p => ({ ...p, [field]: value }));
  };

  const handleSubmit = () => {
    if (!user) return;
    const toNum = (v: string) => (v.trim() === "" ? undefined : Number(v));
    recordVitals.mutate({
      patientId,
      data: {
        recordedBy: user.name,
        bpSystolic: toNum(form.bpSystolic),
        bpDiastolic: toNum(form.bpDiastolic),
        heartRate: toNum(form.heartRate),
        spo2: toNum(form.spo2),
        temperature: toNum(form.temperature),
        weight: toNum(form.weight),
        bloodGlucose: toNum(form.bloodGlucose),
        respiratoryRate: toNum(form.respiratoryRate),
        clinicalFindings: form.clinicalFindings || undefined,
      }
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Vitals recorded." });
        queryClient.invalidateQueries({ queryKey: getListVitalsQueryKey(patientId) });
        setForm(emptyForm);
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to record vitals.", variant: "destructive" });
      }
    });
  };

  const fields: { key: keyof typeof emptyForm; label: string; placeholder: string; step?: string }[] = [
    { key: "bpSystolic", label: "BP Systolic (mmHg)", placeholder: "120" },
    { key: "bpDiastolic", label: "BP Diastolic (mmHg)", placeholder: "80" },
    { key: "heartRate", label: "Heart Rate (bpm)", placeholder: "72" },
    { key: "spo2", label: "SpO2 (%)", placeholder: "98" },
    { key: "temperature", label: "Temperature (°C)", placeholder: "36.6", step: "0.1" },
    { key: "weight", label: "Weight (kg)", placeholder: "70", step: "0.1" },
    { key: "bloodGlucose", label: "Blood Glucose (mg/dL)", placeholder: "95" },
    { key: "respiratoryRate", label: "Respiratory Rate (breaths/min)", placeholder: "16" },
  ];

  return (
    <Card className="border-primary/20">
      <CardHeader className="bg-primary/5 pb-4">
        <CardTitle>Record Vital Signs</CardTitle>
        <CardDescription>Recorded by {user?.name} — timestamped and attributed</CardDescription>
      </CardHeader>
      <CardContent className="p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {fields.map(f => (
            <div key={f.key} className="space-y-2">
              <Label>{f.label}</Label>
              <Input
                type="number"
                step={f.step}
                value={form[f.key]}
                onChange={e => handleChange(f.key, e.target.value)}
                placeholder={f.placeholder}
              />
            </div>
          ))}
        </div>
        <div className="space-y-2">
          <Label>Clinical Findings</Label>
          <Textarea
            value={form.clinicalFindings}
            onChange={e => handleChange("clinicalFindings", e.target.value)}
            placeholder="Heart sounds normal. Lung fields clear. No peripheral oedema. Abdomen soft, non-tender..."
            className="min-h-[80px]"
          />
        </div>
        <div className="flex justify-end">
          <Button onClick={handleSubmit} disabled={recordVitals.isPending} className="gap-2">
            {recordVitals.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stethoscope className="h-4 w-4" />}
            Record Vitals
          </Button>
        </div>

        <div className="pt-4">
          <h3 className="text-sm font-semibold mb-3">Vitals History</h3>
          {isLoading ? (
            <div className="py-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" /></div>
          ) : !vitals || vitals.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/10">No vitals recorded yet.</div>
          ) : (
            <div className="border rounded-lg overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date/Time</TableHead>
                    <TableHead>Recorded By</TableHead>
                    <TableHead>BP</TableHead>
                    <TableHead>HR</TableHead>
                    <TableHead>SpO2</TableHead>
                    <TableHead>Temp</TableHead>
                    <TableHead>Weight</TableHead>
                    <TableHead>BG</TableHead>
                    <TableHead>RR</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vitals.map(v => (
                    <React.Fragment key={v.id}>
                      <TableRow className="cursor-pointer" onClick={() => setExpanded(expanded === v.id ? null : v.id)}>
                        <TableCell className="whitespace-nowrap">{new Date(v.createdAt).toLocaleString()}</TableCell>
                        <TableCell>
                          <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400">
                            <UserCircle className="h-3.5 w-3.5" /> {v.recordedBy}
                          </span>
                        </TableCell>
                        <TableCell>{v.bpSystolic && v.bpDiastolic ? `${v.bpSystolic}/${v.bpDiastolic}` : "—"}</TableCell>
                        <TableCell>{v.heartRate ?? "—"}</TableCell>
                        <TableCell>{v.spo2 ?? "—"}</TableCell>
                        <TableCell>{v.temperature ?? "—"}</TableCell>
                        <TableCell>{v.weight ?? "—"}</TableCell>
                        <TableCell>{v.bloodGlucose ?? "—"}</TableCell>
                        <TableCell>{v.respiratoryRate ?? "—"}</TableCell>
                      </TableRow>
                      {expanded === v.id && v.clinicalFindings && (
                        <TableRow>
                          <TableCell colSpan={9} className="bg-muted/20 text-sm text-muted-foreground">
                            <strong>Clinical Findings:</strong> {v.clinicalFindings}
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

const VITAL_OPTIONS: { key: "bpSystolic" | "bpDiastolic" | "heartRate" | "bloodGlucose" | "spo2" | "weight"; label: string; unit: string }[] = [
  { key: "bpSystolic", label: "Systolic BP", unit: "mmHg" },
  { key: "bpDiastolic", label: "Diastolic BP", unit: "mmHg" },
  { key: "heartRate", label: "Heart Rate", unit: "bpm" },
  { key: "bloodGlucose", label: "Blood Glucose", unit: "mg/dL" },
  { key: "spo2", label: "SpO2", unit: "%" },
  { key: "weight", label: "Weight", unit: "kg" },
];

function CorrelationChart({ patientId }: { patientId: number }) {
  const [selectedVital, setSelectedVital] = useState<typeof VITAL_OPTIONS[number]["key"]>("bpSystolic");

  const { data: vitals } = useListVitals(patientId, {
    query: { enabled: !!patientId, queryKey: getListVitalsQueryKey(patientId) }
  });
  const { data: stats } = useFetchAdherenceStats(
    patientId,
    { days: 30 },
    { query: { enabled: !!patientId, queryKey: getFetchAdherenceStatsQueryKey(patientId, { days: 30 }) } }
  );

  const vitalMeta = VITAL_OPTIONS.find(v => v.key === selectedVital)!;

  const chartData = React.useMemo(() => {
    if (!stats?.dailyBreakdown) return [];
    const sortedVitals = [...(vitals ?? [])].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    return stats.dailyBreakdown.map(day => {
      const dayDate = day.date;
      const total = (day.taken ?? 0) + (day.missed ?? 0) + (day.pending ?? 0);
      const adherencePct = total > 0 ? Math.round(((day.taken ?? 0) / total) * 100) : 0;

      let matchValue: number | null = null;
      for (const v of sortedVitals) {
        const vDate = v.createdAt.slice(0, 10);
        if (vDate === dayDate) {
          const val = v[selectedVital];
          if (val !== null && val !== undefined) matchValue = val;
        }
      }

      return { date: dayDate, adherence: adherencePct, vital: matchValue };
    });
  }, [stats, vitals, selectedVital]);

  const insight = React.useMemo(() => {
    const withVitals = chartData.filter(d => d.vital !== null) as { date: string; adherence: number; vital: number }[];
    if (withVitals.length < 2) return null;

    const low = withVitals.filter(d => d.adherence < 70);
    const high = withVitals.filter(d => d.adherence >= 85);
    if (low.length === 0 || high.length === 0) return null;

    const avgLow = low.reduce((s, d) => s + d.vital, 0) / low.length;
    const avgHigh = high.reduce((s, d) => s + d.vital, 0) / high.length;
    const diff = Math.abs(avgLow - avgHigh);
    const improvingIsLower = selectedVital === "bpSystolic" || selectedVital === "bpDiastolic" || selectedVital === "bloodGlucose" || selectedVital === "heartRate";
    const betterAtHighAdherence = improvingIsLower ? avgHigh < avgLow : avgHigh > avgLow;

    return { avgLow: avgLow.toFixed(1), avgHigh: avgHigh.toFixed(1), diff: diff.toFixed(1), betterAtHighAdherence };
  }, [chartData, selectedVital]);

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-background to-background">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle>Clinical Correlation Intelligence</CardTitle>
            <CardDescription>How medication adherence is affecting this patient's health metrics</CardDescription>
          </div>
          <Select value={selectedVital} onValueChange={(v) => setSelectedVital(v as typeof selectedVital)}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VITAL_OPTIONS.map(v => (
                <SelectItem key={v.key} value={v.key}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[350px] w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(val) => { try { return format(parseISO(val), 'MMM d'); } catch { return val; } }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} label={{ value: 'Adherence %', angle: -90, position: 'insideLeft' }} domain={[0, 100]} />
                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} label={{ value: `${vitalMeta.label} (${vitalMeta.unit})`, angle: 90, position: 'insideRight' }} />
                <Tooltip />
                <Legend wrapperStyle={{ paddingTop: '10px' }} />
                <Bar yAxisId="left" dataKey="adherence" name="Adherence %" fill="var(--primary)" fillOpacity={0.6} radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" dataKey="vital" name={`${vitalMeta.label} (${vitalMeta.unit})`} stroke="#e11d48" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">No adherence data available for this period.</div>
          )}
        </div>

        <div className="mt-4 p-4 rounded-lg border bg-card">
          {!insight ? (
            <p className="text-sm text-muted-foreground">Record vitals to unlock clinical correlation insights.</p>
          ) : (
            <div className="flex items-start gap-3">
              {insight.betterAtHighAdherence ? (
                <TrendingUp className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
              ) : (
                <TrendingDown className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className={`text-sm font-medium ${insight.betterAtHighAdherence ? "text-green-700 dark:text-green-400" : "text-orange-700 dark:text-orange-400"}`}>
                  {insight.betterAtHighAdherence
                    ? "Medication is working — vitals improve with better adherence"
                    : "Clinical alert — vitals deteriorate when doses are missed"}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  When adherence drops below 70%: avg {vitalMeta.label.toLowerCase()} is {insight.avgLow} {vitalMeta.unit} vs {insight.avgHigh} {vitalMeta.unit} when adherence is 85%+ — a {insight.diff} {vitalMeta.unit} difference driven by missed doses.
                </p>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function SoapNotesSection({ patientId }: { patientId: number }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const createNote = useCreateSoapNote();
  const [formOpen, setFormOpen] = useState(false);

  const { data: notes, isLoading } = useListSoapNotes(patientId, {
    query: { enabled: !!patientId, queryKey: getListSoapNotesQueryKey(patientId) }
  });

  const emptyForm = { visitDate: format(new Date(), "yyyy-MM-dd"), subjective: "", objective: "", assessment: "", plan: "" };
  const [form, setForm] = useState(emptyForm);

  const handleSubmit = () => {
    if (!user) return;
    createNote.mutate({
      patientId,
      data: { doctorName: user.name, ...form }
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "SOAP note saved." });
        queryClient.invalidateQueries({ queryKey: getListSoapNotesQueryKey(patientId) });
        setForm(emptyForm);
        setFormOpen(false);
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to save SOAP note.", variant: "destructive" });
      }
    });
  };

  return (
    <Card className="border-primary/20">
      <CardHeader className="bg-primary/5 pb-4 flex flex-row items-center justify-between">
        <div>
          <CardTitle>SOAP Notes</CardTitle>
          <CardDescription>Structured encounter documentation</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => setFormOpen(o => !o)} className="gap-2">
          <ClipboardList className="h-4 w-4" /> New Note
          {formOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>
      </CardHeader>
      <Collapsible open={formOpen}>
        <CollapsibleContent>
          <CardContent className="p-6 space-y-4 border-b">
            <div className="space-y-2 max-w-xs">
              <Label>Visit Date</Label>
              <Input type="date" value={form.visitDate} onChange={e => setForm(p => ({ ...p, visitDate: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Subjective</Label>
                <Textarea value={form.subjective} onChange={e => setForm(p => ({ ...p, subjective: e.target.value }))} placeholder="What the patient reports — symptoms, complaints, history" className="min-h-[90px]" />
              </div>
              <div className="space-y-2">
                <Label>Objective</Label>
                <Textarea value={form.objective} onChange={e => setForm(p => ({ ...p, objective: e.target.value }))} placeholder="Measurable findings — vitals, exam results, tests" className="min-h-[90px]" />
              </div>
              <div className="space-y-2">
                <Label>Assessment</Label>
                <Textarea value={form.assessment} onChange={e => setForm(p => ({ ...p, assessment: e.target.value }))} placeholder="Clinical diagnosis and interpretation" className="min-h-[90px]" />
              </div>
              <div className="space-y-2">
                <Label>Plan</Label>
                <Textarea value={form.plan} onChange={e => setForm(p => ({ ...p, plan: e.target.value }))} placeholder="Treatment plan, medication changes, follow-up" className="min-h-[90px]" />
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleSubmit} disabled={createNote.isPending} className="gap-2">
                {createNote.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Note
              </Button>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>

      <CardContent className="p-6">
        {isLoading ? (
          <div className="py-8 text-center"><Loader2 className="h-5 w-5 animate-spin mx-auto text-primary" /></div>
        ) : !notes || notes.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border rounded-lg bg-muted/10">No SOAP notes documented yet.</div>
        ) : (
          <div className="space-y-4">
            {notes.map(note => (
              <div key={note.id} className="border rounded-lg overflow-hidden bg-card">
                <div className="px-4 py-3 border-b bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div className="font-semibold">{format(parseISO(note.visitDate), "MMMM d, yyyy")}</div>
                  <div className="text-xs text-teal-700 dark:text-teal-400 flex items-center gap-1">
                    <Stethoscope className="h-3.5 w-3.5" /> Documented by {note.doctorName} • {new Date(note.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="p-4 space-y-3 text-sm">
                  {note.subjective && (
                    <div className="border-l-4 pl-3" style={{ borderColor: "#3b82f6" }}>
                      <div className="font-semibold text-blue-700 dark:text-blue-400">S — Subjective</div>
                      <div className="text-muted-foreground mt-0.5">{note.subjective}</div>
                    </div>
                  )}
                  {note.objective && (
                    <div className="border-l-4 pl-3" style={{ borderColor: "#16a34a" }}>
                      <div className="font-semibold text-green-700 dark:text-green-400">O — Objective</div>
                      <div className="text-muted-foreground mt-0.5">{note.objective}</div>
                    </div>
                  )}
                  {note.assessment && (
                    <div className="border-l-4 pl-3" style={{ borderColor: "#f59e0b" }}>
                      <div className="font-semibold text-amber-700 dark:text-amber-400">A — Assessment</div>
                      <div className="text-muted-foreground mt-0.5">{note.assessment}</div>
                    </div>
                  )}
                  {note.plan && (
                    <div className="border-l-4 pl-3" style={{ borderColor: "#8b5cf6" }}>
                      <div className="font-semibold text-purple-700 dark:text-purple-400">P — Plan</div>
                      <div className="text-muted-foreground mt-0.5">{note.plan}</div>
                    </div>
                  )}
                </div>
              </div>
            ))}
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
