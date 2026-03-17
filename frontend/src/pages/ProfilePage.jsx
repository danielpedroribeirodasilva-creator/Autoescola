import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Label } from "../components/ui/label";
import { Switch } from "../components/ui/switch";
import { ArrowLeft, User, Clock, Phone, MessageCircle, LogOut } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { token, user, logout, refreshUser } = useAuth();
  const [updating, setUpdating] = useState(false);
  const [contactPref, setContactPref] = useState(user?.contact_preference || "internal");

  const handleContactPrefChange = async (useWhatsapp) => {
    const newPref = useWhatsapp ? "whatsapp" : "internal";
    setContactPref(newPref);
    setUpdating(true);

    try {
      await axios.put(
        `${API}/settings/contact-preference`,
        { preference: newPref },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await refreshUser();
      toast.success("Preferência de contato atualizada!");
    } catch (error) {
      toast.error("Erro ao atualizar preferência");
      setContactPref(contactPref);
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const getRoleName = (role) => {
    const roles = {
      admin: "Dono Admin",
      sub_admin: "Sub-Dono",
      premium: "Instrutor Premium",
      instructor: "Instrutor",
      client: "Cliente"
    };
    return roles[role] || role;
  };

  const getRoleBadgeColor = (role) => {
    const colors = {
      admin: "bg-red-500",
      sub_admin: "bg-orange-500",
      premium: "bg-blue-500",
      instructor: "bg-emerald-500",
      client: "bg-slate-500"
    };
    return colors[role] || "bg-slate-500";
  };

  const isInstructor = ["instructor", "premium", "admin", "sub_admin"].includes(user?.role);

  return (
    <div className="min-h-screen bg-slate-50" data-testid="profile-page">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/home")}
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-semibold text-lg">Meu Perfil</h1>
        </div>
      </div>

      <div className="max-w-lg mx-auto p-4 space-y-4">
        {/* User Info */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                <User className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">{user?.name}</h2>
                <p className="text-slate-500">{user?.email}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between py-2 border-b">
                <span className="text-slate-600">Cargo</span>
                <Badge className={`${getRoleBadgeColor(user?.role)} text-white`}>
                  {getRoleName(user?.role)}
                </Badge>
              </div>

              <div className="flex items-center justify-between py-2 border-b">
                <span className="text-slate-600">Telefone</span>
                <span className="font-medium">{user?.phone}</span>
              </div>

              <div className="flex items-center justify-between py-2 border-b">
                <span className="text-slate-600">Cidade</span>
                <span className="font-medium">{user?.city} - {user?.state}</span>
              </div>

              {user?.remaining_days !== null && user?.remaining_days !== undefined && (
                <div className="flex items-center justify-between py-2 border-b">
                  <span className="text-slate-600">Assinatura</span>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span className="font-medium">{user?.remaining_days} dias restantes</span>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Contact Preference (Only for Instructors) */}
        {isInstructor && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Preferência de Contato</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {contactPref === "whatsapp" ? (
                    <Phone className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <MessageCircle className="w-5 h-5 text-blue-600" />
                  )}
                  <div>
                    <p className="font-medium">
                      {contactPref === "whatsapp" ? "WhatsApp" : "Mensagem no App"}
                    </p>
                    <p className="text-sm text-slate-500">
                      {contactPref === "whatsapp"
                        ? "Clientes entrarão em contato via WhatsApp"
                        : "Clientes enviarão mensagens pelo app"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={contactPref === "whatsapp"}
                  onCheckedChange={handleContactPrefChange}
                  disabled={updating}
                  data-testid="contact-pref-switch"
                />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Subscription */}
        {user?.role === "client" && (
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="p-6">
              <h3 className="font-semibold text-blue-900 mb-2">Seja um Instrutor!</h3>
              <p className="text-sm text-blue-700 mb-4">
                Assine um plano e comece a oferecer seus serviços.
              </p>
              <Button onClick={() => navigate("/plans")}>
                Ver Planos
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Renew Subscription */}
        {user?.remaining_days !== null && user?.remaining_days <= 7 && user?.remaining_days > 0 && (
          <Card className="border-yellow-200 bg-yellow-50">
            <CardContent className="p-6">
              <h3 className="font-semibold text-yellow-900 mb-2">Renove sua Assinatura</h3>
              <p className="text-sm text-yellow-700 mb-4">
                Sua assinatura expira em {user.remaining_days} dias.
              </p>
              <Button className="bg-yellow-600 hover:bg-yellow-700" onClick={() => navigate("/plans")}>
                Renovar Agora
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Logout */}
        <Button
          variant="outline"
          className="w-full h-12 text-red-600 border-red-200 hover:bg-red-50"
          onClick={handleLogout}
          data-testid="logout-btn"
        >
          <LogOut className="w-5 h-5 mr-2" />
          Sair da Conta
        </Button>
      </div>
    </div>
  );
}
