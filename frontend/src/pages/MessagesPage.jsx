import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { ScrollArea } from "../components/ui/scroll-area";
import { ArrowLeft, Send, User } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

export default function MessagesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { token, user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Check if redirected from search page
  const toUserId = searchParams.get("to");
  const serviceId = searchParams.get("service");

  useEffect(() => {
    fetchConversations();
  }, []);

  useEffect(() => {
    if (toUserId && conversations.length > 0) {
      const existing = conversations.find(c => c.user_id === toUserId);
      if (existing) {
        setSelectedConversation(existing);
      } else {
        // Create new conversation entry
        setSelectedConversation({
          user_id: toUserId,
          user_name: "Instrutor",
          messages: [],
          unread_count: 0
        });
      }
    }
  }, [toUserId, conversations]);

  const fetchConversations = async () => {
    try {
      const response = await axios.get(`${API}/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConversations(response.data);
    } catch (error) {
      console.error("Error fetching messages:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !selectedConversation) return;

    setSending(true);
    try {
      await axios.post(
        `${API}/messages`,
        {
          receiver_id: selectedConversation.user_id,
          content: newMessage,
          service_id: serviceId || null
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setNewMessage("");
      fetchConversations();
      toast.success("Mensagem enviada!");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao enviar mensagem");
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("pt-BR");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col" data-testid="messages-page">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => selectedConversation ? setSelectedConversation(null) : navigate("/home")}
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-semibold text-lg">
            {selectedConversation ? selectedConversation.user_name : "Mensagens"}
          </h1>
        </div>
      </div>

      <div className="flex-1 max-w-4xl mx-auto w-full">
        {!selectedConversation ? (
          // Conversations List
          <div className="p-4 space-y-3">
            {loading ? (
              <div className="text-center py-12">Carregando...</div>
            ) : conversations.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <p className="text-slate-500">Nenhuma conversa ainda.</p>
                  <p className="text-sm text-slate-400 mt-2">
                    Busque um instrutor para iniciar uma conversa.
                  </p>
                  <Button className="mt-4" onClick={() => navigate("/search")}>
                    Buscar Instrutores
                  </Button>
                </CardContent>
              </Card>
            ) : (
              conversations.map((conv) => (
                <Card
                  key={conv.user_id}
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setSelectedConversation(conv)}
                  data-testid={`conversation-${conv.user_id}`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                        <User className="w-6 h-6 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-slate-900 truncate">
                            {conv.user_name}
                          </h3>
                          {conv.unread_count > 0 && (
                            <Badge className="bg-blue-500">{conv.unread_count}</Badge>
                          )}
                        </div>
                        {conv.messages[0] && (
                          <p className="text-sm text-slate-500 truncate">
                            {conv.messages[0].content}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        ) : (
          // Chat View
          <div className="flex flex-col h-[calc(100vh-73px)]">
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {selectedConversation.messages?.slice().reverse().map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender_id === user?.id ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                        msg.sender_id === user?.id
                          ? "bg-blue-600 text-white"
                          : "bg-white border"
                      }`}
                    >
                      <p className="text-sm">{msg.content}</p>
                      <p className={`text-xs mt-1 ${
                        msg.sender_id === user?.id ? "text-blue-200" : "text-slate-400"
                      }`}>
                        {formatTime(msg.created_at)}
                      </p>
                    </div>
                  </div>
                ))}

                {selectedConversation.messages?.length === 0 && (
                  <div className="text-center py-8 text-slate-500">
                    <p>Inicie a conversa enviando uma mensagem.</p>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Message Input */}
            <div className="p-4 bg-white border-t">
              <div className="flex gap-2">
                <Input
                  placeholder="Digite sua mensagem..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && handleSend()}
                  className="flex-1 h-12"
                  data-testid="message-input"
                />
                <Button
                  className="h-12 px-6"
                  onClick={handleSend}
                  disabled={sending || !newMessage.trim()}
                  data-testid="send-message-btn"
                >
                  <Send className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
