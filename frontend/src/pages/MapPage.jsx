import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Card, CardContent } from "../components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "../components/ui/sheet";
import {
  Search,
  Filter,
  Star,
  Phone,
  MessageCircle,
  MapPin,
  User,
  Building2,
  Crown,
  Menu,
  LogOut,
  CreditCard,
  Settings,
  Accessibility
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { API, useAuth } from "../App";

// Fix Leaflet default icon issue
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// Custom markers
const createCustomIcon = (type, isPremium = false) => {
  const colors = {
    instructor: isPremium ? "#2563EB" : "#3B82F6",
    school: "#10B981"
  };
  
  return L.divIcon({
    className: "custom-marker",
    html: `
      <div style="
        width: 40px;
        height: 40px;
        background: ${colors[type] || colors.instructor};
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.2);
        ${isPremium ? 'animation: pulse-premium 2s infinite;' : ''}
      ">
        <div style="transform: rotate(45deg); color: white; font-size: 18px;">
          ${type === "school" ? "🏫" : isPremium ? "⭐" : "🚗"}
        </div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40]
  });
};

// Sao Paulo center (default)
const DEFAULT_CENTER = [-23.5505, -46.6333];

function LocationMarker({ position }) {
  const map = useMap();
  
  useEffect(() => {
    if (position) {
      map.setView(position, 13);
    }
  }, [position, map]);
  
  return position ? (
    <Marker position={position}>
      <Popup>Sua localização</Popup>
    </Marker>
  ) : null;
}

export default function MapPage() {
  const navigate = useNavigate();
  const { user, logout, token } = useAuth();
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  
  // Filters
  const [filters, setFilters] = useState({
    category: "all",
    minRating: "all",
    maxPrice: "",
    adapted: "all",
    providerType: "all"
  });

  useEffect(() => {
    // Get user location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation([position.coords.latitude, position.coords.longitude]);
        },
        () => {
          setUserLocation(DEFAULT_CENTER);
          toast.info("Usando localização padrão (São Paulo)");
        }
      );
    } else {
      setUserLocation(DEFAULT_CENTER);
    }
  }, []);

  useEffect(() => {
    fetchProviders();
  }, [filters]);

  const fetchProviders = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.category && filters.category !== "all") params.append("category", filters.category);
      if (filters.minRating && filters.minRating !== "all") params.append("min_rating", filters.minRating);
      if (filters.maxPrice) params.append("max_price", filters.maxPrice);
      if (filters.adapted === "true") params.append("adapted", "true");
      if (filters.providerType && filters.providerType !== "all") params.append("provider_type", filters.providerType);

      const response = await axios.get(`${API}/providers?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // Add mock locations for demo
      const providersWithLocations = response.data.map((p, i) => ({
        ...p,
        profile: {
          ...p.profile,
          latitude: p.profile?.latitude || DEFAULT_CENTER[0] + (Math.random() - 0.5) * 0.1,
          longitude: p.profile?.longitude || DEFAULT_CENTER[1] + (Math.random() - 0.5) * 0.1
        }
      }));
      
      setProviders(providersWithLocations);
    } catch (error) {
      console.error("Error fetching providers:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredProviders = providers.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.profile?.categories?.some(c => c.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleLogout = () => {
    logout();
    navigate("/");
    toast.success("Logout realizado com sucesso");
  };

  const handleContact = (provider, type) => {
    const phone = provider.phone?.replace(/\D/g, "");
    if (type === "whatsapp") {
      window.open(`https://wa.me/55${phone}`, "_blank");
    } else {
      window.open(`tel:+55${phone}`, "_blank");
    }
    toast.success(`Abrindo ${type === "whatsapp" ? "WhatsApp" : "chamada"}`);
  };

  return (
    <div className="h-screen flex flex-col" data-testid="map-page">
      {/* Top Bar */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex gap-2">
        {/* Search Bar */}
        <div className="flex-1 bg-white rounded-full shadow-lg flex items-center px-4 h-12">
          <Search className="w-5 h-5 text-slate-400 mr-3" />
          <Input
            type="text"
            placeholder="Buscar instrutor ou categoria..."
            className="border-0 shadow-none focus-visible:ring-0 h-10 pl-0"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            data-testid="search-input"
          />
        </div>

        {/* Filter Button */}
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 rounded-full bg-white shadow-lg border-0"
              data-testid="filter-btn"
            >
              <Filter className="w-5 h-5" />
            </Button>
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>Filtros</SheetTitle>
            </SheetHeader>
            <div className="space-y-6 mt-6">
              <div className="space-y-2">
                <label className="text-sm font-medium">Tipo</label>
                <Select
                  value={filters.providerType}
                  onValueChange={(v) => setFilters({ ...filters, providerType: v })}
                >
                  <SelectTrigger data-testid="filter-type">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="instructor">Instrutores</SelectItem>
                    <SelectItem value="school">Autoescolas</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Categoria</label>
                <Select
                  value={filters.category}
                  onValueChange={(v) => setFilters({ ...filters, category: v })}
                >
                  <SelectTrigger data-testid="filter-category">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas</SelectItem>
                    <SelectItem value="A">Categoria A (Moto)</SelectItem>
                    <SelectItem value="B">Categoria B (Carro)</SelectItem>
                    <SelectItem value="C">Categoria C (Caminhão)</SelectItem>
                    <SelectItem value="D">Categoria D (Ônibus)</SelectItem>
                    <SelectItem value="E">Categoria E (Carreta)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Avaliação Mínima</label>
                <Select
                  value={filters.minRating}
                  onValueChange={(v) => setFilters({ ...filters, minRating: v })}
                >
                  <SelectTrigger data-testid="filter-rating">
                    <SelectValue placeholder="Qualquer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Qualquer</SelectItem>
                    <SelectItem value="3">3+ estrelas</SelectItem>
                    <SelectItem value="4">4+ estrelas</SelectItem>
                    <SelectItem value="4.5">4.5+ estrelas</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Veículo Adaptado (PCD)</label>
                <Select
                  value={filters.adapted}
                  onValueChange={(v) => setFilters({ ...filters, adapted: v })}
                >
                  <SelectTrigger data-testid="filter-adapted">
                    <SelectValue placeholder="Não importa" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Não importa</SelectItem>
                    <SelectItem value="true">Sim</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button
                variant="outline"
                className="w-full"
                onClick={() => setFilters({
                  category: "all",
                  minRating: "all",
                  maxPrice: "",
                  adapted: "all",
                  providerType: "all"
                })}
                data-testid="clear-filters-btn"
              >
                Limpar Filtros
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        {/* Menu Button */}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 rounded-full bg-white shadow-lg border-0"
              data-testid="menu-btn"
            >
              <Menu className="w-5 h-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>Menu</SheetTitle>
            </SheetHeader>
            <div className="mt-6 space-y-2">
              <div className="p-4 bg-slate-50 rounded-xl mb-4">
                <p className="font-semibold text-slate-900">{user?.name}</p>
                <p className="text-sm text-slate-500">{user?.email}</p>
                <Badge className="mt-2" variant={user?.subscription_active ? "default" : "secondary"}>
                  {user?.subscription_active ? "Assinatura Ativa" : "Sem Assinatura"}
                </Badge>
              </div>

              <Button
                variant="ghost"
                className="w-full justify-start h-12"
                onClick={() => { navigate("/profile"); setMenuOpen(false); }}
                data-testid="menu-profile"
              >
                <User className="w-5 h-5 mr-3" />
                Meu Perfil
              </Button>

              <Button
                variant="ghost"
                className="w-full justify-start h-12"
                onClick={() => { navigate("/plans"); setMenuOpen(false); }}
                data-testid="menu-plans"
              >
                <CreditCard className="w-5 h-5 mr-3" />
                Planos
              </Button>

              {user?.is_admin && (
                <Button
                  variant="ghost"
                  className="w-full justify-start h-12"
                  onClick={() => { navigate("/admin"); setMenuOpen(false); }}
                  data-testid="menu-admin"
                >
                  <Settings className="w-5 h-5 mr-3" />
                  Painel Admin
                </Button>
              )}

              <div className="pt-4 border-t">
                <Button
                  variant="ghost"
                  className="w-full justify-start h-12 text-red-600 hover:text-red-700 hover:bg-red-50"
                  onClick={handleLogout}
                  data-testid="menu-logout"
                >
                  <LogOut className="w-5 h-5 mr-3" />
                  Sair
                </Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Map */}
      <div className="flex-1">
        <MapContainer
          center={userLocation || DEFAULT_CENTER}
          zoom={13}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          <LocationMarker position={userLocation} />

          {filteredProviders.map((provider) => (
            <Marker
              key={provider.id}
              position={[
                provider.profile?.latitude || DEFAULT_CENTER[0],
                provider.profile?.longitude || DEFAULT_CENTER[1]
              ]}
              icon={createCustomIcon(
                provider.user_type === "driving_school" ? "school" : "instructor",
                provider.is_premium
              )}
            >
              <Popup>
                <div className="min-w-[200px]">
                  <div className="flex items-center gap-2 mb-2">
                    {provider.is_premium && (
                      <Crown className="w-4 h-4 text-yellow-500" />
                    )}
                    <span className="font-semibold">{provider.name}</span>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-slate-600 mb-2">
                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    <span>{provider.average_rating?.toFixed(1) || "N/A"}</span>
                    <span className="text-slate-400">({provider.total_reviews} avaliações)</span>
                  </div>
                  {provider.profile?.categories?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {provider.profile.categories.map(cat => (
                        <Badge key={cat} variant="secondary" className="text-xs">{cat}</Badge>
                      ))}
                    </div>
                  )}
                  {provider.profile?.vehicle_adapted && (
                    <div className="flex items-center gap-1 text-xs text-emerald-600 mb-2">
                      <Accessibility className="w-3 h-3" />
                      Veículo adaptado (PCD)
                    </div>
                  )}
                  <div className="flex gap-2 mt-3">
                    <Button
                      size="sm"
                      className="flex-1 bg-emerald-500 hover:bg-emerald-600"
                      onClick={() => handleContact(provider, "whatsapp")}
                    >
                      <MessageCircle className="w-4 h-4 mr-1" />
                      WhatsApp
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/provider/${provider.id}`)}
                    >
                      Ver Perfil
                    </Button>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      {/* Bottom Sheet - Provider List */}
      <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl p-4 max-h-[40vh] overflow-y-auto z-[1000]">
        <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-4" />
        <h3 className="font-semibold text-slate-900 mb-4">
          {filteredProviders.length} {filteredProviders.length === 1 ? "resultado" : "resultados"}
        </h3>
        <div className="space-y-3">
          {loading ? (
            <div className="text-center py-8 text-slate-500">Carregando...</div>
          ) : filteredProviders.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              Nenhum prestador encontrado. Tente ajustar os filtros.
            </div>
          ) : (
            filteredProviders.map((provider) => (
              <Card
                key={provider.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => navigate(`/provider/${provider.id}`)}
                data-testid={`provider-card-${provider.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      provider.is_premium ? "bg-blue-100" : "bg-slate-100"
                    }`}>
                      {provider.user_type === "driving_school" ? (
                        <Building2 className="w-6 h-6 text-emerald-600" />
                      ) : provider.is_premium ? (
                        <Crown className="w-6 h-6 text-blue-600" />
                      ) : (
                        <User className="w-6 h-6 text-slate-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{provider.name}</span>
                        {provider.is_premium && (
                          <Badge className="bg-blue-100 text-blue-700 text-xs">Premium</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                        <span>{provider.average_rating?.toFixed(1) || "N/A"}</span>
                        <span>•</span>
                        <span>{provider.profile?.categories?.join(", ") || "Todas categorias"}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-10 w-10 text-emerald-600"
                        onClick={(e) => { e.stopPropagation(); handleContact(provider, "whatsapp"); }}
                      >
                        <MessageCircle className="w-5 h-5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-10 w-10 text-blue-600"
                        onClick={(e) => { e.stopPropagation(); handleContact(provider, "phone"); }}
                      >
                        <Phone className="w-5 h-5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
