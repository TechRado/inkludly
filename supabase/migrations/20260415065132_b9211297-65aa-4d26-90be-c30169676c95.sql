
-- Sitter: native_languages hinzufügen
ALTER TABLE sitter_profiles
  ADD COLUMN native_languages text[] NOT NULL DEFAULT '{}';

-- Eltern-Profil: native_languages hinzufügen  
ALTER TABLE profiles
  ADD COLUMN native_languages text[] NOT NULL DEFAULT '{}';

-- Kinder: eigene Sprachfelder
ALTER TABLE children
  ADD COLUMN native_languages text[] NOT NULL DEFAULT '{}',
  ADD COLUMN languages text[] NOT NULL DEFAULT '{}';
