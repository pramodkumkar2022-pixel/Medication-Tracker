import React, { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card } from "@/components/ui/card";
import { useListPatients, useCreatePatient, getListPatientsQueryKey, useListDocuments, useSaveDocument, getListDocumentsQueryKey } from "@workspace/api-client-react";
import { Loader2, Plus, Search, UserCircle, Paperclip } from "lucide-react";
import { useUpload } from "@workspace/object-storage-web";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export function Patients() {
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { data: patients, isLoading } = useListPatients();
  
  const filteredPatients = patients?.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.diagnosis.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRiskBadge = (level: string | null | undefined, rate?: number | null) => {
    if (level === 'green' || (rate && rate >= 85)) return <Badge className="bg-green-600 hover:bg-green-700 border-none">Low Risk</Badge>;
    if (level === 'yellow' || (rate && rate >= 60)) return <Badge className="bg-yellow-500 hover:bg-yellow-600 border-none">Medium Risk</Badge>;
    return <Badge className="bg-red-600 hover:bg-red-700 border-none">High Risk</Badge>;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Patients Directory</h1>
            <p className="text-muted-foreground mt-1">Manage and monitor your patient cohort.</p>
          </div>
          
          <PatientFormModal open={isAddOpen} onOpenChange={setIsAddOpen} />
        </div>

        <Card className="shadow-sm border-primary/10 overflow-hidden flex flex-col">
          <div className="p-4 border-b flex items-center bg-muted/10">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Search patients..." 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          
          {isLoading ? (
            <div className="flex justify-center items-center p-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient Name</TableHead>
                  <TableHead>Age / Gender</TableHead>
                  <TableHead>Diagnosis</TableHead>
                  <TableHead>Adherence Rate</TableHead>
                  <TableHead>Risk Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPatients?.map(patient => (
                  <TableRow key={patient.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                          <UserCircle className="h-5 w-5" />
                        </div>
                        <div className="font-semibold">{patient.name}</div>
                      </div>
                    </TableCell>
                    <TableCell>{patient.age} / {patient.gender}</TableCell>
                    <TableCell className="text-muted-foreground">{patient.diagnosis}</TableCell>
                    <TableCell>
                      <span className="font-medium">{patient.adherenceRate?.toFixed(1) || 0}%</span>
                    </TableCell>
                    <TableCell>{getRiskBadge(patient.riskLevel, patient.adherenceRate)}</TableCell>
                    <TableCell className="text-right flex items-center justify-end gap-2">
                      <DocumentCountBadge patientId={patient.id} />
                      <Link href={`/patients/${patient.id}`} className="text-sm font-medium text-primary hover:underline">
                        View Profile
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredPatients?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      No patients found matching your search.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}

function DocumentCountBadge({ patientId }: { patientId: number }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const saveDoc = useSaveDocument();
  
  const { data: documents } = useListDocuments(patientId, {
    params: { context: "patient-card" },
    query: { enabled: !!patientId, queryKey: getListDocumentsQueryKey(patientId, { context: "patient-card" }) }
  });

  const { uploadFile, isUploading } = useUpload({
    onSuccess: (r) => {
      if (user) {
        saveDoc.mutate({
          patientId,
          data: {
            patientId,
            context: "patient-card",
            fileName: r.metadata.name,
            contentType: r.metadata.contentType,
            objectPath: r.objectPath,
            uploadedBy: user.name
          }
        }, {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListDocumentsQueryKey(patientId, { context: "patient-card" }) });
          }
        });
      }
    }
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadFile(file);
    }
    e.target.value = '';
  };

  const count = documents?.length || 0;

  return (
    <div className="flex items-center gap-1">
      {count > 0 && (
        <Badge className="bg-teal-100 text-teal-800 hover:bg-teal-200 border-none flex items-center gap-1">
          <Paperclip className="h-3 w-3" /> {count}
        </Badge>
      )}
      <div className="relative">
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full cursor-pointer relative overflow-hidden" disabled={isUploading || saveDoc.isPending}>
          {isUploading || saveDoc.isPending ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Paperclip className="h-4 w-4 text-muted-foreground hover:text-primary" />}
          <input 
            type="file" 
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full" 
            title="Upload Document"
            onChange={handleFileChange} 
            disabled={isUploading || saveDoc.isPending} 
          />
        </Button>
      </div>
    </div>
  );
}

function PatientFormModal({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createPatient = useCreatePatient();
  
  const [formData, setFormData] = useState({
    name: "",
    age: "",
    gender: "",
    diagnosis: "",
    doctor: "Dr. Smith", // Default
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createPatient.mutate({ 
      data: { 
        name: formData.name, 
        age: parseInt(formData.age, 10), 
        gender: formData.gender, 
        diagnosis: formData.diagnosis, 
        doctor: formData.doctor 
      } 
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Patient added successfully." });
        queryClient.invalidateQueries({ queryKey: getListPatientsQueryKey() });
        onOpenChange(false);
        setFormData({ name: "", age: "", gender: "", diagnosis: "", doctor: "Dr. Smith" });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to add patient.", variant: "destructive" });
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" /> Add Patient
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add New Patient</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input id="name" value={formData.name} onChange={e => setFormData(p => ({...p, name: e.target.value}))} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="age">Age</Label>
                <Input id="age" type="number" min="1" value={formData.age} onChange={e => setFormData(p => ({...p, age: e.target.value}))} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="gender">Gender</Label>
                <Select value={formData.gender} onValueChange={v => setFormData(p => ({...p, gender: v}))} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Male">Male</SelectItem>
                    <SelectItem value="Female">Female</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="diagnosis">Diagnosis</Label>
              <Input id="diagnosis" value={formData.diagnosis} onChange={e => setFormData(p => ({...p, diagnosis: e.target.value}))} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doctor">Attending Doctor</Label>
              <Input id="doctor" value={formData.doctor} onChange={e => setFormData(p => ({...p, doctor: e.target.value}))} required />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={createPatient.isPending}>
              {createPatient.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Patient
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
