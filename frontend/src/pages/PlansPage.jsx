import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { ArrowLeft, Check, Crown, Briefcase } from "lucide-react";
import axios from "axios";
import { API, useAuth } from "../App";

export default function PlansPage() {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await axios.get(`${API}/plans`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPlans(response.data);
    } catch (error) {
      console.error("Error fetching plans:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(value);
  };

  const isInstructor = ["instructor", "premium", "admin", "sub_admin"].includes(user?.role);
  const isPremium = user?.role === "premium";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" data-testid="plans-page">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-semibold text-lg">Planos</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Current Status */}
        {user?.role === "client" && (
          <Card className="mb-6 border-blue-200 bg-blue-50">
            <CardContent className="p-6">
              <h3 className="font-semibold text-blue-900 mb-2">Você é um Cliente</h3>
              <p className="text-sm text-blue-700">
                Clientes podem buscar instrutores gratuitamente. Para oferecer serviços, 
                assine um dos planos abaixo.
              </p>
            </CardContent>
          </Card>
        )}

        {isInstructor && !isPremium && user?.role !== "admin" && (
          <Card className="mb-6 border-emerald-200 bg-emerald-50">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-emerald-900">Plano Instrutor Ativo</h3>
                  <p className="text-sm text-emerald-700">
                    {user?.remaining_days} dias restantes • Renove ou faça upgrade para Premium
                  </p>
                </div>
                <Badge className="bg-emerald-500">Ativo</Badge>
              </div>
            </CardContent>
          </Card>
        )}

        {isPremium && (
          <Card className="mb-6 border-blue-200 bg-gradient-to-r from-blue-50 to-purple-50">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Crown className="w-6 h-6 text-blue-600" />
                  <div>
                    <h3 className="font-semibold text-blue-900">Plano Premium Ativo</h3>
                    <p className="text-sm text-blue-700">
                      {user?.remaining_days} dias restantes • Você está no topo da busca!
                    </p>
                  </div>
                </div>
                <Badge className="bg-blue-500">Premium</Badge>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Plans Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Instructor Plan */}
          <Card className="relative">
            <CardHeader>
              <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center mb-4">
                <Briefcase className="w-6 h-6 text-emerald-600" />
              </div>
              <CardTitle>Plano Instrutor</CardTitle>
              <CardDescription>Comece a oferecer seus serviços</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-6">
                <span className="text-4xl font-bold text-slate-900">{formatCurrency(500)}</span>
                <span className="text-slate-500">/30 dias</span>
              </div>

              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-emerald-500" />
                  Criar e gerenciar serviços
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-emerald-500" />
                  Aparecer na busca de instrutores
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-emerald-500" />
                  Receber mensagens de clientes
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-emerald-500" />
                  Cronômetro de 30 dias
                </li>
              </ul>

              <Button
                className="w-full h-12 bg-emerald-500 hover:bg-emerald-600"
                onClick={() => navigate("/checkout/instructor")}
                disabled={isInstructor && user?.role !== "client"}
                data-testid="select-instructor-plan"
              >
                {isInstructor ? "Plano Atual" : "Assinar Instrutor"}
              </Button>
            </CardContent>
          </Card>

          {/* Premium Plan */}
          <Card className="relative border-blue-200 bg-gradient-to-br from-blue-50/50 to-white">
            <div className="absolute top-4 right-4">
              <Badge className="bg-blue-500">Recomendado</Badge>
            </div>
            <CardHeader>
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-4">
                <Crown className="w-6 h-6 text-blue-600" />
              </div>
              <CardTitle>Plano Premium</CardTitle>
              <CardDescription>Destaque-se no topo da busca</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-6">
                <span className="text-4xl font-bold text-slate-900">{formatCurrency(300)}</span>
                <span className="text-slate-500">/90 dias</span>
              </div>

              <ul className="space-y-3 mb-6">
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-blue-500" />
                  Todos os benefícios do Instrutor
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-blue-500" />
                  <strong>Aparecer no TOPO da busca</strong>
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-blue-500" />
                  Badge Premium visível
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-blue-500" />
                  Cronômetro de 90 dias
                </li>
                <li className="flex items-center gap-2 text-sm text-slate-600">
                  <Check className="w-5 h-5 text-blue-500" />
                  Suporte prioritário
                </li>
              </ul>

              <Button
                className="w-full h-12 bg-blue-600 hover:bg-blue-700"
                onClick={() => navigate("/checkout/premium")}
                disabled={isPremium}
                data-testid="select-premium-plan"
              >
                {isPremium ? "Plano Atual" : "Assinar Premium"}
              </Button>
            </CardContent>
          </Card>
        </div>

        <p className="text-center text-sm text-slate-400 mt-6">
          Pagamento seguro via PIX • Ativação instantânea
        </p>
      </div>
    </div>
  );
}
