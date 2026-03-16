import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Car, User, Star, Building2, Check } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

const PROFILES = [
  {
    id: "client",
    icon: User,
    title: "Cliente",
    subtitle: "Aluno",
    description: "Encontre instrutores e autoescolas próximos",
    benefit: "30 dias grátis",
    benefitColor: "text-emerald-600 bg-emerald-50",
    price: "R$ 59,90/mês após período grátis"
  },
  {
    id: "instructor",
    icon: Car,
    title: "Instrutor",
    subtitle: "Profissional",
    description: "Apareça no mapa e receba alunos",
    benefit: null,
    price: "R$ 299,00/mês"
  },
  {
    id: "instructor_premium",
    icon: Star,
    title: "Instrutor Premium",
    subtitle: "Destaque",
    description: "Prioridade de exibição no mapa",
    benefit: "3 meses grátis",
    benefitColor: "text-blue-600 bg-blue-50",
    price: "R$ 299,90/mês após período grátis",
    premium: true
  },
  {
    id: "driving_school",
    icon: Building2,
    title: "Autoescola",
    subtitle: "Empresa",
    description: "Perfil completo para sua autoescola",
    benefit: null,
    price: "R$ 500,00/mês"
  }
];

export default function ProfileSelectionPage() {
  const navigate = useNavigate();
  const { token, refreshUser, user } = useAuth();
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleContinue = async () => {
    if (!selected) {
      toast.error("Selecione um tipo de perfil");
      return;
    }

    setLoading(true);

    try {
      await axios.post(
        `${API}/profile/select-type`,
        { user_type: selected },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      await refreshUser();
      toast.success("Perfil selecionado com sucesso!");
      navigate("/map");
    } catch (error) {
      const message = error.response?.data?.detail || "Erro ao selecionar perfil";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-4 py-8" data-testid="profile-selection-page">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
              <Car className="w-7 h-7 text-white" />
            </div>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 font-[Manrope] mb-2">
            Como você quer usar o CNH FÁCIL?
          </h1>
          <p className="text-slate-500">
            Olá, {user?.name?.split(" ")[0]}! Escolha seu perfil para continuar
          </p>
        </div>

        {/* Profile Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {PROFILES.map((profile) => (
            <Card
              key={profile.id}
              className={`cursor-pointer transition-all hover:shadow-md ${
                selected === profile.id
                  ? "ring-2 ring-blue-600 shadow-md"
                  : "hover:border-blue-200"
              } ${profile.premium ? "border-blue-200 bg-gradient-to-br from-blue-50/50 to-white" : ""}`}
              onClick={() => setSelected(profile.id)}
              data-testid={`profile-${profile.id}`}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                    profile.premium ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                  }`}>
                    <profile.icon className="w-6 h-6" />
                  </div>
                  {selected === profile.id && (
                    <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  )}
                </div>

                <div className="mb-3">
                  <h3 className="font-bold text-lg text-slate-900">{profile.title}</h3>
                  <span className="text-sm text-slate-500">{profile.subtitle}</span>
                </div>

                <p className="text-sm text-slate-600 mb-4">{profile.description}</p>

                {profile.benefit && (
                  <div className={`inline-block px-3 py-1 rounded-full text-sm font-medium mb-3 ${profile.benefitColor}`}>
                    {profile.benefit}
                  </div>
                )}

                <p className="text-sm text-slate-500">{profile.price}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Continue Button */}
        <Button
          className="w-full h-14 text-lg font-semibold bg-blue-600 hover:bg-blue-700 rounded-full shadow-lg shadow-blue-600/25"
          onClick={handleContinue}
          disabled={!selected || loading}
          data-testid="continue-btn"
        >
          {loading ? "Processando..." : "Continuar"}
        </Button>

        <p className="text-center text-sm text-slate-400 mt-4">
          Você poderá alterar seu plano posteriormente
        </p>
      </div>
    </div>
  );
}
