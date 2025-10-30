import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Shield, Plus, Minus } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const Admin = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [fundRequests, setFundRequests] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [adminNote, setAdminNote] = useState("");
  const [processingRequest, setProcessingRequest] = useState(false);
  const [commissionRate, setCommissionRate] = useState("20");
  const [updatingCommission, setUpdatingCommission] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [processingAdjustment, setProcessingAdjustment] = useState(false);

  useEffect(() => {
    checkAdmin();
  }, []);

  const checkAdmin = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/auth");
      return;
    }

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .single();

    if (!roleData) {
      toast.error("Access denied. Admin only.");
      navigate("/dashboard");
      return;
    }

    setIsAdmin(true);
    await fetchData();
    setLoading(false);
  };

  const fetchData = async () => {
    console.log("Fetching admin data...");
    
    // Fetch fund requests with user email from profiles
    const { data: requests, error: requestsError } = await supabase
      .from("fund_requests")
      .select("*")
      .order("created_at", { ascending: false });
    
    console.log("Fund requests:", requests);
    console.log("Fund requests error:", requestsError);
    
    if (requestsError) {
      console.error("Error fetching fund requests:", requestsError);
      toast.error("Failed to load fund requests");
    }
    
    // Fetch user emails separately for each request
    if (requests) {
      const requestsWithEmails = await Promise.all(
        requests.map(async (request) => {
          const { data: profile } = await supabase
            .from("profiles")
            .select("email")
            .eq("id", request.user_id)
            .single();
          
          return {
            ...request,
            profiles: profile
          };
        })
      );
      setFundRequests(requestsWithEmails);
    } else {
      setFundRequests([]);
    }

    // Fetch users with balances
    const { data: usersData, error: usersError } = await supabase
      .from("user_balances")
      .select("*");
    
    console.log("Users data:", usersData);
    console.log("Users error:", usersError);
    
    if (usersError) {
      console.error("Error fetching users:", usersError);
      toast.error("Failed to load users");
    }
    
    // Fetch user profiles separately
    if (usersData) {
      const usersWithProfiles = await Promise.all(
        usersData.map(async (user) => {
          const { data: profile } = await supabase
            .from("profiles")
            .select("email, full_name")
            .eq("id", user.user_id)
            .single();
          
          return {
            ...user,
            profiles: profile
          };
        })
      );
      setUsers(usersWithProfiles);
    } else {
      setUsers([]);
    }

    // Fetch all orders
    const { data: ordersData } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    setOrders(ordersData || []);

    // Fetch commission setting
    const { data: settingsData } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", "default_commission_percentage")
      .single();
    if (settingsData) {
      setCommissionRate(settingsData.setting_value);
    }
  };

  const handleApproveFund = async (requestId: string, action: "approve" | "reject") => {
    setProcessingRequest(true);
    try {
      const { error } = await supabase.functions.invoke("admin-fund-approve", {
        body: {
          requestId,
          action,
          adminNote,
        },
      });

      if (error) throw error;

      toast.success(`Fund request ${action}d successfully`);
      setSelectedRequest(null);
      setAdminNote("");
      await fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to process request");
    } finally {
      setProcessingRequest(false);
    }
  };

  const handleAdjustWallet = async (userId: string, amount: number, type: "add" | "deduct", reason: string) => {
    setProcessingAdjustment(true);
    try {
      const { error } = await supabase.functions.invoke("admin-wallet-adjust", {
        body: {
          userId,
          amount,
          type,
          reason,
        },
      });

      if (error) throw error;

      toast.success("Wallet adjusted successfully");
      setSelectedUser(null);
      setAdjustAmount("");
      setAdjustReason("");
      await fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to adjust wallet");
    } finally {
      setProcessingAdjustment(false);
    }
  };

  const handleUpdateCommission = async () => {
    setUpdatingCommission(true);
    try {
      const { error } = await supabase.functions.invoke("admin-commission-settings", {
        body: {
          defaultCommission: parseFloat(commissionRate),
        },
      });

      if (error) throw error;

      toast.success("Commission rate updated successfully");
    } catch (error: any) {
      toast.error(error.message || "Failed to update commission");
    } finally {
      setUpdatingCommission(false);
    }
  };

  const totalCommissionEarned = orders.reduce((sum, order) => sum + parseFloat(order.commission_amount || 0), 0);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" onClick={() => navigate("/dashboard")}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <div className="flex items-center gap-2">
                <Shield className="h-6 w-6 text-primary" />
                <h1 className="text-2xl font-bold">Admin Panel</h1>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="requests" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5 max-w-3xl">
            <TabsTrigger value="requests">Fund Requests</TabsTrigger>
            <TabsTrigger value="users">User Wallets</TabsTrigger>
            <TabsTrigger value="allUsers">All Users</TabsTrigger>
            <TabsTrigger value="commission">Commission</TabsTrigger>
            <TabsTrigger value="stats">Statistics</TabsTrigger>
          </TabsList>

          <TabsContent value="requests">
            <Card>
              <CardHeader>
                <CardTitle>Pending Fund Requests</CardTitle>
                <CardDescription>Review and approve user fund deposit requests</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Payment Method</TableHead>
                      <TableHead>Transaction ID</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fundRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>{request.profiles?.email || "Unknown"}</TableCell>
                        <TableCell>₹{parseFloat(request.amount).toFixed(2)}</TableCell>
                        <TableCell>{request.payment_method}</TableCell>
                        <TableCell className="max-w-[200px] truncate">{request.transaction_id}</TableCell>
                        <TableCell>{new Date(request.created_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <Badge variant={request.status === "approved" ? "default" : request.status === "rejected" ? "destructive" : "secondary"}>
                            {request.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {request.status === "pending" && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => handleApproveFund(request.id, "approve")}
                                disabled={processingRequest}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleApproveFund(request.id, "reject")}
                                disabled={processingRequest}
                              >
                                Reject
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle>User Wallets</CardTitle>
                <CardDescription>Manage user balances - Add or deduct funds</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Balance</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>{user.profiles?.email || "Unknown"}</TableCell>
                        <TableCell>₹{parseFloat(user.balance).toFixed(2)}</TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => setSelectedUser(user)}
                            >
                              Manage
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {selectedUser && (
                  <div className="mt-6 p-4 border rounded-lg bg-muted/50">
                    <h3 className="font-semibold mb-4">
                      Adjust Wallet for {selectedUser.profiles?.email}
                    </h3>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="adjustAmount">Amount (₹ INR)</Label>
                        <Input
                          id="adjustAmount"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Enter amount"
                          value={adjustAmount}
                          onChange={(e) => setAdjustAmount(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="adjustReason">Reason</Label>
                        <Textarea
                          id="adjustReason"
                          placeholder="Enter reason for adjustment"
                          value={adjustReason}
                          onChange={(e) => setAdjustReason(e.target.value)}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="default"
                          disabled={!adjustAmount || !adjustReason || processingAdjustment}
                          onClick={() =>
                            handleAdjustWallet(
                              selectedUser.user_id,
                              parseFloat(adjustAmount),
                              "add",
                              adjustReason
                            )
                          }
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Add Funds
                        </Button>
                        <Button
                          variant="destructive"
                          disabled={!adjustAmount || !adjustReason || processingAdjustment}
                          onClick={() =>
                            handleAdjustWallet(
                              selectedUser.user_id,
                              parseFloat(adjustAmount),
                              "deduct",
                              adjustReason
                            )
                          }
                        >
                          <Minus className="h-4 w-4 mr-2" />
                          Deduct Funds
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setSelectedUser(null);
                            setAdjustAmount("");
                            setAdjustReason("");
                          }}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="allUsers">
            <Card>
              <CardHeader>
                <CardTitle>All Registered Users</CardTitle>
                <CardDescription>View all users and their order history</CardDescription>
              </CardHeader>
              <CardContent className="space-y-8">
                {users.map((user) => {
                  const userOrders = orders.filter(o => o.user_id === user.user_id);
                  return (
                    <div key={user.id} className="space-y-4 pb-6 border-b last:border-b-0">
                      <div className="bg-muted/50 p-4 rounded-lg">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div>
                            <p className="text-sm text-muted-foreground">Name</p>
                            <p className="font-medium">{user.profiles?.full_name || "Not provided"}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Email</p>
                            <p className="font-medium">{user.profiles?.email || "Unknown"}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Balance</p>
                            <p className="font-medium">₹{parseFloat(user.balance).toFixed(2)}</p>
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Total Orders</p>
                            <p className="font-medium">{userOrders.length}</p>
                          </div>
                        </div>
                      </div>
                      
                      {userOrders.length > 0 && (
                        <div>
                          <h4 className="font-semibold mb-2">Order History</h4>
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Service ID</TableHead>
                                <TableHead>Link</TableHead>
                                <TableHead>Quantity</TableHead>
                                <TableHead>Amount</TableHead>
                                <TableHead>Status</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {userOrders.map((order) => (
                                <TableRow key={order.id}>
                                  <TableCell>{new Date(order.created_at).toLocaleDateString()}</TableCell>
                                  <TableCell>{order.service_id}</TableCell>
                                  <TableCell className="max-w-[200px] truncate">{order.link}</TableCell>
                                  <TableCell>{order.quantity}</TableCell>
                                  <TableCell>₹{parseFloat(order.amount).toFixed(2)}</TableCell>
                                  <TableCell>
                                    <Badge variant={
                                      order.status?.toLowerCase().includes('complete') ? 'default' :
                                      order.status?.toLowerCase().includes('pending') ? 'secondary' :
                                      order.status?.toLowerCase().includes('processing') ? 'secondary' :
                                      'destructive'
                                    }>
                                      {order.status}
                                    </Badge>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="commission">
            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Commission Settings</CardTitle>
                  <CardDescription>Configure default commission rate</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="commissionRate">Default Commission Rate (%)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="commissionRate"
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={commissionRate}
                        onChange={(e) => setCommissionRate(e.target.value)}
                      />
                      <Button onClick={handleUpdateCommission} disabled={updatingCommission}>
                        {updatingCommission ? "Updating..." : "Update"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="stats">
            <div className="grid gap-6 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle>Total Commission Earned</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-primary">₹{totalCommissionEarned.toFixed(2)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Total Orders</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-primary">{orders.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>Pending Requests</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-primary">
                    {fundRequests.filter((r) => r.status === "pending").length}
                  </p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Admin;