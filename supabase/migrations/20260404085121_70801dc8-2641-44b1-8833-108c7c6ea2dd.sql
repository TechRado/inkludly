
-- Enum for the 5 clusters
CREATE TYPE public.care_need_category AS ENUM (
  'neurodivergenz',
  'kognition_entwicklung',
  'koerper_mobilitaet',
  'medizinische_begleitung',
  'sinne_kommunikation'
);

-- Enum for all specific need types
CREATE TYPE public.care_need_type AS ENUM (
  'autismus_spektrum',
  'adhs_ads',
  'sozial_emotionale_stoerungen',
  'trisomie_21',
  'geistige_behinderung',
  'globale_entwicklungsverzoegerung',
  'lernbehinderungen',
  'cerebralparese',
  'rollstuhl_nutzer',
  'spina_bifida',
  'fehlbildungen_dysmelien',
  'muskelerkrankungen',
  'epilepsie',
  'diabetes_typ1',
  'chronische_erkrankungen',
  'schwere_allergien',
  'hoerschaedigung_gehoerlosigkeit',
  'sehbehinderung_blindheit',
  'unterstuetzte_kommunikation'
);

-- Reference catalog
CREATE TABLE public.care_needs_catalog (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category care_need_category NOT NULL,
  need_type care_need_type NOT NULL UNIQUE,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE public.care_needs_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Catalog is publicly viewable"
  ON public.care_needs_catalog FOR SELECT
  USING (true);

-- Sitter competencies
CREATE TABLE public.sitter_care_competencies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sitter_profile_id UUID NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  care_need_type care_need_type NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(sitter_profile_id, care_need_type)
);

ALTER TABLE public.sitter_care_competencies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Competencies are publicly viewable"
  ON public.sitter_care_competencies FOR SELECT
  USING (true);

CREATE POLICY "Sitters can insert own competencies"
  ON public.sitter_care_competencies FOR INSERT
  WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Sitters can delete own competencies"
  ON public.sitter_care_competencies FOR DELETE
  USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));

-- Child care needs
CREATE TABLE public.child_care_needs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  child_id UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  care_need_type care_need_type NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(child_id, care_need_type)
);

ALTER TABLE public.child_care_needs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents can view own child needs"
  ON public.child_care_needs FOR SELECT
  USING (
    child_id IN (SELECT id FROM public.children WHERE parent_id = auth.uid())
    OR is_admin(auth.uid())
  );

CREATE POLICY "Parents can insert own child needs"
  ON public.child_care_needs FOR INSERT
  WITH CHECK (
    child_id IN (SELECT id FROM public.children WHERE parent_id = auth.uid())
  );

CREATE POLICY "Parents can delete own child needs"
  ON public.child_care_needs FOR DELETE
  USING (
    child_id IN (SELECT id FROM public.children WHERE parent_id = auth.uid())
  );

-- Seed catalog data
INSERT INTO public.care_needs_catalog (category, need_type, label, sort_order) VALUES
  ('neurodivergenz', 'autismus_spektrum', 'Autismus-Spektrum (ASS)', 1),
  ('neurodivergenz', 'adhs_ads', 'ADHS / ADS', 2),
  ('neurodivergenz', 'sozial_emotionale_stoerungen', 'Sozial-emotionale Entwicklungsstörungen', 3),
  ('kognition_entwicklung', 'trisomie_21', 'Trisomie 21 (Down-Syndrom)', 4),
  ('kognition_entwicklung', 'geistige_behinderung', 'Geistige Behinderung', 5),
  ('kognition_entwicklung', 'globale_entwicklungsverzoegerung', 'Globale Entwicklungsverzögerung', 6),
  ('kognition_entwicklung', 'lernbehinderungen', 'Lernbehinderungen', 7),
  ('koerper_mobilitaet', 'cerebralparese', 'Cerebralparese (CP)', 8),
  ('koerper_mobilitaet', 'rollstuhl_nutzer', 'Rollstuhl-Nutzer', 9),
  ('koerper_mobilitaet', 'spina_bifida', 'Spina Bifida', 10),
  ('koerper_mobilitaet', 'fehlbildungen_dysmelien', 'Fehlbildungen / Dysmelien', 11),
  ('koerper_mobilitaet', 'muskelerkrankungen', 'Muskelerkrankungen', 12),
  ('medizinische_begleitung', 'epilepsie', 'Epilepsie (Notfallmedikation)', 13),
  ('medizinische_begleitung', 'diabetes_typ1', 'Diabetes Typ 1', 14),
  ('medizinische_begleitung', 'chronische_erkrankungen', 'Chronische Erkrankungen (Herz, Lunge/Asthma)', 15),
  ('medizinische_begleitung', 'schwere_allergien', 'Schwere Allergien (Anaphylaxie-Vorsorge)', 16),
  ('sinne_kommunikation', 'hoerschaedigung_gehoerlosigkeit', 'Hörschädigung / Gehörlosigkeit', 17),
  ('sinne_kommunikation', 'sehbehinderung_blindheit', 'Sehbehinderung / Blindheit', 18),
  ('sinne_kommunikation', 'unterstuetzte_kommunikation', 'Unterstützte Kommunikation (UK/Talker/Gebärden)', 19);
