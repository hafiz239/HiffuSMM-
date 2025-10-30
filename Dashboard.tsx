import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { User } from "@supabase/supabase-js";
import { Loader2, LogOut, Wallet, Shield, Receipt } from "lucide-react";
import Services from "@/components/Services";
import OrderHistory from "@/components/OrderHistory";
import AddFunds from "@/components/AddFunds";
import FundRequestHistory from "@/components/FundRequestHistory";
import TransactionHistory from "@/components/TransactionHistory";

type Currency = "INR";

const CURRENCY_RATES: Record<Currency, number> = {
  INR: 1,
};

const CURRENCY_SYMBOLS: Record<Currency, string> = {
  INR: "₹",
};

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currency] = useState<Currency>("INR");

  useEffect(() => {
    checkUser();
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate("/auth");
      } else {
        setUser(session.user);
        fetchBalance(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const checkUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    
    setUser(session.user);
    await fetchBalance(session.user.id);
    
    // Check if user is admin
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id)
      .eq("role", "admin")
      .maybeSingle();
    
    setIsAdmin(!!roleData);
    setLoading(false);
  };

  const fetchBalance = async (userId: string) => {
    const { data, error } = await supabase
      .from("user_balances")
      .select("balance")
      .eq("user_id", userId)
      .single();

    if (error) {
      console.error("Error fetching balance:", error);
      return;
    }

    setBalance(parseFloat(data.balance.toString()));
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out successfully");
    navigate("/auth");
  };

  const refreshBalance = () => {
    if (user) {
      fetchBalance(user.id);
    }
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toFixed(2)}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b bg-card shadow-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex flex-col gap-3">
            {/* Top row - Logo and Sign out */}
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                  HiffuSMM
                </h1>
                <p className="text-xs md:text-sm text-muted-foreground truncate max-w-[200px] md:max-w-none">
                  {user?.email}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={handleSignOut} className="shrink-0">
                <LogOut className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">Sign Out</span>
              </Button>
            </div>

            {/* Bottom row - Balance, Currency, Admin */}
            <div className="flex items-center gap-2 flex-wrap">
              <Card className="flex-1 min-w-[140px] bg-gradient-to-r from-primary/10 to-accent/10 border-primary/20">
                <CardContent className="p-3 flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Balance</p>
                    <p className="text-lg font-bold truncate">{formatCurrency(balance)}</p>
                  </div>
                </CardContent>
              </Card>

              {isAdmin && (
                <Button 
                  onClick={() => navigate("/admin")} 
                  variant="default" 
                  size="sm" 
                  className="shrink-0 bg-gradient-to-r from-primary to-accent"
                >
                  <Shield className="h-4 w-4 mr-2" />
                  Admin
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-3 md:px-4 py-4 md:py-8">
        <Tabs defaultValue="services" className="space-y-4 md:space-y-6">
          <TabsList className="w-full overflow-x-auto flex md:grid md:grid-cols-5 md:max-w-3xl h-auto p-1">
            <TabsTrigger value="services" className="flex-1 md:flex-initial whitespace-nowrap px-3 py-2 text-sm">
              Services
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex-1 md:flex-initial whitespace-nowrap px-3 py-2 text-sm">
              Orders
            </TabsTrigger>
            <TabsTrigger value="funds" className="flex-1 md:flex-initial whitespace-nowrap px-3 py-2 text-sm">
              Add Funds
            </TabsTrigger>
            <TabsTrigger value="requests" className="flex-1 md:flex-initial whitespace-nowrap px-3 py-2 text-sm">
              Requests
            </TabsTrigger>
            <TabsTrigger value="transactions" className="flex-1 md:flex-initial whitespace-nowrap px-3 py-2 text-sm">
              <Receipt className="h-4 w-4 md:mr-2" />
              <span className="hidden md:inline">Transactions</span>
              <span className="md:hidden">Txns</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="services" className="space-y-4">
            <Services 
              userId={user!.id} 
              balance={balance} 
              onOrderPlaced={refreshBalance}
              currency={currency}
              currencySymbol={CURRENCY_SYMBOLS[currency]}
              currencyRate={CURRENCY_RATES[currency]}
            />
          </TabsContent>

          <TabsContent value="orders">
            <OrderHistory userId={user!.id} />
          </TabsContent>

          <TabsContent value="funds">
            <AddFunds userId={user!.id} onFundsAdded={refreshBalance} />
          </TabsContent>

          <TabsContent value="requests">
            <FundRequestHistory userId={user!.id} />
          </TabsContent>

          <TabsContent value="transactions">
            <TransactionHistory userId={user!.id} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Dashboard;
