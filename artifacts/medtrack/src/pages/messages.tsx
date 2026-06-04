import React, { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useParams } from "wouter";
import { 
  useListMessages,
  useSendMessage,
  useMarkMessagesRead,
  getListMessagesQueryKey,
  useListPatients,
  getGetUnreadCountsQueryKey
} from "@workspace/api-client-react";
import { useAuth } from "@/context/auth-context";
import { Loader2, Send } from "lucide-react";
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

  const { data: patients } = useListPatients();
  const patient = patients?.find(p => p.id === patientId);

  const sendMessage = useSendMessage();
  const markRead = useMarkMessagesRead();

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
            {patient ? `Chat with ${patient.name}` : "Loading..."}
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
                        {msg.content}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="p-4 border-t bg-muted/20">
            <form onSubmit={handleSend} className="flex gap-2">
              <Input 
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-background"
              />
              <Button type="submit" disabled={!content.trim() || sendMessage.isPending}>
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
