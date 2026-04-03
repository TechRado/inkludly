
-- Enums
CREATE TYPE public.app_role AS ENUM ('eltern', 'fachkraft', 'admin');
CREATE TYPE public.document_status AS ENUM ('pending', 'validated', 'rejected');
CREATE TYPE public.diagnosis_type AS ENUM ('autismus', 'adhs', 'down_syndrom', 'koerperliche_behinderung', 'geistige_behinderung', 'sonstige');
CREATE TYPE public.specialization_type AS ENUM ('autismus_buddy', 'uk_profi', 'krisensicher', 'pflege_erfahren');

-- Timestamp trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Profiles
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  bio TEXT DEFAULT '',
  city TEXT DEFAULT '',
  postal_code TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- User roles (separate table per instructions)
CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer helper functions
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin')
$$;

-- Children (Art. 9 DSGVO protected)
CREATE TABLE public.children (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parent_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  first_name TEXT NOT NULL,
  birth_year INT,
  diagnoses diagnosis_type[] NOT NULL DEFAULT '{}',
  mental_cognitive_needs TEXT[] NOT NULL DEFAULT '{}',
  physical_medical_needs TEXT[] NOT NULL DEFAULT '{}',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.children ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_children_updated_at BEFORE UPDATE ON public.children
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Sitter profiles
CREATE TABLE public.sitter_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL UNIQUE,
  experience_years INT DEFAULT 0,
  hourly_rate NUMERIC(6,2),
  qualifications TEXT DEFAULT '',
  is_highlighted BOOLEAN NOT NULL DEFAULT false,
  highlight_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sitter_profiles ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_sitter_profiles_updated_at BEFORE UPDATE ON public.sitter_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Sitter documents
CREATE TABLE public.sitter_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sitter_profile_id UUID REFERENCES public.sitter_profiles(id) ON DELETE CASCADE NOT NULL,
  file_path TEXT NOT NULL,
  document_type TEXT NOT NULL DEFAULT 'qualification',
  validation_status document_status NOT NULL DEFAULT 'pending',
  validated_at TIMESTAMPTZ,
  validator_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.sitter_documents ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER update_sitter_documents_updated_at BEFORE UPDATE ON public.sitter_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Sitter specializations (junction)
CREATE TABLE public.sitter_profile_specializations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sitter_profile_id UUID REFERENCES public.sitter_profiles(id) ON DELETE CASCADE NOT NULL,
  specialization specialization_type NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(sitter_profile_id, specialization)
);

ALTER TABLE public.sitter_profile_specializations ENABLE ROW LEVEL SECURITY;

-- Helper: get own sitter_profile_id
CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT sp.id FROM public.sitter_profiles sp
  JOIN public.profiles p ON p.id = sp.profile_id
  WHERE p.user_id = _user_id
  LIMIT 1
$$;

-- Profile auto-creation trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ===================== RLS POLICIES =====================

-- profiles
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- user_roles
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));
CREATE POLICY "Users can insert own role" ON public.user_roles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can delete roles" ON public.user_roles FOR DELETE USING (public.is_admin(auth.uid()));

-- children (DSGVO Art. 9)
CREATE POLICY "Parents can view own children" ON public.children FOR SELECT USING (auth.uid() = parent_id OR public.is_admin(auth.uid()));
CREATE POLICY "Parents can insert children" ON public.children FOR INSERT WITH CHECK (auth.uid() = parent_id);
CREATE POLICY "Parents can update own children" ON public.children FOR UPDATE USING (auth.uid() = parent_id OR public.is_admin(auth.uid()));
CREATE POLICY "Parents can delete own children" ON public.children FOR DELETE USING (auth.uid() = parent_id);

-- sitter_profiles
CREATE POLICY "Sitter profiles are publicly viewable" ON public.sitter_profiles FOR SELECT USING (true);
CREATE POLICY "Sitters can insert own profile" ON public.sitter_profiles FOR INSERT
  WITH CHECK (profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "Sitters can update own profile" ON public.sitter_profiles FOR UPDATE
  USING (profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()) OR public.is_admin(auth.uid()));

-- sitter_documents
CREATE POLICY "Sitters can view own docs" ON public.sitter_documents FOR SELECT
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()) OR public.is_admin(auth.uid()));
CREATE POLICY "Sitters can upload docs" ON public.sitter_documents FOR INSERT
  WITH CHECK (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));
CREATE POLICY "Admins can update docs" ON public.sitter_documents FOR UPDATE
  USING (public.is_admin(auth.uid()));

-- sitter_profile_specializations
CREATE POLICY "Specializations are publicly viewable" ON public.sitter_profile_specializations FOR SELECT USING (true);
CREATE POLICY "Sitters can manage own specializations" ON public.sitter_profile_specializations FOR INSERT
  WITH CHECK (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));
CREATE POLICY "Sitters can delete own specializations" ON public.sitter_profile_specializations FOR DELETE
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

-- Storage bucket for sitter documents (private)
INSERT INTO storage.buckets (id, name, public) VALUES ('sitter-documents', 'sitter-documents', false);

CREATE POLICY "Sitters can upload own documents" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'sitter-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Sitters can view own documents" ON storage.objects FOR SELECT
  USING (bucket_id = 'sitter-documents' AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin(auth.uid())));
CREATE POLICY "Admins can view all sitter documents" ON storage.objects FOR SELECT
  USING (bucket_id = 'sitter-documents' AND public.is_admin(auth.uid()));
