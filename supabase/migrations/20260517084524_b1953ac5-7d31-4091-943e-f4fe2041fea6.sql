-- ── 1. Neue Enum-Werte für care_need_type ────────────────────────────────
DO $$
DECLARE
  v text;
  new_values text[] := ARRAY[
    -- Neurodivergenz
    'autismus_klassisch',
    'adhs', 'ads',
    'geistige_mild', 'geistige_moderat', 'geistige_schwer', 'geistige_profound',
    'entwicklungsverzoegerung_sprache', 'entwicklungsverzoegerung_motor', 'entwicklungsverzoegerung_kognitiv',
    'emotional_sozial',
    'angststoerung', 'verhaltensaufaelligkeiten', 'selektiver_mutismus',
    'fasd_syndrome', 'fasd_partial', 'fasd_neurodevelopmental',
    'tourette_motor', 'tourette_vocal',
    -- Körper
    'cerebralparese_spastisch', 'cerebralparese_athetotisch', 'cerebralparese_ataktisch',
    'rollstuhl_vollstaendig', 'rollstuhl_partial', 'rollstuhl_elektro',
    'laehmung_vollstaendig', 'laehmung_teilweise', 'laehmung_spastisch',
    'spina_bifida_offen', 'spina_bifida_verborgen', 'spina_bifida_hydrozephalus',
    'muskeldystrophie', 'sma', 'weitere_muskelerkrankung',
    -- Sinne
    'hoerschaedigung_gehoerenlos', 'hoerschaedigung_schwerhoerig',
    'hoerschaedigung_hoergeraete', 'hoerschaedigung_ci',
    'sehbehinderung_blind', 'sehbehinderung_hochgradig',
    'sehbehinderung_funktional', 'sehbehinderung_hilfsmittel',
    'gebaerdensprache',
    'sprachentwicklung', 'dysarthrie', 'stottern',
    -- Medizinisch
    'epilepsie_generalisiert', 'epilepsie_fokal',
    'epilepsie_haeufigkeit', 'epilepsie_trigger',
    'diabetes_insulin_pen', 'diabetes_insulin_pumpe', 'diabetes_monitoring',
    'allergien_nahrungsmittel', 'allergien_medikament', 'allergien_anaphylaxie',
    'asthma_copd', 'zystische_fibrose', 'herzkrankheit', 'weitere_chronisch',
    'sonde_peg', 'beatmung_cpap', 'katheter', 'wundversorgung', 'weitere_medizinisch'
  ];
BEGIN
  FOREACH v IN ARRAY new_values LOOP
    BEGIN
      EXECUTE format('ALTER TYPE public.care_need_type ADD VALUE IF NOT EXISTS %L', v);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END$$;

-- ── 2. Hierarchie in expand_sitter_competencies aktualisieren ─────────────
CREATE OR REPLACE FUNCTION public.expand_sitter_competencies(_comps text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT ARRAY(
    SELECT DISTINCT v FROM (
      SELECT unnest(_comps) AS v
      UNION
      SELECT sub FROM (VALUES
        -- Neurodivergenz
        ('autismus_spektrum', 'autismus_asperger'),
        ('autismus_spektrum', 'autismus_klassisch'),
        ('autismus_spektrum', 'autismus_non_speaking'),
        ('autismus_spektrum', 'autismus_pda'),
        ('adhs_ads', 'adhs'),
        ('adhs_ads', 'ads'),
        ('geistige_behinderung', 'geistige_mild'),
        ('geistige_behinderung', 'geistige_moderat'),
        ('geistige_behinderung', 'geistige_schwer'),
        ('geistige_behinderung', 'geistige_profound'),
        ('globale_entwicklungsverzoegerung', 'entwicklungsverzoegerung_sprache'),
        ('globale_entwicklungsverzoegerung', 'entwicklungsverzoegerung_motor'),
        ('globale_entwicklungsverzoegerung', 'entwicklungsverzoegerung_kognitiv'),
        ('emotional_sozial', 'angststoerung'),
        ('emotional_sozial', 'verhaltensaufaelligkeiten'),
        ('emotional_sozial', 'selektiver_mutismus'),
        ('emotional_sozial', 'bindungsstoerung'),
        ('fasd', 'fasd_syndrome'),
        ('fasd', 'fasd_partial'),
        ('fasd', 'fasd_neurodevelopmental'),
        ('tourette', 'tourette_motor'),
        ('tourette', 'tourette_vocal'),
        -- Körper
        ('cerebralparese', 'cerebralparese_spastisch'),
        ('cerebralparese', 'cerebralparese_athetotisch'),
        ('cerebralparese', 'cerebralparese_ataktisch'),
        ('rollstuhl_nutzer', 'rollstuhl_vollstaendig'),
        ('rollstuhl_nutzer', 'rollstuhl_partial'),
        ('rollstuhl_nutzer', 'rollstuhl_elektro'),
        ('laehmung', 'laehmung_vollstaendig'),
        ('laehmung', 'laehmung_teilweise'),
        ('laehmung', 'laehmung_spastisch'),
        ('spina_bifida', 'spina_bifida_offen'),
        ('spina_bifida', 'spina_bifida_verborgen'),
        ('spina_bifida', 'spina_bifida_hydrozephalus'),
        ('muskelerkrankungen', 'muskeldystrophie'),
        ('muskelerkrankungen', 'sma'),
        ('muskelerkrankungen', 'weitere_muskelerkrankung'),
        -- Sinne
        ('hoerschaedigung_gehoerlosigkeit', 'hoerschaedigung_gehoerenlos'),
        ('hoerschaedigung_gehoerlosigkeit', 'hoerschaedigung_schwerhoerig'),
        ('hoerschaedigung_gehoerlosigkeit', 'hoerschaedigung_hoergeraete'),
        ('hoerschaedigung_gehoerlosigkeit', 'hoerschaedigung_ci'),
        ('sehbehinderung_blindheit', 'sehbehinderung_blind'),
        ('sehbehinderung_blindheit', 'sehbehinderung_hochgradig'),
        ('sehbehinderung_blindheit', 'sehbehinderung_funktional'),
        ('sehbehinderung_blindheit', 'sehbehinderung_hilfsmittel'),
        ('sprachstoerungen', 'sprachentwicklung'),
        ('sprachstoerungen', 'dysarthrie'),
        ('sprachstoerungen', 'stottern'),
        -- Medizinisch
        ('epilepsie', 'epilepsie_generalisiert'),
        ('epilepsie', 'epilepsie_fokal'),
        ('epilepsie', 'epilepsie_haeufigkeit'),
        ('epilepsie', 'epilepsie_trigger'),
        ('diabetes_typ1', 'diabetes_insulin_pen'),
        ('diabetes_typ1', 'diabetes_insulin_pumpe'),
        ('diabetes_typ1', 'diabetes_monitoring'),
        ('schwere_allergien', 'allergien_nahrungsmittel'),
        ('schwere_allergien', 'allergien_medikament'),
        ('schwere_allergien', 'allergien_anaphylaxie'),
        ('chronische_erkrankungen', 'asthma_copd'),
        ('chronische_erkrankungen', 'zystische_fibrose'),
        ('chronische_erkrankungen', 'herzkrankheit'),
        ('chronische_erkrankungen', 'weitere_chronisch'),
        ('komplexe_med_beduerfnisse', 'sonde_peg'),
        ('komplexe_med_beduerfnisse', 'beatmung_cpap'),
        ('komplexe_med_beduerfnisse', 'katheter'),
        ('komplexe_med_beduerfnisse', 'wundversorgung'),
        ('komplexe_med_beduerfnisse', 'weitere_medizinisch')
      ) AS h(parent, sub)
      WHERE h.parent = ANY(_comps)
    ) x
  );
$function$;