import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { ArrowLeft, Check, Crown, Loader2, Copy, QrCode } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

export default function PlansPage() {
  const navigate = useNavigate();
  const { token, user, refreshUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [paymentData, setPaymentData] = useState(null);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await axios.get(`${API}/plans`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Filter plans for user type
      const userPlans = response.data.filter(p => {
        if (user?.user_type === "client") return p.user_type === "client";
        if (user?.user_type === "instructor") return p.user_type === "instructor";
        if (user?.user_type === "instructor_premium") return p.user_type === "instructor_premium";
        if (user?.user_type === "driving_school") return p.user_type === "driving_school";
        return true;
      });
      setPlans(userPlans.length > 0 ? userPlans : response.data);
    } catch (error) {
      toast.error("Erro ao carregar planos");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlan = async (plan) => {
    setSelectedPlan(plan);
    setProcessingPayment(true);
    setPaymentDialog(true);

    try {
      const response = await axios.post(
        `${API}/payments/create`,
        { plan_id: plan.id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setPaymentData(response.data);
    } catch (error) {
      toast.error("Erro ao criar pagamento");
      setPaymentDialog(false);
    } finally {
      setProcessingPayment(false);
    }
  };

  const copyPixCode = () => {
    if (paymentData?.pix_copy_paste) {
      navigator.clipboard.writeText(paymentData.pix_copy_paste);
      toast.success("Código PIX copiado!");
    }
  };

  const simulatePayment = async () => {
    if (!paymentData?.payment_id) return;

    setCheckingStatus(true);
    try {
      await axios.post(
        `${API}/payments/${paymentData.payment_id}/simulate-approval`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Pagamento aprovado!");
      await refreshUser();
      setPaymentDialog(false);
      navigate("/map");
    } catch (error) {
      toast.error("Erro ao processar pagamento");
    } finally {
      setCheckingStatus(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(value);
  };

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
          <h1 className="font-semibold text-lg">Planos e Assinatura</h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Current Subscription */}
        {user?.subscription_active && (
          <Card className="mb-6 border-emerald-200 bg-emerald-50">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-emerald-900">Assinatura Ativa</h3>
                  <p className="text-sm text-emerald-700">
                    Válida até {user.subscription_expires_at ? new Date(user.subscription_expires_at).toLocaleDateString("pt-BR") : "Ilimitado"}
                  </p>
                </div>
                <Badge className="bg-emerald-500">Ativo</Badge>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Plans Grid */}
        <div className="grid md:grid-cols-2 gap-4">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className={`relative overflow-hidden ${
                plan.user_type === "instructor_premium"
                  ? "border-blue-200 bg-gradient-to-br from-blue-50 to-white"
                  : ""
              }`}
              data-testid={`plan-${plan.id}`}
            >
              {plan.user_type === "instructor_premium" && (
                <div className="absolute top-4 right-4">
                  <Crown className="w-6 h-6 text-blue-600" />
                </div>
              )}
              <CardHeader>
                <CardTitle>{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4">
                  <span className="text-3xl font-bold text-slate-900">
                    {formatCurrency(plan.price)}
                  </span>
                  <span className="text-slate-500">/{plan.duration_days} dias</span>
                </div>

                <ul className="space-y-2 mb-6">
                  {plan.features?.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-slate-600">
                      <Check className="w-4 h-4 text-emerald-500" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Button
                  className="w-full"
                  onClick={() => handleSelectPlan(plan)}
                  disabled={user?.subscription_active}
                  data-testid={`select-plan-${plan.id}`}
                >
                  {user?.subscription_active ? "Plano Ativo" : "Assinar Agora"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {plans.length === 0 && (
          <div className="text-center py-12 text-slate-500">
            Nenhum plano disponível no momento
          </div>
        )}
      </div>

      {/* Payment Dialog */}
      <Dialog open={paymentDialog} onOpenChange={setPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Pagamento via PIX</DialogTitle>
          </DialogHeader>

          {processingPayment ? (
            <div className="py-12 text-center">
              <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
              <p className="text-slate-600">Gerando código PIX...</p>
            </div>
          ) : paymentData ? (
            <div className="space-y-6">
              <div className="text-center">
                <p className="text-sm text-slate-600 mb-2">Valor a pagar</p>
                <p className="text-3xl font-bold text-slate-900">
                  {formatCurrency(paymentData.amount)}
                </p>
                <p className="text-sm text-slate-500 mt-1">{paymentData.plan_name}</p>
              </div>

              {/* QR Code */}
              {paymentData.pix_qr_code_base64 ? (
                <div className="flex justify-center">
                  <img
                    src={`data:image/png;base64,${paymentData.pix_qr_code_base64}`}
                    alt="QR Code PIX"
                    className="w-48 h-48 border rounded-lg p-2"
                  />
                </div>
              ) : (
                <div className="flex justify-center">
                  <div className="w-48 h-48 border rounded-lg p-2 flex items-center justify-center bg-slate-50">
                    <QrCode className="w-24 h-24 text-slate-300" />
                  </div>
                </div>
              )}

              {/* PIX Copy Paste */}
              {paymentData.pix_copy_paste && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-center">Ou copie o código:</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={paymentData.pix_copy_paste}
                      readOnly
                      className="flex-1 px-3 py-2 text-sm border rounded-lg bg-slate-50 truncate"
                    />
                    <Button variant="outline" size="icon" onClick={copyPixCode}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Simulate Payment (for testing) */}
              <div className="border-t pt-4">
                <p className="text-xs text-slate-400 text-center mb-3">
                  Ambiente de teste - Simular pagamento
                </p>
                <Button
                  className="w-full bg-emerald-500 hover:bg-emerald-600"
                  onClick={simulatePayment}
                  disabled={checkingStatus}
                  data-testid="simulate-payment-btn"
                >
                  {checkingStatus ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    "Simular Pagamento Aprovado"
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-slate-500">
              Erro ao gerar pagamento. Tente novamente.
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
