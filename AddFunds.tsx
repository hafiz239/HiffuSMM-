import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Wallet, AlertCircle, QrCode, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import phonepeQR from "@/assets/phonepe-qr.jpg";

interface AddFundsProps {
  userId: string;
  onFundsAdded: () => void;
}

const AddFunds = ({ userId, onFundsAdded }: AddFundsProps) => {
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("PhonePe");
  const [transactionId, setTransactionId] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!amount || parseFloat(amount) <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    if (!transactionId.trim()) {
      toast.error("Please enter transaction ID");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.functions.invoke("fund-request", {
        body: {
          amount: parseFloat(amount),
          paymentMethod,
          transactionId: transactionId.trim(),
        },
      });

      if (error) throw error;

      toast.success("Fund request submitted! Waiting for admin approval.");
      setAmount("");
      setTransactionId("");
      onFundsAdded();
    } catch (error: any) {
      toast.error(error.message || "Failed to submit fund request");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* QR Code Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Scan & Pay
          </CardTitle>
          <CardDescription>Scan the QR code to make payment</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          <img 
            src={phonepeQR} 
            alt="PhonePe Payment QR Code" 
            className="w-full max-w-sm rounded-lg shadow-lg border"
          />
          <div className="text-center space-y-2 w-full">
            <p className="text-sm text-muted-foreground">Scan using PhonePe, Google Pay, or Paytm</p>
            <div className="bg-muted p-3 rounded-lg">
              <p className="text-xs text-muted-foreground">UPI ID</p>
              <p className="text-lg font-bold">******4856</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Form Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5" />
            Add Funds to Wallet
          </CardTitle>
          <CardDescription>Enter amount in INR and submit payment proof</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount (₹ INR)</Label>
              <Input
                id="amount"
                type="number"
                min="1"
                step="1"
                placeholder="Enter amount in INR"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">Enter any amount you want to add</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="paymentMethod">Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger id="paymentMethod">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PhonePe">PhonePe</SelectItem>
                  <SelectItem value="Google Pay">Google Pay</SelectItem>
                  <SelectItem value="Paytm">Paytm</SelectItem>
                  <SelectItem value="UPI">UPI</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="transactionId">Transaction ID / UTR Number</Label>
              <Input
                id="transactionId"
                type="text"
                placeholder="Enter transaction ID from your payment app"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                required
              />
              <p className="text-xs text-muted-foreground">
                Find this in your payment app's transaction history
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Fund Request"
              )}
            </Button>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <p className="font-semibold mb-2">How it works:</p>
                <ol className="text-sm space-y-1 list-decimal list-inside">
                  <li>Scan the QR code using any UPI payment app</li>
                  <li>Enter the amount in INR you want to add</li>
                  <li>Complete the payment</li>
                  <li>Copy the transaction ID from your payment app</li>
                  <li>Enter the transaction ID above and submit</li>
                  <li>Admin will verify and approve your request</li>
                </ol>
              </AlertDescription>
            </Alert>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default AddFunds;