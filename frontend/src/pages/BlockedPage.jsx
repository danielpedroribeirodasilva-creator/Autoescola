import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Ban, CreditCard, LogOut } from "lucide-react";
import { useAuth } from "../App";

export default function BlockedPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" data-testid="blocked-page">
      <Card className="w-full max-w-md">
        <CardContent className="p-8 text-center">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Ban className="w-10 h-10 text-red-600" />
          </div>

          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            Conta Bloqueada
          </h1>

          <p className="text-slate-600 mb-6">
            Sua conta foi bloqueada devido a pendências de pagamento. 
            Para continuar usando o CNH FÁCIL, regularize sua assinatura.
          </p>

          <div className="space-y-3">
            <Button
              className="w-full h-12"
              onClick={() => navigate("/plans")}
              data-testid="go-to-plans-btn"
            >
              <CreditCard className="w-5 h-5 mr-2" />
              Regularizar Assinatura
            </Button>

            <Button
              variant="outline"
              className="w-full h-12"
              onClick={handleLogout}
              data-testid="logout-btn"
            >
              <LogOut className="w-5 h-5 mr-2" />
              Sair
            </Button>
          </div>

          <p className="text-xs text-slate-400 mt-6">
            Em caso de dúvidas, entre em contato com nosso suporte.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
