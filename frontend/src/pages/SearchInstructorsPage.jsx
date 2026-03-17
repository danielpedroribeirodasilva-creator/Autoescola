import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  ArrowLeft,
  Search,
  Crown,
  MessageCircle,
  Phone,
  Clock,
  DollarSign,
  MapPin
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

const CATEGORIES = [
  { id: "all", label: "Todas categorias" },
  { id: "A", label: "Categoria A (Moto)" },
  { id: "B", label: "Categoria B (Carro)" },
  { id: "C", label: "Categoria C (Caminhão)" },
  { id: "D", label: "Categoria D (Ônibus)" }
];

export default function SearchInstructorsPage() {
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchCity, setSearchCity] = useState(user?.city || "");
  const [categoryFilter, setCategoryFilter] = useState("all");

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async (city = null, category = null) => {
    try {
      const params = new URLSearchParams();
      if (city) params.append("city", city);
      if (category && category !== "all") params.append("category", category);

      const response = await axios.get(`${API}/instructors/search?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setServices(response.data);
    } catch (error) {
      toast.error("Erro ao buscar instrutores");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setLoading(true);
    fetchServices(searchCity, categoryFilter);
  };

  const handleContact = (service, type) => {
    if (type === "whatsapp") {
      const phone = service.instructor_phone?.replace(/\D/g, "");
      window.open(`https://wa.me/55${phone}`, "_blank");
    } else {
      navigate(`/messages?to=${service.instructor_id}&service=${service.id}`);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(value);
  };

  return (
    <div className="min-h-screen bg-slate-50" data-testid="search-instructors-page">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4 mb-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/home")}
              data-testid="back-btn"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <h1 className="font-semibold text-lg">Buscar Instrutores</h1>
          </div>

          {/* Search Bar */}
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                placeholder="Buscar por cidade..."
                value={searchCity}
                onChange={(e) => setSearchCity(e.target.value)}
                className="pl-10 h-12"
                data-testid="city-search-input"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-48 h-12" data-testid="category-filter">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>{cat.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button className="h-12 px-6" onClick={handleSearch} data-testid="search-btn">
              <Search className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {loading ? (
          <div className="text-center py-12">Carregando...</div>
        ) : services.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500">
                Nenhum instrutor encontrado{searchCity ? ` em "${searchCity}"` : ""}.
              </p>
              <p className="text-sm text-slate-400 mt-2">
                Tente buscar em outra cidade ou remova os filtros.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-500">
              {services.length} {services.length === 1 ? "resultado" : "resultados"} encontrados
            </p>

            {services.map((service) => (
              <Card
                key={service.id}
                className={`hover:shadow-md transition-shadow ${
                  service.instructor_role === "premium" ? "border-blue-200" : ""
                }`}
                data-testid={`service-card-${service.id}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    {/* Instructor Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {service.instructor_role === "premium" && (
                          <Crown className="w-5 h-5 text-blue-600" />
                        )}
                        <h3 className="font-semibold text-lg text-slate-900">
                          {service.instructor_name}
                        </h3>
                        {service.instructor_role === "premium" && (
                          <Badge className="bg-blue-500">Premium</Badge>
                        )}
                      </div>

                      <h4 className="text-slate-700 mb-2">{service.title}</h4>

                      {service.description && (
                        <p className="text-sm text-slate-600 mb-3">{service.description}</p>
                      )}

                      <div className="flex flex-wrap gap-2 mb-3">
                        {service.categories.map((cat) => (
                          <Badge key={cat} variant="outline">Categoria {cat}</Badge>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4" />
                          {formatCurrency(service.price)}/hora
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {service.available_hours}
                        </div>
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4" />
                          {service.instructor_city} - {service.instructor_state}
                        </div>
                      </div>
                    </div>

                    {/* Contact Buttons */}
                    <div className="flex flex-col gap-2">
                      {service.contact_preference === "whatsapp" ? (
                        <Button
                          className="bg-emerald-500 hover:bg-emerald-600"
                          onClick={() => handleContact(service, "whatsapp")}
                          data-testid={`whatsapp-btn-${service.id}`}
                        >
                          <Phone className="w-4 h-4 mr-2" />
                          WhatsApp
                        </Button>
                      ) : (
                        <Button
                          className="bg-blue-600 hover:bg-blue-700"
                          onClick={() => handleContact(service, "internal")}
                          data-testid={`message-btn-${service.id}`}
                        >
                          <MessageCircle className="w-4 h-4 mr-2" />
                          Mensagem
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
