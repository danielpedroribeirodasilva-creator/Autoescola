import { useState, useEffect } from "react";
import { Routes, Route, useNavigate, Link, useLocation } from "react-router-dom";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import {
  Users,
  FileText,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  Search,
  Eye,
  Ban,
  CheckCircle,
  XCircle,
  Trash2,
  Plus,
  Edit,
  Car,
  DollarSign,
  Clock,
  ArrowLeft
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

// Sidebar Navigation
function AdminSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const links = [
    { path: "/admin", icon: BarChart3, label: "Dashboard", exact: true },
    { path: "/admin/users", icon: Users, label: "Usuários" },
    { path: "/admin/documents", icon: FileText, label: "Documentos" },
    { path: "/admin/payments", icon: CreditCard, label: "Pagamentos" },
    { path: "/admin/plans", icon: Settings, label: "Planos" },
  ];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <aside className="w-64 bg-slate-900 min-h-screen p-4 flex flex-col">
      <div className="flex items-center gap-3 mb-8 px-2">
        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
          <Car className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="font-bold text-white">CNH FÁCIL</h1>
          <span className="text-xs text-slate-400">Admin Panel</span>
        </div>
      </div>

      <nav className="flex-1 space-y-1">
        {links.map((link) => {
          const isActive = link.exact
            ? location.pathname === link.path
            : location.pathname.startsWith(link.path);
          return (
            <Link
              key={link.path}
              to={link.path}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
            >
              <link.icon className="w-5 h-5" />
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-700 pt-4 mt-4">
        <Link
          to="/map"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors mb-2"
        >
          <ArrowLeft className="w-5 h-5" />
          Voltar ao App
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-red-400 hover:text-red-300 hover:bg-slate-800 transition-colors"
        >
          <LogOut className="w-5 h-5" />
          Sair
        </button>
      </div>
    </aside>
  );
}

// Dashboard Overview
function DashboardOverview() {
  const { token } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${API}/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      toast.error("Erro ao carregar estatísticas");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="p-6">Carregando...</div>;
  }

  return (
    <div className="p-6" data-testid="admin-dashboard">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Total Usuários</p>
                <p className="text-3xl font-bold text-slate-900">{stats?.users?.total || 0}</p>
              </div>
              <Users className="w-10 h-10 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Assinaturas Ativas</p>
                <p className="text-3xl font-bold text-emerald-600">{stats?.users?.active_subscriptions || 0}</p>
              </div>
              <CheckCircle className="w-10 h-10 text-emerald-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Receita Total</p>
                <p className="text-3xl font-bold text-slate-900">
                  R$ {(stats?.revenue?.total || 0).toFixed(2)}
                </p>
              </div>
              <DollarSign className="w-10 h-10 text-emerald-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Docs Pendentes</p>
                <p className="text-3xl font-bold text-yellow-600">{stats?.documents?.pending_review || 0}</p>
              </div>
              <Clock className="w-10 h-10 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* User Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Usuários por Tipo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Clientes</span>
                <Badge>{stats?.users?.clients || 0}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Instrutores</span>
                <Badge>{stats?.users?.instructors || 0}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Autoescolas</span>
                <Badge>{stats?.users?.schools || 0}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Bloqueados</span>
                <Badge variant="destructive">{stats?.users?.blocked || 0}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ações Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link to="/admin/users">
              <Button variant="outline" className="w-full justify-start">
                <Users className="w-4 h-4 mr-2" />
                Gerenciar Usuários
              </Button>
            </Link>
            <Link to="/admin/documents">
              <Button variant="outline" className="w-full justify-start">
                <FileText className="w-4 h-4 mr-2" />
                Revisar Documentos
              </Button>
            </Link>
            <Link to="/admin/plans">
              <Button variant="outline" className="w-full justify-start">
                <Settings className="w-4 h-4 mr-2" />
                Configurar Planos
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Users Management
function UsersManagement() {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);

  useEffect(() => {
    fetchUsers();
  }, [filter]);

  const fetchUsers = async () => {
    try {
      const params = new URLSearchParams();
      if (filter) params.append("user_type", filter);
      
      const response = await axios.get(`${API}/admin/users?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data.users || []);
    } catch (error) {
      toast.error("Erro ao carregar usuários");
    } finally {
      setLoading(false);
    }
  };

  const handleBlock = async (userId) => {
    try {
      await axios.put(
        `${API}/admin/users/${userId}/block`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Usuário bloqueado");
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao bloquear");
    }
  };

  const handleUnblock = async (userId) => {
    try {
      await axios.put(
        `${API}/admin/users/${userId}/unblock`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Usuário desbloqueado");
      fetchUsers();
    } catch (error) {
      toast.error("Erro ao desbloquear");
    }
  };

  const handleDelete = async (userId) => {
    if (!window.confirm("Tem certeza que deseja excluir este usuário?")) return;
    
    try {
      await axios.delete(`${API}/admin/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Usuário excluído");
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao excluir");
    }
  };

  const filteredUsers = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const getUserTypeBadge = (type) => {
    const types = {
      client: { label: "Cliente", variant: "secondary" },
      instructor: { label: "Instrutor", variant: "default" },
      instructor_premium: { label: "Premium", variant: "default" },
      driving_school: { label: "Autoescola", variant: "outline" },
      admin: { label: "Admin", variant: "destructive" }
    };
    const config = types[type] || { label: type, variant: "secondary" };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  return (
    <div className="p-6" data-testid="admin-users">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Usuários</h1>
      </div>

      <div className="flex gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <Input
            placeholder="Buscar por nome ou email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filtrar por tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos</SelectItem>
            <SelectItem value="client">Clientes</SelectItem>
            <SelectItem value="instructor">Instrutores</SelectItem>
            <SelectItem value="instructor_premium">Premium</SelectItem>
            <SelectItem value="driving_school">Autoescolas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Assinatura</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                  Carregando...
                </TableCell>
              </TableRow>
            ) : filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                  Nenhum usuário encontrado
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{getUserTypeBadge(user.user_type)}</TableCell>
                  <TableCell>
                    {user.blocked ? (
                      <Badge variant="destructive">Bloqueado</Badge>
                    ) : (
                      <Badge variant="outline" className="text-emerald-600">Ativo</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {user.subscription_active ? (
                      <Badge className="bg-emerald-100 text-emerald-700">Ativa</Badge>
                    ) : (
                      <Badge variant="secondary">Inativa</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSelectedUser(user)}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Detalhes do Usuário</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 mt-4">
                            <div>
                              <Label className="text-slate-500">Nome</Label>
                              <p className="font-medium">{user.name}</p>
                            </div>
                            <div>
                              <Label className="text-slate-500">Email</Label>
                              <p className="font-medium">{user.email}</p>
                            </div>
                            <div>
                              <Label className="text-slate-500">CPF</Label>
                              <p className="font-medium">{user.cpf}</p>
                            </div>
                            <div>
                              <Label className="text-slate-500">Telefone</Label>
                              <p className="font-medium">{user.phone}</p>
                            </div>
                            <div>
                              <Label className="text-slate-500">Criado em</Label>
                              <p className="font-medium">
                                {new Date(user.created_at).toLocaleDateString("pt-BR")}
                              </p>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                      
                      {!user.is_admin && (
                        <>
                          {user.blocked ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleUnblock(user.id)}
                              title="Desbloquear"
                            >
                              <CheckCircle className="w-4 h-4 text-emerald-600" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleBlock(user.id)}
                              title="Bloquear"
                            >
                              <Ban className="w-4 h-4 text-yellow-600" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(user.id)}
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// Documents Management
function DocumentsManagement() {
  const { token } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");

  useEffect(() => {
    fetchDocuments();
  }, [filter]);

  const fetchDocuments = async () => {
    try {
      const params = filter ? `?status=${filter}` : "";
      const response = await axios.get(`${API}/admin/documents${params}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDocuments(response.data || []);
    } catch (error) {
      toast.error("Erro ao carregar documentos");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (docId) => {
    try {
      await axios.put(
        `${API}/admin/documents/${docId}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Documento aprovado");
      fetchDocuments();
    } catch (error) {
      toast.error("Erro ao aprovar");
    }
  };

  const handleReject = async (docId) => {
    try {
      await axios.put(
        `${API}/admin/documents/${docId}/reject`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success("Documento rejeitado");
      fetchDocuments();
    } catch (error) {
      toast.error("Erro ao rejeitar");
    }
  };

  const getDocTypeName = (type) => {
    const names = {
      cnh: "CNH",
      detran_cert: "Certificado DETRAN",
      vehicle_doc: "Documento Veículo",
      cnpj_doc: "Cartão CNPJ"
    };
    return names[type] || type;
  };

  return (
    <div className="p-6" data-testid="admin-documents">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Documentos</h1>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filtrar status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos</SelectItem>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="approved">Aprovados</SelectItem>
            <SelectItem value="rejected">Rejeitados</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tipo</TableHead>
              <TableHead>Arquivo</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Data</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8">
                  Carregando...
                </TableCell>
              </TableRow>
            ) : documents.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                  Nenhum documento encontrado
                </TableCell>
              </TableRow>
            ) : (
              documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium">{getDocTypeName(doc.type)}</TableCell>
                  <TableCell>{doc.filename}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        doc.status === "approved"
                          ? "default"
                          : doc.status === "rejected"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {doc.status === "approved" && "Aprovado"}
                      {doc.status === "rejected" && "Rejeitado"}
                      {doc.status === "pending" && "Pendente"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(doc.created_at).toLocaleDateString("pt-BR")}
                  </TableCell>
                  <TableCell className="text-right">
                    {doc.status === "pending" && (
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleApprove(doc.id)}
                          title="Aprovar"
                        >
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleReject(doc.id)}
                          title="Rejeitar"
                        >
                          <XCircle className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// Payments Management
function PaymentsManagement() {
  const { token } = useAuth();
  const [payments, setPayments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    fetchPayments();
  }, [filter]);

  const fetchPayments = async () => {
    try {
      const params = filter ? `?status=${filter}` : "";
      const response = await axios.get(`${API}/admin/payments${params}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPayments(response.data.payments || []);
      setStats(response.data.stats);
    } catch (error) {
      toast.error("Erro ao carregar pagamentos");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6" data-testid="admin-payments">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Pagamentos</h1>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Filtrar status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos</SelectItem>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="approved">Aprovados</SelectItem>
            <SelectItem value="rejected">Rejeitados</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-slate-500">Receita Total</p>
              <p className="text-2xl font-bold text-emerald-600">
                R$ {stats.total_revenue?.toFixed(2)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-slate-500">Pendente</p>
              <p className="text-2xl font-bold text-yellow-600">
                R$ {stats.pending_amount?.toFixed(2)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-slate-500">Aprovados</p>
              <p className="text-2xl font-bold text-slate-900">{stats.approved_count}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-sm text-slate-500">Pendentes</p>
              <p className="text-2xl font-bold text-slate-900">{stats.pending_count}</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Plano</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Data</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8">
                  Carregando...
                </TableCell>
              </TableRow>
            ) : payments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-slate-500">
                  Nenhum pagamento encontrado
                </TableCell>
              </TableRow>
            ) : (
              payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="font-medium">{payment.plan_name}</TableCell>
                  <TableCell>R$ {payment.amount?.toFixed(2)}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        payment.status === "approved"
                          ? "default"
                          : payment.status === "rejected"
                          ? "destructive"
                          : "secondary"
                      }
                      className={payment.status === "approved" ? "bg-emerald-100 text-emerald-700" : ""}
                    >
                      {payment.status === "approved" && "Aprovado"}
                      {payment.status === "rejected" && "Rejeitado"}
                      {payment.status === "pending" && "Pendente"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(payment.created_at).toLocaleDateString("pt-BR")}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

// Plans Management
function PlansManagement() {
  const { token } = useAuth();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editPlan, setEditPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    description: "",
    price: "",
    duration_days: "30",
    user_type: "client",
    features: ""
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await axios.get(`${API}/plans`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPlans(response.data || []);
    } catch (error) {
      toast.error("Erro ao carregar planos");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      const data = {
        name: planForm.name,
        description: planForm.description,
        price: parseFloat(planForm.price),
        duration_days: parseInt(planForm.duration_days),
        user_type: planForm.user_type,
        features: planForm.features.split("\n").filter(f => f.trim())
      };

      if (editPlan) {
        await axios.put(`${API}/plans/${editPlan.id}`, data, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success("Plano atualizado");
      } else {
        await axios.post(`${API}/plans`, data, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success("Plano criado");
      }

      setEditPlan(null);
      setPlanForm({
        name: "",
        description: "",
        price: "",
        duration_days: "30",
        user_type: "client",
        features: ""
      });
      fetchPlans();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Erro ao salvar plano");
    }
  };

  const handleEdit = (plan) => {
    setEditPlan(plan);
    setPlanForm({
      name: plan.name,
      description: plan.description,
      price: plan.price.toString(),
      duration_days: plan.duration_days.toString(),
      user_type: plan.user_type,
      features: plan.features?.join("\n") || ""
    });
  };

  const handleDelete = async (planId) => {
    if (!window.confirm("Tem certeza que deseja excluir este plano?")) return;
    
    try {
      await axios.delete(`${API}/plans/${planId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Plano excluído");
      fetchPlans();
    } catch (error) {
      toast.error("Erro ao excluir plano");
    }
  };

  return (
    <div className="p-6" data-testid="admin-plans">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Planos</h1>
        <Dialog>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Novo Plano
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editPlan ? "Editar Plano" : "Novo Plano"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  placeholder="Nome do plano"
                />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  placeholder="Descrição do plano"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Preço (R$)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                    placeholder="99.90"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Duração (dias)</Label>
                  <Input
                    type="number"
                    value={planForm.duration_days}
                    onChange={(e) => setPlanForm({ ...planForm, duration_days: e.target.value })}
                    placeholder="30"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Tipo de Usuário</Label>
                <Select
                  value={planForm.user_type}
                  onValueChange={(v) => setPlanForm({ ...planForm, user_type: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="client">Cliente</SelectItem>
                    <SelectItem value="instructor">Instrutor</SelectItem>
                    <SelectItem value="instructor_premium">Instrutor Premium</SelectItem>
                    <SelectItem value="driving_school">Autoescola</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Benefícios (um por linha)</Label>
                <Textarea
                  value={planForm.features}
                  onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
                  placeholder="Benefício 1&#10;Benefício 2&#10;Benefício 3"
                  rows={4}
                />
              </div>
              <Button className="w-full" onClick={handleSubmit}>
                {editPlan ? "Atualizar" : "Criar"} Plano
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-2 text-center py-8">Carregando...</div>
        ) : plans.length === 0 ? (
          <div className="col-span-2 text-center py-8 text-slate-500">
            Nenhum plano cadastrado
          </div>
        ) : (
          plans.map((plan) => (
            <Card key={plan.id}>
              <CardHeader className="flex flex-row items-start justify-between">
                <div>
                  <CardTitle>{plan.name}</CardTitle>
                  <Badge variant="outline" className="mt-2">
                    {plan.user_type === "client" && "Cliente"}
                    {plan.user_type === "instructor" && "Instrutor"}
                    {plan.user_type === "instructor_premium" && "Premium"}
                    {plan.user_type === "driving_school" && "Autoescola"}
                  </Badge>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => handleEdit(plan)}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(plan.id)}>
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-slate-600 mb-4">{plan.description}</p>
                <p className="text-2xl font-bold text-slate-900 mb-4">
                  R$ {plan.price?.toFixed(2)}
                  <span className="text-sm font-normal text-slate-500">/{plan.duration_days} dias</span>
                </p>
                {plan.features?.length > 0 && (
                  <ul className="space-y-1">
                    {plan.features.map((f, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-slate-600">
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                        {f}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

// Main Admin Dashboard Component
export default function AdminDashboard() {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<DashboardOverview />} />
          <Route path="/users" element={<UsersManagement />} />
          <Route path="/documents" element={<DocumentsManagement />} />
          <Route path="/payments" element={<PaymentsManagement />} />
          <Route path="/plans" element={<PlansManagement />} />
        </Routes>
      </main>
    </div>
  );
}
