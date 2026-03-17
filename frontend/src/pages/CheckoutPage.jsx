import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { ArrowLeft, Copy, QrCode, Loader2, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

export default function CheckoutPage() {
  const { planType } = useParams();
  const navigate = useNavigate();
  const { token, refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [paymentData, setPaymentData] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    createPayment();
  }, [planType]);

  const createPayment = async () => {
    try {
      const response = await axios.post(
        `${API}/payments/create`,
        { plan_type: planType },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setPaymentData(response.data);
    } catch (error) {
      toast.error("Erro ao criar pagamento");
      navigate("/plans");
    } finally {
      setLoading(false);
    }
  };

  const copyPixCode = () => {
    if (paymentData?.pix_copy_paste) {
      navigator.clipboard.writeText(paymentData.pix_copy_paste);
      toast.success("Código PIX copiado!");
    }
  };

  const confirmPayment = async () => {
    if (!paymentData?.payment_id) return;

    setConfirming(true);
    try {
      const response = await axios.post(
        `${API}/payments/${paymentData.payment_id}/confirm`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      toast.success(response.data.message);
      setConfirmed(true);
      await refreshUser();
      
      // Redirect after 2 seconds
      setTimeout(() => {
        navigate("/home");
      }, 2000);
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao confirmar pagamento");
    } finally {
      setConfirming(false);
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
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-slate-600">Gerando código PIX...</p>
        </div>
      </div>
    );
  }

  if (confirmed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="p-8 text-center">
            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-emerald-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Pagamento Confirmado!</h2>
            <p className="text-slate-600 mb-4">Sua assinatura foi ativada com sucesso.</p>
            <p className="text-sm text-slate-500">Redirecionando...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50" data-testid="checkout-page">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-lg mx-auto px-4 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/plans")}
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-semibold text-lg">Checkout PIX</h1>
        </div>
      </div>

      <div className="max-w-lg mx-auto p-4">
        <Card>
          <CardHeader className="text-center">
            <CardTitle>Pagamento via PIX</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Plan Info */}
            <div className="text-center p-4 bg-slate-50 rounded-xl">
              <p className="text-sm text-slate-600 mb-1">{paymentData?.plan_name}</p>
              <p className="text-3xl font-bold text-slate-900">
                {formatCurrency(paymentData?.amount || 0)}
              </p>
              <p className="text-sm text-slate-500 mt-1">
                {paymentData?.duration_days} dias de acesso
              </p>
            </div>

            {/* QR Code */}
            <div className="flex justify-center">
              {paymentData?.pix_qr_code_base64 ? (
                <img
                  src={`data:image/png;base64,${paymentData.pix_qr_code_base64}`}
                  alt="QR Code PIX"
                  className="w-56 h-56 border rounded-xl p-3 bg-white"
                />
              ) : (
                <div className="w-56 h-56 border rounded-xl p-3 bg-slate-50 flex items-center justify-center">
                  <QrCode className="w-24 h-24 text-slate-300" />
                </div>
              )}
            </div>

            {/* PIX Copy Paste */}
            {paymentData?.pix_copy_paste && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-center">Ou copie o código PIX:</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={paymentData.pix_copy_paste}
                    readOnly
                    className="flex-1 px-3 py-2 text-sm border rounded-lg bg-slate-50 truncate"
                  />
                  <Button variant="outline" onClick={copyPixCode} data-testid="copy-pix-btn">
                    <Copy className="w-4 h-4 mr-2" />
                    Copiar
                  </Button>
                </div>
              </div>
            )}

            {/* Instructions */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <h4 className="font-medium text-blue-900 mb-2">Como pagar:</h4>
              <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                <li>Abra o app do seu banco</li>
                <li>Escaneie o QR Code ou copie o código</li>
                <li>Confirme o pagamento</li>
                <li>Clique em "Confirmar Pagamento" abaixo</li>
              </ol>
            </div>

            {/* Confirm Button */}
            <Button
              className="w-full h-14 text-lg bg-emerald-500 hover:bg-emerald-600"
              onClick={confirmPayment}
              disabled={confirming}
              data-testid="confirm-payment-btn"
            >
              {confirming ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Confirmando...
                </>
              ) : (
                "Confirmar Pagamento"
              )}
            </Button>

            <p className="text-xs text-slate-400 text-center">
              Ao confirmar, sua assinatura será ativada imediatamente
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
