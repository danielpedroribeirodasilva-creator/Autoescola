import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Car, MapPin, Star, Shield } from "lucide-react";
import { useAuth } from "../App";
import { useEffect } from "react";

export default function WelcomePage() {
  const navigate = useNavigate();
  const { user, token } = useAuth();

  useEffect(() => {
    if (token && user) {
      if (user.is_admin) {
        navigate("/admin");
      } else if (!user.user_type) {
        navigate("/select-profile");
      } else {
        navigate("/map");
      }
    }
  }, [user, token, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex flex-col" data-testid="welcome-page">
      {/* Hero Section */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        {/* Logo */}
        <div className="mb-8 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
              <Car className="w-9 h-9 text-white" />
            </div>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-slate-900 tracking-tight font-[Manrope]">
            CNH <span className="text-blue-600">FÁCIL</span>
          </h1>
          <p className="text-slate-500 mt-2 text-lg">
            Sua carteira de motorista mais perto de você
          </p>
        </div>

        {/* Features */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-3xl w-full mb-12">
          <FeatureCard
            icon={<MapPin className="w-6 h-6 text-blue-600" />}
            title="Encontre Instrutores"
            description="Próximos a você com GPS em tempo real"
          />
          <FeatureCard
            icon={<Star className="w-6 h-6 text-emerald-500" />}
            title="Avaliações Reais"
            description="Escolha os melhores profissionais"
          />
          <FeatureCard
            icon={<Shield className="w-6 h-6 text-blue-600" />}
            title="Seguro e Verificado"
            description="Documentação validada"
          />
        </div>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm">
          <Button
            data-testid="create-account-btn"
            className="flex-1 h-14 text-lg font-semibold bg-blue-600 hover:bg-blue-700 rounded-full shadow-lg shadow-blue-600/25 transition-all active:scale-95"
            onClick={() => navigate("/register")}
          >
            Criar Conta
          </Button>
          <Button
            data-testid="login-btn"
            variant="outline"
            className="flex-1 h-14 text-lg font-semibold rounded-full border-2 border-slate-200 hover:border-blue-600 hover:text-blue-600 transition-all"
            onClick={() => navigate("/login")}
          >
            Entrar
          </Button>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-6 text-center text-slate-400 text-sm">
        <p>© 2024 CNH FÁCIL. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="font-semibold text-slate-900 mb-1">{title}</h3>
      <p className="text-sm text-slate-500">{description}</p>
    </div>
  );
}
