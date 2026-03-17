import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Checkbox } from "../components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import {
  ArrowLeft,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  Clock,
  DollarSign
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

const CATEGORIES = ["A", "B", "C", "D"];
const DAYS = [
  { id: "seg", label: "Seg" },
  { id: "ter", label: "Ter" },
  { id: "qua", label: "Qua" },
  { id: "qui", label: "Qui" },
  { id: "sex", label: "Sex" },
  { id: "sab", label: "Sáb" },
  { id: "dom", label: "Dom" }
];

export default function MyServicesPage() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    categories: [],
    price: "",
    available_hours: "08:00-18:00",
    available_days: ["seg", "ter", "qua", "qui", "sex"]
  });

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async () => {
    try {
      const response = await axios.get(`${API}/services/my`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setServices(response.data);
    } catch (error) {
      toast.error("Erro ao carregar serviços");
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryToggle = (cat) => {
    if (form.categories.includes(cat)) {
      setForm({ ...form, categories: form.categories.filter(c => c !== cat) });
    } else {
      setForm({ ...form, categories: [...form.categories, cat] });
    }
  };

  const handleDayToggle = (day) => {
    if (form.available_days.includes(day)) {
      setForm({ ...form, available_days: form.available_days.filter(d => d !== day) });
    } else {
      setForm({ ...form, available_days: [...form.available_days, day] });
    }
  };

  const handleSubmit = async () => {
    if (!form.title || !form.price || form.categories.length === 0) {
      toast.error("Preencha título, preço e pelo menos uma categoria");
      return;
    }

    try {
      if (editingService) {
        await axios.put(
          `${API}/services/${editingService.id}`,
          { ...form, price: parseFloat(form.price) },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success("Serviço atualizado!");
      } else {
        await axios.post(
          `${API}/services`,
          { ...form, price: parseFloat(form.price) },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success("Serviço criado!");
      }

      setDialogOpen(false);
      resetForm();
      fetchServices();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao salvar serviço");
    }
  };

  const handleEdit = (service) => {
    setEditingService(service);
    setForm({
      title: service.title,
      description: service.description || "",
      categories: service.categories,
      price: service.price.toString(),
      available_hours: service.available_hours,
      available_days: service.available_days
    });
    setDialogOpen(true);
  };

  const handleComplete = async (serviceId) => {
    try {
      await axios.post(
        `${API}/services/${serviceId}/complete`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Serviço marcado como concluído!");
      fetchServices();
    } catch (error) {
      toast.error("Erro ao concluir serviço");
    }
  };

  const handleDelete = async (serviceId) => {
    if (!window.confirm("Tem certeza que deseja excluir este serviço?")) return;

    try {
      await axios.delete(`${API}/services/${serviceId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Serviço excluído!");
      fetchServices();
    } catch (error) {
      toast.error("Erro ao excluir serviço");
    }
  };

  const resetForm = () => {
    setEditingService(null);
    setForm({
      title: "",
      description: "",
      categories: [],
      price: "",
      available_hours: "08:00-18:00",
      available_days: ["seg", "ter", "qua", "qui", "sex"]
    });
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(value);
  };

  return (
    <div className="min-h-screen bg-slate-50" data-testid="my-services-page">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/home")}
              data-testid="back-btn"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <h1 className="font-semibold text-lg">Meus Serviços</h1>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button data-testid="add-service-btn">
                <Plus className="w-4 h-4 mr-2" />
                Novo Serviço
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingService ? "Editar Serviço" : "Novo Serviço"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Título do Serviço</Label>
                  <Input
                    placeholder="Ex: Aulas de direção categoria B"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    data-testid="service-title-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Descrição (opcional)</Label>
                  <Textarea
                    placeholder="Descreva seu serviço..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    data-testid="service-description-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Categorias</Label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((cat) => (
                      <Button
                        key={cat}
                        type="button"
                        variant={form.categories.includes(cat) ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleCategoryToggle(cat)}
                      >
                        Categoria {cat}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Valor por hora (R$)</Label>
                  <Input
                    type="number"
                    placeholder="100.00"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    data-testid="service-price-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Horário de atendimento</Label>
                  <Input
                    placeholder="08:00-18:00"
                    value={form.available_hours}
                    onChange={(e) => setForm({ ...form, available_hours: e.target.value })}
                    data-testid="service-hours-input"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Dias disponíveis</Label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((day) => (
                      <Button
                        key={day.id}
                        type="button"
                        variant={form.available_days.includes(day.id) ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleDayToggle(day.id)}
                      >
                        {day.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <Button className="w-full" onClick={handleSubmit} data-testid="save-service-btn">
                  {editingService ? "Salvar Alterações" : "Criar Serviço"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {loading ? (
          <div className="text-center py-12">Carregando...</div>
        ) : services.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-slate-500 mb-4">Você ainda não tem serviços cadastrados.</p>
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Criar Primeiro Serviço
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {services.map((service) => (
              <Card key={service.id} data-testid={`service-${service.id}`}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-lg text-slate-900">{service.title}</h3>
                        <Badge
                          variant={service.status === "active" ? "default" : "secondary"}
                          className={service.status === "active" ? "bg-emerald-500" : ""}
                        >
                          {service.status === "active" ? "Ativo" : "Concluído"}
                        </Badge>
                      </div>
                      
                      {service.description && (
                        <p className="text-sm text-slate-600 mb-3">{service.description}</p>
                      )}

                      <div className="flex flex-wrap gap-2 mb-3">
                        {service.categories.map((cat) => (
                          <Badge key={cat} variant="outline">Categoria {cat}</Badge>
                        ))}
                      </div>

                      <div className="flex items-center gap-4 text-sm text-slate-500">
                        <div className="flex items-center gap-1">
                          <DollarSign className="w-4 h-4" />
                          {formatCurrency(service.price)}/hora
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          {service.available_hours}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 mt-2">
                        {service.available_days.map((day) => (
                          <Badge key={day} variant="secondary" className="text-xs">
                            {DAYS.find(d => d.id === day)?.label}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {service.status === "active" && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(service)}
                            title="Editar"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleComplete(service.id)}
                            title="Marcar como concluído"
                          >
                            <CheckCircle className="w-4 h-4 text-emerald-600" />
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(service.id)}
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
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
