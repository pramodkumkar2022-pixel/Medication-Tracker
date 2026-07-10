import React, { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useParams } from "wouter";
import { 
  useListMessages,
  useSendMessage,
  useMarkMessagesRead,
  getListMessagesQueryKey,
  useListPatients,
  useListDoctors,
  getListDoctorsQueryKey,
  getGetUnreadCountsQueryKey
} from "@workspace/api-client-react";
import { useAuth } from "@/context/auth-context";
import { Loader2, Send, Paperclip, FileText, Image as ImageIcon, Download } from "lucide-react";
import { useUpload } from "@workspace/object-storage-web";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";

export function Messages() {
  const { id } = useParams<{ id: string }>();
  const patientId = parseInt(id || "0", 10);
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const [content, setContent] = useState("");

  const { data: messages, isLoading } = useListMessages(patientId, {
    query: { enabled: !!patientId, queryKey: getListMessagesQueryKey(patientId) }
  });

  const isDoctor = user?.role === "doctor";
  const { data: patients } = useListPatients();
  const patient = patients?.find(p => p.id === patientId);
  const { data: doctors } = useListDoctors({ query: { enabled: !isDoctor, queryKey: getListDoctorsQueryKey() } });
  const doctorName = doctors?.[0]?.name ?? "Your Doctor";

  const sendMessage = useSendMessage();
  const markRead = useMarkMessagesRead();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadFile, isUploading } = useUpload({
    onSuccess: (r) => {
      if (user) {
        const attachmentContent = `[file:${r.metadata.name}|${r.objectPath}]`;
        sendMessage.mutate({
          patientId,
          data: {
            patientId,
            senderRole: user.role,
            senderName: user.name,
            content: attachmentContent
          }
        }, {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(patientId) });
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
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (patientId) {
      markRead.mutate({ patientId }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetUnreadCountsQueryKey() });
        }
      });
    }
  }, [patientId, messages?.length]); // trigger when length changes

  useEffect(() => {
    if (scrollRef.current) {
      const scrollContainer = scrollRef.current;
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    }
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !user) return;

    sendMessage.mutate({
      patientId,
      data: {
        patientId,
        senderRole: user.role,
        senderName: user.name,
        content: content.trim()
      }
    }, {
      onSuccess: () => {
        setContent("");
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(patientId) });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to send message", variant: "destructive" });
      }
    });
  };

  return (
    <AppLayout>
      <div className="flex flex-col h-[calc(100vh-8rem)]">
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Messages</h1>
          <p className="text-muted-foreground mt-1">
            {isDoctor
              ? (patient ? `Chat with ${patient.name}` : "Loading...")
              : `Chat with ${doctorName}`}
          </p>
        </div>

        <Card className="flex-1 flex flex-col overflow-hidden border-primary/10">
          <div className="flex-1 overflow-y-auto p-4" ref={scrollRef}>
            {isLoading ? (
              <div className="flex justify-center items-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : !messages || messages.length === 0 ? (
              <div className="flex justify-center items-center h-full text-muted-foreground">
                No messages yet.
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg) => {
                  const isOwn = msg.senderRole === user?.role;
                  const fileMatch = msg.content.match(/^\[file:(.+)\|(.+)\]$/);
                  
                  let contentRender = null;
                  if (fileMatch) {
                    const fileName = fileMatch[1];
                    const objectPath = fileMatch[2];
                    const isImage = fileName.match(/\.(jpg|jpeg|png|gif|webp)$/i);
                    const fileUrl = "/api/storage" + objectPath;
                    
                    contentRender = (
                      <div className="mt-1 flex flex-col gap-1">
                        {isImage ? (
                          <img 
                            src={fileUrl} 
                            alt={fileName} 
                            className="max-w-[200px] max-h-[200px] object-cover rounded-md cursor-pointer border border-primary/20"
                            onClick={() => window.open(fileUrl, "_blank")}
                          />
                        ) : (
                          <a 
                            href={fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className={`flex items-center gap-2 p-3 rounded-md border ${
                              isOwn ? "bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground" : "bg-background border-border text-foreground hover:bg-muted/80"
                            } transition-colors`}
                          >
                            <FileText className="h-6 w-6 shrink-0" />
                            <span className="text-sm font-medium truncate max-w-[150px]">{fileName}</span>
                            <Download className="h-4 w-4 shrink-0 ml-1 opacity-70" />
                          </a>
                        )}
                      </div>
                    );
                  } else {
                    contentRender = msg.content;
                  }

                  return (
                    <div key={msg.id} className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
                      <div className={`text-xs text-muted-foreground mb-1 mx-1`}>
                        {msg.senderName} • {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                        isOwn 
                          ? "bg-primary text-primary-foreground rounded-br-none" 
                          : "bg-muted text-foreground rounded-bl-none"
                      }`}>
                        {contentRender}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-4 border-t bg-muted/20">
            <form onSubmit={handleSend} className="flex gap-2 items-center">
              <div className="relative">
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="icon" 
                  className="h-10 w-10 shrink-0 text-muted-foreground hover:text-primary relative overflow-hidden"
                  disabled={isUploading}
                >
                  {isUploading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <Paperclip className="h-5 w-5" />}
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                    onChange={handleFileChange}
                    accept="image/*,application/pdf"
                    disabled={isUploading}
                    title="Attach File"
                  />
                </Button>
              </div>
              <Input 
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-background"
                disabled={isUploading}
              />
              <Button type="submit" disabled={!content.trim() || sendMessage.isPending || isUploading}>
                {sendMessage.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span className="sr-only">Send</span>
              </Button>
            </form>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
