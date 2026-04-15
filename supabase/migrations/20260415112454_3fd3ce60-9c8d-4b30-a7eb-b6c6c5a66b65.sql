ALTER TABLE profiles ADD COLUMN is_pioneer boolean NOT NULL DEFAULT true;
ALTER TABLE profiles ADD COLUMN pioneer_status text NOT NULL DEFAULT 'Pionier der ersten Stunde';