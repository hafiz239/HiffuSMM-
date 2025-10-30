import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, RefreshCw, ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Service {
  id: number;
  service_id: number;
  name: string;
  type: string;
  rate: number;
  min_quantity: number;
  max_quantity: number;
  category: string;
  description: string | null;
  commission_percentage: number;
}

interface ServicesProps {
  userId: string;
  balance: number;
  onOrderPlaced: () => void;
  currency: string;
  currencySymbol: string;
  currencyRate: number;
}

const Services = ({ userId, balance, onOrderPlaced, currency, currencySymbol, currencyRate }: ServicesProps) => {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [selectedService, setSelectedService] = useState<number | null>(null);
  const [link, setLink] = useState("");
  const [quantity, setQuantity] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("services")
      .select("*")
      .order("category", { ascending: true });

    if (error) {
      console.error("Error fetching services:", error);
      toast.error("Failed to load services");
    } else {
      setServices(data || []);
    }
    setLoading(false);
  };

  const refreshServices = async () => {
    setRefreshing(true);
    try {
      const { data, error } = await supabase.functions.invoke("smm-services");
      
      if (error) throw error;
      
      toast.success("Services refreshed successfully");
      await fetchServices();
    } catch (error: any) {
      toast.error(error.message || "Failed to refresh services");
    } finally {
      setRefreshing(false);
    }
  };

  const placeOrder = async () => {
    if (!selectedService || !link || !quantity) {
      toast.error("Please fill all fields");
      return;
    }

    const service = services.find(s => s.service_id === selectedService);
    if (!service) return;

    const qty = parseInt(quantity);
    if (qty < service.min_quantity || qty > service.max_quantity) {
      toast.error(`Quantity must be between ${service.min_quantity} and ${service.max_quantity}`);
      return;
    }

    // Calculate total cost including commission in INR
    const INR_RATE = 83;
    const baseCostUSD = (service.rate * qty) / 1000;
    const commissionAmountUSD = (baseCostUSD * (service.commission_percentage || 20)) / 100;
    const totalCostUSD = baseCostUSD + commissionAmountUSD;
    const totalCost = totalCostUSD * INR_RATE;

    if (totalCost > balance) {
      toast.error("Insufficient balance");
      return;
    }

    setOrdering(true);
    try {
      const { data, error } = await supabase.functions.invoke("smm-order", {
        body: {
          serviceId: selectedService,
          link: link,
          quantity: qty,
        },
      });

      if (error) throw error;

      toast.success("Order placed successfully!");
      setLink("");
      setQuantity("");
      setSelectedService(null);
      onOrderPlaced();
    } catch (error: any) {
      toast.error(error.message || "Failed to place order");
    } finally {
      setOrdering(false);
    }
  };

  const categories = Array.from(new Set(services.map(s => s.category)));
  const filteredServices = services.filter(service => {
    const matchesSearch = service.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === "all" || service.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const selectedServiceData = services.find(s => s.service_id === selectedService);
  const estimatedCost = selectedServiceData && quantity
    ? (() => {
        const baseCost = (selectedServiceData.rate * parseInt(quantity)) / 1000;
        const commission = (baseCost * (selectedServiceData.commission_percentage || 20)) / 100;
        return baseCost + commission;
      })()
    : 0;

  const INR_RATE = 83; // USD to INR conversion rate

  const convertPrice = (usdPrice: number) => {
    return usdPrice * INR_RATE;
  };

  const formatPrice = (usdPrice: number) => {
    return `₹${convertPrice(usdPrice).toFixed(2)}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Service Selection Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Place New Order</CardTitle>
              <CardDescription>Select a service and enter details</CardDescription>
            </div>
            <Button onClick={refreshServices} disabled={refreshing} variant="outline" size="sm">
              <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh Services
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="search">Search Services</Label>
              <Input
                id="search"
                placeholder="Search by name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger id="category">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="service">Service</Label>
            <Select value={selectedService?.toString() || ""} onValueChange={(val) => setSelectedService(parseInt(val))}>
              <SelectTrigger id="service">
                <SelectValue placeholder="Select a service" />
              </SelectTrigger>
              <SelectContent className="max-w-[95vw] w-full">
                {filteredServices.map(service => (
                  <SelectItem 
                    key={service.service_id} 
                    value={service.service_id.toString()}
                    className="whitespace-normal text-sm"
                  >
                    <div className="flex flex-col gap-1 py-1">
                      <span className="font-medium">{service.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatPrice(service.rate)}/1000 • Min: {service.min_quantity} • Max: {service.max_quantity}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedServiceData && (
            <Card className="bg-muted/50">
              <CardContent className="pt-4">
                <div className="grid gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Category:</span>
                    <Badge variant="secondary">{selectedServiceData.category}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rate:</span>
                    <span className="font-semibold">{formatPrice(selectedServiceData.rate)}/1000</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Min-Max:</span>
                    <span>{selectedServiceData.min_quantity} - {selectedServiceData.max_quantity}</span>
                  </div>
                  {selectedServiceData.description && (
                    <p className="text-muted-foreground mt-2">{selectedServiceData.description}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="space-y-2">
            <Label htmlFor="link">Link/URL</Label>
            <Input
              id="link"
              type="url"
              placeholder="https://example.com/post"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity</Label>
            <Input
              id="quantity"
              type="number"
              placeholder="Enter quantity"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              min={selectedServiceData?.min_quantity}
              max={selectedServiceData?.max_quantity}
            />
          </div>

          {estimatedCost > 0 && (
            <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg">
              <span className="font-semibold">Estimated Cost:</span>
              <span className="text-xl font-bold text-primary">{formatPrice(estimatedCost)}</span>
            </div>
          )}

          <Button onClick={placeOrder} disabled={ordering || !selectedService || !link || !quantity} className="w-full">
            {ordering ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Placing Order...
              </>
            ) : (
              <>
                <ShoppingCart className="mr-2 h-4 w-4" />
                Place Order
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Services;
