
-- Flex chat messages
CREATE TABLE public.flex_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  display_name TEXT NOT NULL,
  wallet_address TEXT,
  message TEXT,
  flex_card JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS (public read, insert with basic validation)
ALTER TABLE public.flex_messages ENABLE ROW LEVEL SECURITY;

-- Anyone can read messages
CREATE POLICY "Anyone can read flex messages"
  ON public.flex_messages FOR SELECT
  USING (true);

-- Anyone can insert messages (public chat, no auth required)
CREATE POLICY "Anyone can post flex messages"
  ON public.flex_messages FOR INSERT
  WITH CHECK (
    display_name IS NOT NULL 
    AND length(display_name) >= 1 
    AND length(display_name) <= 30
    AND (message IS NULL OR length(message) <= 280)
  );

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.flex_messages;
