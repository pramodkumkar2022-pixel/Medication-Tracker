import React, { useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useGetDashboardStats, useListPatients, useGetDashboardAlerts } from "@workspace/api-client-react";
import { Loader2, Activity, Users, AlertCircle, CheckCircle2, Search, Plus } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { format } from "date-fns";

export function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: patients, isLoading: patientsLoading } = useListPatients();
  const { data: alerts, isLoading: alertsLoading } = useGetDashboardAlerts();

  if (statsLoading || patientsLoading || alertsLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-[50vh]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  const getRiskBadge = (level: string | null | undefined, rate?: number | null) => {
    if (level === 'green' || (rate && rate >= 85)) return <Badge className="bg-green-600 hover:bg-green-700 border-none">Low Risk</Badge>;
    if (level === 'yellow' || (rate && rate >= 60)) return <Badge className="bg-yellow-500 hover:bg-yellow-600 border-none">Medium Risk</Badge>;
    return <Badge className="bg-red-600 hover:bg-red-700 border-none">High Risk</Badge>;
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Command Center</h1>
          <p className="text-muted-foreground mt-1">Overview of patient adherence and risk levels.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="shadow-sm border-primary/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Patients</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats?.totalPatients || 0}</div>
            </CardContent>
          </Card>
          
          <Card className="shadow-sm border-primary/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Overall Adherence</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats?.overallAdherenceRate?.toFixed(1) || 0}%</div>
              <Progress value={stats?.overallAdherenceRate || 0} className="h-2 mt-3" />
            </CardContent>
          </Card>

          <Card className="shadow-sm border-primary/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">High Risk</CardTitle>
              <AlertCircle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-destructive">{stats?.highRiskPatients || 0}</div>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-primary/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Doses Taken Today</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats?.dosesTakenToday || 0} / {stats?.totalDosesToday || 0}</div>
              <Progress 
                value={(stats?.totalDosesToday ? ((stats.dosesTakenToday || 0) / stats.totalDosesToday) * 100 : 0)} 
                className="h-2 mt-3 [&>div]:bg-green-600" 
              />
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">Recent Patients</h2>
            <Card className="shadow-sm border-primary/10">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Adherence</TableHead>
                    <TableHead>Risk Level</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patients?.slice(0, 5).map(patient => (
                    <TableRow key={patient.id}>
                      <TableCell>
                        <div className="font-medium">{patient.name}</div>
                        <div className="text-xs text-muted-foreground">ID: {patient.id}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="w-12 text-sm font-medium">{patient.adherenceRate?.toFixed(0) || 0}%</span>
                          <Progress value={patient.adherenceRate || 0} className="h-2 w-24" />
                        </div>
                      </TableCell>
                      <TableCell>{getRiskBadge(patient.riskLevel, patient.adherenceRate)}</TableCell>
                      <TableCell className="text-right">
                        <Link href={`/patients/${patient.id}`} className="text-sm font-medium text-primary hover:underline">
                          View Details
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!patients || patients.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        No patients found. Add a patient to get started.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">At-Risk Alerts</h2>
            <Card className="shadow-sm border-primary/10">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-destructive" />
                  Action Required
                </CardTitle>
                <CardDescription>Patients requiring immediate attention</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {alerts?.map((alert, i) => (
                  <div key={i} className="flex flex-col gap-2 p-3 rounded-lg border bg-muted/30">
                    <div className="flex justify-between items-start">
                      <Link href={`/patients/${alert.patientId}`} className="font-semibold hover:underline">
                        {alert.patientName}
                      </Link>
                      {getRiskBadge(alert.riskLevel)}
                    </div>
                    <p className="text-sm text-muted-foreground">{alert.message}</p>
                    <div className="text-xs font-medium mt-1">
                      Adherence: {alert.adherenceRate}% | Missed: {alert.missedDoses}
                    </div>
                  </div>
                ))}
                {(!alerts || alerts.length === 0) && (
                  <div className="text-center text-sm text-muted-foreground py-6">
                    No active alerts. All patients are stable.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
