
CREATE TYPE public.communication_type AS ENUM ('nonverbal', 'verbal', 'talker', 'gebaerden');

ALTER TABLE public.children ADD COLUMN communication_methods communication_type[] NOT NULL DEFAULT '{}';
