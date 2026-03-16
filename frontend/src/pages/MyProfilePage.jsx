import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Switch } from "../components/ui/switch";
import { Checkbox } from "../components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import {
  ArrowLeft,
  User,
  Car,
  Building2,
  Upload,
  FileCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Star
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

export default function MyProfilePage() {
  const navigate = useNavigate();
  const { token, user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState([]);
  
  const isInstructor = ["instructor", "instructor_premium"].includes(user?.user_type);
  const isSchool = user?.user_type === "driving_school";
  const isClient = user?.user_type === "client";

  // Instructor Profile Form
  const [instructorForm, setInstructorForm] = useState({
    bio: "",
    categories: [],
    price_per_hour: "",
    vehicle_model: "",
    vehicle_year: "",
    vehicle_adapted: false,
    available: true
  });

  // School Profile Form
  const [schoolForm, setSchoolForm] = useState({
    company_name: "",
    cnpj: "",
    address: "",
    city: "",
    state: "",
    categories: []
  });

  useEffect(() => {
    if (user?.instructor_profile) {
      setInstructorForm({
        bio: user.instructor_profile.bio || "",
        categories: user.instructor_profile.categories || [],
        price_per_hour: user.instructor_profile.price_per_hour || "",
        vehicle_model: user.instructor_profile.vehicle_model || "",
        vehicle_year: user.instructor_profile.vehicle_year || "",
        vehicle_adapted: user.instructor_profile.vehicle_adapted || false,
        available: user.instructor_profile.available ?? true
      });
    }
    if (user?.school_profile) {
      setSchoolForm({
        company_name: user.school_profile.company_name || "",
        cnpj: user.school_profile.cnpj || "",
        address: user.school_profile.address || "",
        city: user.school_profile.city || "",
        state: user.school_profile.state || "",
        categories: user.school_profile.categories || []
      });
    }
    fetchDocuments();
  }, [user]);

  const fetchDocuments = async () => {
    try {
      const response = await axios.get(`${API}/documents/my`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDocuments(response.data);
    } catch (error) {
      console.error("Error fetching documents:", error);
    }
  };

  const handleCategoryChange = (category, form, setForm) => {
    const current = form.categories || [];
    if (current.includes(category)) {
      setForm({ ...form, categories: current.filter(c => c !== category) });
    } else {
      setForm({ ...form, categories: [...current, category] });
    }
  };

  const handleInstructorSubmit = async () => {
    setLoading(true);
    try {
      await axios.put(
        `${API}/profile/instructor`,
        {
          ...instructorForm,
          price_per_hour: parseFloat(instructorForm.price_per_hour) || 0,
          vehicle_year: parseInt(instructorForm.vehicle_year) || null
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await refreshUser();
      toast.success("Perfil atualizado com sucesso!");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao atualizar perfil");
    } finally {
      setLoading(false);
    }
  };

  const handleSchoolSubmit = async () => {
    setLoading(true);
    try {
      await axios.put(
        `${API}/profile/school`,
        schoolForm,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await refreshUser();
      toast.success("Perfil atualizado com sucesso!");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao atualizar perfil");
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentUpload = async (e, docType) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("document_type", docType);

    try {
      await axios.post(`${API}/documents/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data"
        }
      });
      toast.success("Documento enviado para análise!");
      fetchDocuments();
    } catch (error) {
      toast.error("Erro ao enviar documento");
    }
  };

  const getDocumentStatus = (docType) => {
    const doc = documents.find(d => d.type === docType);
    return doc?.status || null;
  };

  const StatusBadge = ({ status }) => {
    if (!status) return null;
    const config = {
      pending: { color: "bg-yellow-100 text-yellow-700", icon: Clock, text: "Em análise" },
      approved: { color: "bg-emerald-100 text-emerald-700", icon: CheckCircle2, text: "Aprovado" },
      rejected: { color: "bg-red-100 text-red-700", icon: XCircle, text: "Rejeitado" }
    };
    const { color, icon: Icon, text } = config[status] || config.pending;
    return (
      <Badge className={color}>
        <Icon className="w-3 h-3 mr-1" />
        {text}
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50" data-testid="my-profile-page">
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
          <h1 className="font-semibold text-lg">Meu Perfil</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4">
        {/* User Info Card */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                {isSchool ? (
                  <Building2 className="w-8 h-8 text-blue-600" />
                ) : isInstructor ? (
                  <Car className="w-8 h-8 text-blue-600" />
                ) : (
                  <User className="w-8 h-8 text-blue-600" />
                )}
              </div>
              <div className="flex-1">
                <h2 className="text-xl font-bold text-slate-900">{user?.name}</h2>
                <p className="text-slate-500">{user?.email}</p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge variant={user?.subscription_active ? "default" : "secondary"}>
                    {user?.subscription_active ? "Assinatura Ativa" : "Sem Assinatura"}
                  </Badge>
                  {user?.user_type && (
                    <Badge variant="outline">
                      {user.user_type === "client" && "Cliente"}
                      {user.user_type === "instructor" && "Instrutor"}
                      {user.user_type === "instructor_premium" && "Instrutor Premium"}
                      {user.user_type === "driving_school" && "Autoescola"}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            {user?.average_rating > 0 && (
              <div className="mt-4 flex items-center gap-2 text-slate-600">
                <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
                <span className="font-semibold">{user.average_rating?.toFixed(1)}</span>
                <span className="text-slate-400">({user.total_reviews} avaliações)</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tabs for different profile sections */}
        <Tabs defaultValue="profile" className="space-y-4">
          <TabsList className="w-full">
            <TabsTrigger value="profile" className="flex-1">Perfil</TabsTrigger>
            {(isInstructor || isSchool) && (
              <TabsTrigger value="documents" className="flex-1">Documentos</TabsTrigger>
            )}
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            {/* Instructor Profile Form */}
            {isInstructor && (
              <Card>
                <CardHeader>
                  <CardTitle>Perfil de Instrutor</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Biografia</Label>
                    <Textarea
                      placeholder="Conte sobre sua experiência..."
                      value={instructorForm.bio}
                      onChange={(e) => setInstructorForm({ ...instructorForm, bio: e.target.value })}
                      data-testid="bio-input"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Categorias</Label>
                    <div className="flex flex-wrap gap-3">
                      {["A", "B", "C", "D", "E"].map((cat) => (
                        <div key={cat} className="flex items-center gap-2">
                          <Checkbox
                            id={`cat-${cat}`}
                            checked={instructorForm.categories.includes(cat)}
                            onCheckedChange={() => handleCategoryChange(cat, instructorForm, setInstructorForm)}
                          />
                          <Label htmlFor={`cat-${cat}`} className="cursor-pointer">
                            Categoria {cat}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Preço por hora (R$)</Label>
                      <Input
                        type="number"
                        placeholder="100.00"
                        value={instructorForm.price_per_hour}
                        onChange={(e) => setInstructorForm({ ...instructorForm, price_per_hour: e.target.value })}
                        data-testid="price-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Ano do veículo</Label>
                      <Input
                        type="number"
                        placeholder="2023"
                        value={instructorForm.vehicle_year}
                        onChange={(e) => setInstructorForm({ ...instructorForm, vehicle_year: e.target.value })}
                        data-testid="vehicle-year-input"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Modelo do veículo</Label>
                    <Input
                      placeholder="Ex: Toyota Corolla"
                      value={instructorForm.vehicle_model}
                      onChange={(e) => setInstructorForm({ ...instructorForm, vehicle_model: e.target.value })}
                      data-testid="vehicle-model-input"
                    />
                  </div>

                  <div className="flex items-center justify-between py-2">
                    <Label>Veículo adaptado (PCD)</Label>
                    <Switch
                      checked={instructorForm.vehicle_adapted}
                      onCheckedChange={(checked) => setInstructorForm({ ...instructorForm, vehicle_adapted: checked })}
                      data-testid="adapted-switch"
                    />
                  </div>

                  <div className="flex items-center justify-between py-2">
                    <Label>Disponível para aulas</Label>
                    <Switch
                      checked={instructorForm.available}
                      onCheckedChange={(checked) => setInstructorForm({ ...instructorForm, available: checked })}
                      data-testid="available-switch"
                    />
                  </div>

                  <Button
                    className="w-full"
                    onClick={handleInstructorSubmit}
                    disabled={loading}
                    data-testid="save-profile-btn"
                  >
                    {loading ? "Salvando..." : "Salvar Perfil"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* School Profile Form */}
            {isSchool && (
              <Card>
                <CardHeader>
                  <CardTitle>Perfil da Autoescola</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Razão Social</Label>
                    <Input
                      placeholder="Nome da empresa"
                      value={schoolForm.company_name}
                      onChange={(e) => setSchoolForm({ ...schoolForm, company_name: e.target.value })}
                      data-testid="company-name-input"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>CNPJ</Label>
                    <Input
                      placeholder="00.000.000/0000-00"
                      value={schoolForm.cnpj}
                      onChange={(e) => setSchoolForm({ ...schoolForm, cnpj: e.target.value })}
                      data-testid="cnpj-input"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Endereço</Label>
                    <Input
                      placeholder="Rua, número"
                      value={schoolForm.address}
                      onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })}
                      data-testid="address-input"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Cidade</Label>
                      <Input
                        placeholder="São Paulo"
                        value={schoolForm.city}
                        onChange={(e) => setSchoolForm({ ...schoolForm, city: e.target.value })}
                        data-testid="city-input"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Estado</Label>
                      <Select
                        value={schoolForm.state}
                        onValueChange={(v) => setSchoolForm({ ...schoolForm, state: v })}
                      >
                        <SelectTrigger data-testid="state-select">
                          <SelectValue placeholder="UF" />
                        </SelectTrigger>
                        <SelectContent>
                          {["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map(uf => (
                            <SelectItem key={uf} value={uf}>{uf}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Categorias oferecidas</Label>
                    <div className="flex flex-wrap gap-3">
                      {["A", "B", "C", "D", "E"].map((cat) => (
                        <div key={cat} className="flex items-center gap-2">
                          <Checkbox
                            id={`school-cat-${cat}`}
                            checked={schoolForm.categories.includes(cat)}
                            onCheckedChange={() => handleCategoryChange(cat, schoolForm, setSchoolForm)}
                          />
                          <Label htmlFor={`school-cat-${cat}`} className="cursor-pointer">
                            Categoria {cat}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    onClick={handleSchoolSubmit}
                    disabled={loading}
                    data-testid="save-school-btn"
                  >
                    {loading ? "Salvando..." : "Salvar Perfil"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Client Info */}
            {isClient && (
              <Card>
                <CardContent className="p-6 text-center">
                  <User className="w-16 h-16 text-blue-600 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">Perfil de Cliente</h3>
                  <p className="text-slate-500">
                    Use o mapa para encontrar instrutores e autoescolas próximos a você.
                  </p>
                  <Button
                    className="mt-4"
                    onClick={() => navigate("/map")}
                  >
                    Ir para o Mapa
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Documents Tab */}
          {(isInstructor || isSchool) && (
            <TabsContent value="documents">
              <Card>
                <CardHeader>
                  <CardTitle>Documentos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* CNH */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileCheck className="w-6 h-6 text-slate-400" />
                      <div>
                        <p className="font-medium">CNH</p>
                        <p className="text-sm text-slate-500">Carteira de Habilitação</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={getDocumentStatus("cnh")} />
                      <Label htmlFor="cnh-upload" className="cursor-pointer">
                        <div className="px-3 py-2 bg-white border rounded-lg hover:bg-slate-50 transition-colors">
                          <Upload className="w-4 h-4" />
                        </div>
                        <input
                          id="cnh-upload"
                          type="file"
                          className="hidden"
                          accept="image/*,.pdf"
                          onChange={(e) => handleDocumentUpload(e, "cnh")}
                        />
                      </Label>
                    </div>
                  </div>

                  {/* Certificado DETRAN */}
                  {isInstructor && (
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <FileCheck className="w-6 h-6 text-slate-400" />
                        <div>
                          <p className="font-medium">Certificado DETRAN</p>
                          <p className="text-sm text-slate-500">Autorização de instrutor</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={getDocumentStatus("detran_cert")} />
                        <Label htmlFor="detran-upload" className="cursor-pointer">
                          <div className="px-3 py-2 bg-white border rounded-lg hover:bg-slate-50 transition-colors">
                            <Upload className="w-4 h-4" />
                          </div>
                          <input
                            id="detran-upload"
                            type="file"
                            className="hidden"
                            accept="image/*,.pdf"
                            onChange={(e) => handleDocumentUpload(e, "detran_cert")}
                          />
                        </Label>
                      </div>
                    </div>
                  )}

                  {/* Documento do Veículo */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileCheck className="w-6 h-6 text-slate-400" />
                      <div>
                        <p className="font-medium">Documento do Veículo</p>
                        <p className="text-sm text-slate-500">CRLV</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={getDocumentStatus("vehicle_doc")} />
                      <Label htmlFor="vehicle-upload" className="cursor-pointer">
                        <div className="px-3 py-2 bg-white border rounded-lg hover:bg-slate-50 transition-colors">
                          <Upload className="w-4 h-4" />
                        </div>
                        <input
                          id="vehicle-upload"
                          type="file"
                          className="hidden"
                          accept="image/*,.pdf"
                          onChange={(e) => handleDocumentUpload(e, "vehicle_doc")}
                        />
                      </Label>
                    </div>
                  </div>

                  {/* CNPJ (School only) */}
                  {isSchool && (
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <FileCheck className="w-6 h-6 text-slate-400" />
                        <div>
                          <p className="font-medium">Comprovante CNPJ</p>
                          <p className="text-sm text-slate-500">Cartão CNPJ</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={getDocumentStatus("cnpj_doc")} />
                        <Label htmlFor="cnpj-upload" className="cursor-pointer">
                          <div className="px-3 py-2 bg-white border rounded-lg hover:bg-slate-50 transition-colors">
                            <Upload className="w-4 h-4" />
                          </div>
                          <input
                            id="cnpj-upload"
                            type="file"
                            className="hidden"
                            accept="image/*,.pdf"
                            onChange={(e) => handleDocumentUpload(e, "cnpj_doc")}
                          />
                        </Label>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-400 text-center pt-4">
                    Documentos são analisados em até 48 horas úteis
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}
