-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (user_id, role)
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- RLS policies for user_roles
CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

-- Create fund_requests table
CREATE TABLE public.fund_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  payment_proof_url TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT,
  approved_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.fund_requests ENABLE ROW LEVEL SECURITY;

-- RLS policies for fund_requests
CREATE POLICY "Users can view own fund requests"
  ON public.fund_requests FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own fund requests"
  ON public.fund_requests FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all fund requests"
  ON public.fund_requests FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update fund requests"
  ON public.fund_requests FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- Add commission fields to services
ALTER TABLE public.services 
ADD COLUMN commission_percentage NUMERIC DEFAULT 20.00 CHECK (commission_percentage >= 0);

-- Add commission field to orders
ALTER TABLE public.orders
ADD COLUMN commission_amount NUMERIC DEFAULT 0;

-- Create system_settings table
CREATE TABLE public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT UNIQUE NOT NULL,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- RLS policies for system_settings
CREATE POLICY "Anyone can view settings"
  ON public.system_settings FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage settings"
  ON public.system_settings FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Insert default commission rate
INSERT INTO public.system_settings (setting_key, setting_value)
VALUES ('default_commission_percentage', '20');

-- Update transactions table to allow admin inserts
CREATE POLICY "Admins can insert transactions"
  ON public.transactions FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Allow admins to view all user balances
CREATE POLICY "Admins can view all balances"
  ON public.user_balances FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

-- Allow admins to update balances
CREATE POLICY "Admins can update balances"
  ON public.user_balances FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

-- Create trigger for fund_requests updated_at
CREATE TRIGGER update_fund_requests_updated_at
  BEFORE UPDATE ON public.fund_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();