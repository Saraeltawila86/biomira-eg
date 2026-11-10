ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS billed_amount numeric;
COMMENT ON COLUMN public.subscriptions.billed_amount IS 'Amount XPay was asked to charge, in billed_currency';