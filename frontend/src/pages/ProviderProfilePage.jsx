import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Textarea } from "../components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import {
  ArrowLeft,
  Star,
  Phone,
  MessageCircle,
  MapPin,
  Car,
  Crown,
  Accessibility,
  Clock,
  CheckCircle2,
  Building2
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

export default function ProviderProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewDialog, setReviewDialog] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchProvider();
  }, [id]);

  const fetchProvider = async () => {
    try {
      const response = await axios.get(`${API}/providers/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProvider(response.data);
    } catch (error) {
      toast.error("Erro ao carregar perfil");
      navigate("/map");
    } finally {
      setLoading(false);
    }
  };

  const handleContact = (type) => {
    const phone = provider.phone?.replace(/\D/g, "");
    if (type === "whatsapp") {
      window.open(`https://wa.me/55${phone}`, "_blank");
    } else {
      window.open(`tel:+55${phone}`, "_blank");
    }
    toast.success(`Abrindo ${type === "whatsapp" ? "WhatsApp" : "chamada"}`);
  };

  const handleReview = async () => {
    if (reviewForm.rating < 1 || reviewForm.rating > 5) {
      toast.error("Avaliação deve ser entre 1 e 5");
      return;
    }

    setSubmitting(true);
    try {
      await axios.post(
        `${API}/reviews`,
        {
          provider_id: id,
          rating: reviewForm.rating,
          comment: reviewForm.comment
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Avaliação enviada com sucesso!");
      setReviewDialog(false);
      fetchProvider();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao enviar avaliação");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!provider) {
    return null;
  }

  const isSchool = provider.user_type === "driving_school";
  const profile = provider.profile || {};

  return (
    <div className="min-h-screen bg-slate-50" data-testid="provider-profile-page">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/map")}
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-semibold text-lg">Perfil do Prestador</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Profile Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className={`w-20 h-20 rounded-2xl flex items-center justify-center ${
                provider.is_premium ? "bg-blue-100" : "bg-slate-100"
              }`}>
                {isSchool ? (
                  <Building2 className="w-10 h-10 text-emerald-600" />
                ) : provider.is_premium ? (
                  <Crown className="w-10 h-10 text-blue-600" />
                ) : (
                  <Car className="w-10 h-10 text-slate-600" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-xl font-bold text-slate-900">{provider.name}</h2>
                  {provider.is_premium && (
                    <Badge className="bg-blue-100 text-blue-700">Premium</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-slate-600 mb-2">
                  <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
                  <span className="font-semibold">{provider.average_rating?.toFixed(1) || "N/A"}</span>
                  <span className="text-slate-400">({provider.total_reviews} avaliações)</span>
                </div>
                <p className="text-sm text-slate-500">{provider.email}</p>
              </div>
            </div>

            {/* Categories */}
            {profile.categories?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {profile.categories.map((cat) => (
                  <Badge key={cat} variant="secondary" className="text-sm">
                    Categoria {cat}
                  </Badge>
                ))}
              </div>
            )}

            {/* Info */}
            <div className="mt-4 space-y-3">
              {profile.bio && (
                <p className="text-slate-600">{profile.bio}</p>
              )}

              {profile.price_per_hour && (
                <div className="flex items-center gap-2 text-slate-600">
                  <Clock className="w-5 h-5" />
                  <span>R$ {profile.price_per_hour.toFixed(2)}/hora</span>
                </div>
              )}

              {profile.vehicle_model && (
                <div className="flex items-center gap-2 text-slate-600">
                  <Car className="w-5 h-5" />
                  <span>{profile.vehicle_model} {profile.vehicle_year}</span>
                </div>
              )}

              {profile.vehicle_adapted && (
                <div className="flex items-center gap-2 text-emerald-600">
                  <Accessibility className="w-5 h-5" />
                  <span>Veículo adaptado para PCD</span>
                </div>
              )}

              {profile.available !== undefined && (
                <div className={`flex items-center gap-2 ${profile.available ? "text-emerald-600" : "text-slate-400"}`}>
                  <CheckCircle2 className="w-5 h-5" />
                  <span>{profile.available ? "Disponível" : "Indisponível"}</span>
                </div>
              )}

              {isSchool && profile.address && (
                <div className="flex items-center gap-2 text-slate-600">
                  <MapPin className="w-5 h-5" />
                  <span>{profile.address}, {profile.city} - {profile.state}</span>
                </div>
              )}
            </div>

            {/* Contact Buttons */}
            <div className="mt-6 flex gap-3">
              <Button
                className="flex-1 h-12 bg-emerald-500 hover:bg-emerald-600"
                onClick={() => handleContact("whatsapp")}
                data-testid="whatsapp-btn"
              >
                <MessageCircle className="w-5 h-5 mr-2" />
                WhatsApp
              </Button>
              <Button
                variant="outline"
                className="flex-1 h-12"
                onClick={() => handleContact("phone")}
                data-testid="phone-btn"
              >
                <Phone className="w-5 h-5 mr-2" />
                Ligar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Reviews Section */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Avaliações</CardTitle>
            {user?.user_type === "client" && (
              <Dialog open={reviewDialog} onOpenChange={setReviewDialog}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="add-review-btn">
                    Avaliar
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Avaliar {provider.name}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 mt-4">
                    <div>
                      <label className="text-sm font-medium mb-2 block">Nota</label>
                      <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setReviewForm({ ...reviewForm, rating: n })}
                            className={`p-2 rounded-lg transition-colors ${
                              reviewForm.rating >= n
                                ? "text-yellow-500"
                                : "text-slate-300"
                            }`}
                          >
                            <Star className={`w-8 h-8 ${reviewForm.rating >= n ? "fill-yellow-500" : ""}`} />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium mb-2 block">Comentário (opcional)</label>
                      <Textarea
                        placeholder="Conte sua experiência..."
                        value={reviewForm.comment}
                        onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                        data-testid="review-comment"
                      />
                    </div>
                    <Button
                      className="w-full"
                      onClick={handleReview}
                      disabled={submitting}
                      data-testid="submit-review-btn"
                    >
                      {submitting ? "Enviando..." : "Enviar Avaliação"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </CardHeader>
          <CardContent>
            {provider.reviews?.length === 0 ? (
              <p className="text-center text-slate-500 py-6">
                Nenhuma avaliação ainda
              </p>
            ) : (
              <div className="space-y-4">
                {provider.reviews?.map((review) => (
                  <div key={review.id} className="border-b last:border-0 pb-4 last:pb-0">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-slate-900">{review.client_name}</span>
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < review.rating
                                ? "text-yellow-500 fill-yellow-500"
                                : "text-slate-200"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {review.comment && (
                      <p className="text-sm text-slate-600">{review.comment}</p>
                    )}
                    <p className="text-xs text-slate-400 mt-1">
                      {new Date(review.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
