import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import {
  Search,
  Briefcase,
  MessageCircle,
  User,
  Crown,
  Clock,
  LogOut,
  Settings,
  CreditCard,
  Bell
} from "lucide-react";
import { useAuth } from "../App";

export default function HomePage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const isAdmin = ["admin", "sub_admin"].includes(user?.role);
  const isInstructor = ["instructor", "premium", "admin", "sub_admin"].includes(user?.role);
  const isPremium = user?.role === "premium";

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const getRoleBadge = () => {
    const roles = {
      admin: { label: "Dono Admin", color: "bg-red-500" },
      sub_admin: { label: "Sub-Dono", color: "bg-orange-500" },
      premium: { label: "Premium", color: "bg-blue-500" },
      instructor: { label: "Instrutor", color: "bg-emerald-500" },
      client: { label: "Cliente", color: "bg-slate-500" }
    };
    const role = roles[user?.role] || roles.client;
    return <Badge className={`${role.color} text-white`}>{role.label}</Badge>;
  };

  return (
    <div className="min-h-screen bg-slate-50" data-testid="home-page">
      {/* Header */}
      <div className="bg-white border-b shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-900 font-[Manrope]">
                CNH <span className="text-blue-600">FÁCIL</span>
              </h1>
            </div>
            <div className="flex items-center gap-3">
              {user?.unread_messages > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative"
                  onClick={() => navigate("/messages")}
                >
                  <Bell className="w-5 h-5" />
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {user.unread_messages}
                  </span>
                </Button>
              )}
              <Button variant="ghost" size="icon" onClick={() => navigate("/profile")}>
                <User className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="icon" onClick={handleLogout}>
                <LogOut className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4 space-y-6">
        {/* User Info Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Olá, {user?.name?.split(" ")[0]}!</h2>
                <p className="text-slate-500">{user?.email}</p>
                <div className="flex items-center gap-2 mt-2">
                  {getRoleBadge()}
                  {user?.remaining_days !== null && user?.remaining_days !== undefined && (
                    <div className="flex items-center gap-1 text-sm text-slate-500">
                      <Clock className="w-4 h-4" />
                      {user.remaining_days} dias restantes
                    </div>
                  )}
                </div>
              </div>
              {isPremium && (
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Crown className="w-6 h-6 text-blue-600" />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-4">
          {/* Busca de Instrutores - Todos podem ver */}
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate("/search")}
            data-testid="search-instructors-btn"
          >
            <CardContent className="p-6 text-center">
              <div className="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Search className="w-7 h-7 text-blue-600" />
              </div>
              <h3 className="font-semibold text-slate-900">Buscar Instrutores</h3>
              <p className="text-sm text-slate-500 mt-1">Encontre instrutores na sua cidade</p>
            </CardContent>
          </Card>

          {/* Meus Serviços - Apenas Instrutores */}
          {isInstructor ? (
            <Card
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => navigate("/services")}
              data-testid="my-services-btn"
            >
              <CardContent className="p-6 text-center">
                <div className="w-14 h-14 bg-emerald-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <Briefcase className="w-7 h-7 text-emerald-600" />
                </div>
                <h3 className="font-semibold text-slate-900">Meus Serviços</h3>
                <p className="text-sm text-slate-500 mt-1">Gerencie seus serviços</p>
              </CardContent>
            </Card>
          ) : (
            <Card
              className="cursor-pointer hover:shadow-md transition-shadow border-dashed"
              onClick={() => navigate("/plans")}
              data-testid="become-instructor-btn"
            >
              <CardContent className="p-6 text-center">
                <div className="w-14 h-14 bg-slate-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                  <Briefcase className="w-7 h-7 text-slate-400" />
                </div>
                <h3 className="font-semibold text-slate-900">Seja Instrutor</h3>
                <p className="text-sm text-slate-500 mt-1">Assine e comece a atender</p>
              </CardContent>
            </Card>
          )}

          {/* Mensagens */}
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate("/messages")}
            data-testid="messages-btn"
          >
            <CardContent className="p-6 text-center">
              <div className="w-14 h-14 bg-purple-100 rounded-xl flex items-center justify-center mx-auto mb-4 relative">
                <MessageCircle className="w-7 h-7 text-purple-600" />
                {user?.unread_messages > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {user.unread_messages}
                  </span>
                )}
              </div>
              <h3 className="font-semibold text-slate-900">Mensagens</h3>
              <p className="text-sm text-slate-500 mt-1">Converse com instrutores</p>
            </CardContent>
          </Card>

          {/* Planos */}
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => navigate("/plans")}
            data-testid="plans-btn"
          >
            <CardContent className="p-6 text-center">
              <div className="w-14 h-14 bg-yellow-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <CreditCard className="w-7 h-7 text-yellow-600" />
              </div>
              <h3 className="font-semibold text-slate-900">Planos</h3>
              <p className="text-sm text-slate-500 mt-1">Ver planos disponíveis</p>
            </CardContent>
          </Card>
        </div>

        {/* Admin Panel Access */}
        {isAdmin && (
          <Card
            className="cursor-pointer hover:shadow-md transition-shadow bg-slate-900 text-white"
            onClick={() => navigate("/admin")}
            data-testid="admin-panel-btn"
          >
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center">
                  <Settings className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold">Painel Administrativo</h3>
                  <p className="text-sm text-slate-300">Gerencie usuários, pagamentos e cargos</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Subscription Warning */}
        {user?.remaining_days !== null && user?.remaining_days <= 7 && user?.remaining_days > 0 && (
          <Card className="border-yellow-200 bg-yellow-50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-yellow-600" />
                <div>
                  <p className="font-medium text-yellow-800">
                    Sua assinatura expira em {user.remaining_days} dias
                  </p>
                  <p className="text-sm text-yellow-700">
                    Renove agora para continuar oferecendo seus serviços
                  </p>
                </div>
                <Button
                  size="sm"
                  className="ml-auto bg-yellow-600 hover:bg-yellow-700"
                  onClick={() => navigate("/plans")}
                >
                  Renovar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
