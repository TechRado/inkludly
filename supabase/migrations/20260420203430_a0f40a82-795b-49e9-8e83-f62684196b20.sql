-- Add new care_need_type enum values
ALTER TYPE public.care_need_type ADD VALUE IF NOT EXISTS 'fasd';
ALTER TYPE public.care_need_type ADD VALUE IF NOT EXISTS 'tourette';
ALTER TYPE public.care_need_type ADD VALUE IF NOT EXISTS 'bindungsstoerung';