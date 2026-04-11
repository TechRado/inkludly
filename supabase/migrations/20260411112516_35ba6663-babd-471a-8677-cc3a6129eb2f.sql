ALTER TABLE profiles ADD COLUMN IF NOT EXISTS external_spent numeric DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS budget_boost_active boolean DEFAULT false;