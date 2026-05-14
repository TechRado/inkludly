import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Map of keywords to care_need_type values for automatic skill suggestion
const SKILL_KEYWORD_MAP: Record<string, string[]> = {
  autismus_spektrum: ["autismus", "autist", "ass", "asperger", "teacch", "aba", "autismus-spektrum"],
  adhs_ads: ["adhs", "ads", "aufmerksamkeitsdefizit", "hyperaktiv"],
  sozial_emotionale_stoerungen: ["sozial-emotional", "verhaltensauffällig", "deeskalation", "krisenintervention"],
  trisomie_21: ["trisomie", "down-syndrom", "down syndrom"],
  geistige_behinderung: ["geistige behinderung", "kognitive beeinträchtigung", "intellektuelle behinderung"],
  globale_entwicklungsverzoegerung: ["entwicklungsverzögerung", "entwicklungsrückstand"],
  lernbehinderungen: ["lernbehinderung", "lernschwäche", "lernstörung"],
  cerebralparese: ["cerebralparese", "zerebralparese", "cp", "spastik", "spastisch"],
  rollstuhl_nutzer: ["rollstuhl", "wheelchair", "transfer", "lagerung"],
  spina_bifida: ["spina bifida"],
  fehlbildungen_dysmelien: ["dysmelie", "fehlbildung", "gliedmaßen"],
  muskelerkrankungen: ["muskelerkrankung", "muskeldystrophie", "muskelatrophie", "sma"],
  epilepsie: ["epilepsie", "anfallsleiden", "notfallmedikation", "diazepam"],
  diabetes_typ1: ["diabetes", "insulin", "blutzucker"],
  chronische_erkrankungen: ["asthma", "herzfehler", "chronisch", "mukoviszidose", "tracheostoma"],
  schwere_allergien: ["anaphylaxie", "allergie", "epipen", "notfallset"],
  hoerschaedigung_gehoerlosigkeit: ["hörschädigung", "gehörlos", "cochlea", "hörgerät", "gebärdensprache", "dgs"],
  sehbehinderung_blindheit: ["sehbehinderung", "blind", "sehrest", "braille"],
  unterstuetzte_kommunikation: ["unterstützte kommunikation", "uk", "talker", "gebärden", "metacom", "pecs"],
};

function mapSkillsToCompetencies(skillsSummary: string): string[] {
  if (!skillsSummary) return [];
  const lower = skillsSummary.toLowerCase();
  const matched = new Set<string>();
  for (const [careType, keywords] of Object.entries(SKILL_KEYWORD_MAP)) {
    for (const kw of keywords) {
      if (lower.includes(kw)) {
        matched.add(careType);
        break;
      }
    }
  }
  return Array.from(matched);
}

function getSystemPrompt(documentType: string): string {
  if (documentType === "arbeitszeugnis") {
    return `Du bist ein Experte für die Analyse von Arbeitszeugnissen im Bereich Kinderbetreuung und Pflege.
Fokussiere dich auf die Extraktion von:
- Praxiserfahrungen mit spezifischen Behinderungsbildern
- Dauer der Tätigkeit und genannte Diagnosen
- Konkrete pflegerische/pädagogische Tätigkeiten
Setze document_category immer auf "informal".
Bei Arbeitszeugnissen: Lies den gesamten Text sorgfältig und extrahiere ALLE erwähnten Fachkompetenzen, Behinderungsbilder und Praxiserfahrungen als kommagetrennte Stichpunkte für skills_summary.
Bewerte mit dem confidence_score wie sicher du bist, dass das Dokument echt und lesbar ist:
- 80-100: Klar lesbar, sieht authentisch aus
- 50-79: Teilweise lesbar oder unsicher
- 0-49: Kaum lesbar oder verdächtig`;
  }

  if (documentType === "fuehrungszeugnis") {
    return `Du bist ein Experte für die Prüfung von erweiterten Führungszeugnissen.
Prüfe nur:
- Ob das Dokument ein gültiges erweitertes Führungszeugnis ist
- Ausstellungsdatum und Gültigkeit
- Name der Person
Setze document_category auf "formal". skills_summary kann leer bleiben.
Kein Skills-Matching nötig. Fokus auf Gültigkeit.
Bewerte mit dem confidence_score wie sicher du bist, dass das Dokument echt und lesbar ist:
- 80-100: Klar lesbar, sieht authentisch aus
- 50-79: Teilweise lesbar oder unsicher
- 0-49: Kaum lesbar oder verdächtig`;
  }

  return `Du bist ein Experte für die Verifizierung von Qualifikationsdokumenten im Bereich Kinderbetreuung und Pflege.
Analysiere das hochgeladene Dokument und extrahiere die relevanten Informationen.

Dokumentkategorie:
- "formal": Staatliche Urkunden, Diplome, IHK-Zertifikate, Berufsabschlüsse
- "informal": Arbeitszeugnisse, Beurteilungen, Fortbildungsnachweise, Teilnahmebescheinigungen

Bei informellen Dokumenten: Lies den gesamten Text sorgfältig und extrahiere ALLE erwähnten Fachkompetenzen, Behinderungsbilder und Praxiserfahrungen als kommagetrennte Stichpunkte für skills_summary.
Bei formalen Dokumenten: skills_summary kann leer bleiben oder die Fachrichtung enthalten.

Bewerte mit dem confidence_score wie sicher du bist, dass das Dokument echt und lesbar ist:
- 80-100: Klar lesbar, sieht authentisch aus
- 50-79: Teilweise lesbar oder unsicher
- 0-49: Kaum lesbar oder verdächtig`;
}

function getUserPrompt(documentType: string, educationLabel?: string): string {
  const typeLabels: Record<string, string> = {
    arbeitszeugnis: "Arbeitszeugnis / Referenz",
    fuehrungszeugnis: "Erweitertes Führungszeugnis",
    erste_hilfe_kind: "Erste Hilfe am Kind",
    spezial_zertifikat: "Spezial-Zertifikat",
    qualification: "Qualifikationsdokument",
  };

  const docLabel = typeLabels[documentType] || "Qualifikationsdokument";

  if (documentType === "arbeitszeugnis") {
    return `Analysiere dieses Arbeitszeugnis/Referenzschreiben einer Fachkraft für Kinderbetreuung.

Fokus:
1. Extrahiere den Namen, die ausstellende Institution und das Datum.
2. Analysiere die genannten Tätigkeiten und extrahiere alle Diagnosen/Behinderungsbilder, mit denen die Person gearbeitet hat.
3. Extrahiere die Tätigkeitsdauer und den Umfang der Erfahrung.
4. Schreibe alle gefundenen Fachkompetenzen in skills_summary.
5. Setze document_category auf "informal".
6. KI-Empfehlung: Für welche konkreten Betreuungsszenarien ist diese Fachkraft besonders geeignet?
7. education_match: true (bei Arbeitszeugnissen immer true).

Rufe die Funktion "extract_certificate_data" mit den extrahierten Daten auf.`;
  }

  if (documentType === "fuehrungszeugnis") {
    return `Analysiere dieses erweiterte Führungszeugnis.

1. Prüfe ob es sich um ein gültiges erweitertes Führungszeugnis handelt.
2. Extrahiere Name, Ausstellungsdatum, ausstellende Behörde.
3. confidence_score: Bewerte die Lesbarkeit und Echtheit.
4. skills_summary: leer lassen.
5. ai_recommendation: Kurze Angabe zur Gültigkeit.
6. education_match: true.
7. document_category: "formal".

Rufe die Funktion "extract_certificate_data" mit den extrahierten Daten auf.`;
  }

  return `Analysiere dieses Dokument (${docLabel} einer Fachkraft für Kinderbetreuung).

${educationLabel ? `WICHTIG: Der/die Fachkraft gibt an, dieses Dokument belege die Ausbildung: "${educationLabel}". Prüfe ob der Dokumentinhalt tatsächlich mit dieser Angabe übereinstimmt und setze education_match entsprechend.` : ""}

1. Bestimme zuerst die Dokumentkategorie:
   - "formal": Staatliches Diplom, IHK-Zertifikat, Berufsabschluss-Urkunde, Approbation
   - "informal": Arbeitszeugnis, Beurteilung, Fortbildungsnachweis, Teilnahmebescheinigung, Praktikumszeugnis

2. Extrahiere die Basisdaten (Name, Qualifikation, Datum, Institution).

3. Deep Analysis – Suche gezielt nach Praxiserfahrungen mit spezifischen Behinderungsbildern und Fachkompetenzen:
   - Autismus-Spektrum, Down-Syndrom/Trisomie 21, ADHS/ADS
   - Cerebralparese, Epilepsie, Spina bifida
   - Magensonden-/PEG-Erfahrung, Tracheostoma-Versorgung
   - Gebärdensprache (DGS), Unterstützte Kommunikation (UK), Talker
   - Deeskalationstraining, Krisenintervention
   - Integrationshilfe, Schulbegleitung, Verhinderungspflege
   - Rollstuhlversorgung, Lagerung/Transfer
   - Basale Stimulation, Snoezelen, TEACCH, ABA
   Schreibe alle gefundenen Schwerpunkte als kommagetrennte Stichpunkte in skills_summary.

4. Bewerte mit dem confidence_score wie sicher du bist, dass das Dokument echt und lesbar ist (0-100).

5. KI-Empfehlung: Basierend auf Qualifikation UND erkannten Fachkompetenzen, formuliere eine kurze Empfehlung (1-2 Sätze).

6. education_match: Stimmt der Dokumentinhalt mit der angegebenen Ausbildung "${educationLabel || "nicht angegeben"}" überein? true/false.

Rufe die Funktion "extract_certificate_data" mit den extrahierten Daten auf.`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- Auth: verify JWT and bind userId to the token's subject ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const token = authHeader.slice("Bearer ".length);

    const authClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const authUserId = userData.user.id;

    const { document_id, file_path, sitter_profile_id, education_label, document_type } = await req.json();

    if (!document_id || !file_path || !sitter_profile_id) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const docType = document_type || "qualification";

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // --- Authorization: ensure sitter_profile_id belongs to authenticated user ---
    const { data: ownerCheck, error: ownerErr } = await supabase
      .from("sitter_profiles")
      .select("id, profiles:profile_id(user_id)")
      .eq("id", sitter_profile_id)
      .maybeSingle();

    if (ownerErr || !ownerCheck || (ownerCheck as any).profiles?.user_id !== authUserId) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }


    // Get signed URL for the document
    const { data: signedUrlData, error: urlError } = await supabase.storage
      .from("sitter-documents")
      .createSignedUrl(file_path, 600);

    if (urlError || !signedUrlData) {
      throw new Error("Could not create signed URL: " + urlError?.message);
    }

    const fileUrl = signedUrlData.signedUrl;

    // Determine if it's an image or PDF
    const ext = file_path.split(".").pop()?.toLowerCase() || "";
    const isImage = ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);
    const isPdf = ext === "pdf";

    // Build the message content
    const userContent: any[] = [
      {
        type: "text",
        text: getUserPrompt(docType, education_label),
      },
    ];

    if (isImage) {
      userContent.push({
        type: "image_url",
        image_url: { url: fileUrl },
      });
    } else if (isPdf) {
      userContent.push({
        type: "text",
        text: `Dokument-URL (PDF): ${fileUrl}`,
      });
    } else {
      userContent.push({
        type: "text",
        text: `Dokument-URL: ${fileUrl}`,
      });
    }

    // Call Lovable AI with tool calling for structured output
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: getSystemPrompt(docType),
          },
          {
            role: "user",
            content: userContent,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "extract_certificate_data",
              description: "Extrahierte Daten aus dem Zertifikat/Dokument",
              parameters: {
                type: "object",
                properties: {
                  full_name: {
                    type: "string",
                    description: "Vollständiger Name der Person auf dem Zertifikat",
                  },
                  qualification_type: {
                    type: "string",
                    description: "Art der Qualifikation (z.B. Integrationshelferin, Erzieherin, Heilerziehungspflegerin, Pflegefachkraft)",
                  },
                  issue_date: {
                    type: "string",
                    description: "Ausstellungsdatum im Format TT.MM.JJJJ oder leer wenn nicht erkennbar",
                  },
                  issuing_institution: {
                    type: "string",
                    description: "Name der ausstellenden Institution/Schule/Organisation",
                  },
                  confidence_score: {
                    type: "integer",
                    description: "Confidence-Score 0-100, wie sicher die KI ist dass das Dokument echt und lesbar ist",
                  },
                  document_category: {
                    type: "string",
                    enum: ["formal", "informal"],
                    description: "Kategorie: 'formal' für staatliche Diplome/Zertifikate, 'informal' für Arbeitszeugnisse/Beurteilungen/Fortbildungen",
                  },
                  skills_summary: {
                    type: "string",
                    description: "Kommagetrennte Stichpunkte der erkannten Fachkompetenzen und Praxiserfahrungen",
                  },
                  ai_recommendation: {
                    type: "string",
                    description: "1-2 Sätze Empfehlung, für welche konkreten Betreuungsszenarien die Fachkraft besonders geeignet ist.",
                  },
                  education_match: {
                    type: "boolean",
                    description: "true wenn der Dokumentinhalt mit der angegebenen Ausbildung übereinstimmt, false wenn nicht.",
                  },
                },
                required: [
                  "full_name",
                  "qualification_type",
                  "issue_date",
                  "issuing_institution",
                  "confidence_score",
                  "document_category",
                  "skills_summary",
                  "ai_recommendation",
                  "education_match",
                ],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "extract_certificate_data" } },
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit erreicht, bitte später erneut versuchen." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "Guthaben aufgebraucht." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errText);
      throw new Error("AI gateway error: " + aiResponse.status);
    }

    const aiData = await aiResponse.json();

    // Extract tool call result
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      throw new Error("No structured data returned from AI");
    }

    const extracted = JSON.parse(toolCall.function.arguments);

    // Determine status based on confidence score + education match
    let confidenceScore = extracted.confidence_score ?? 0;
    const educationMatch = extracted.education_match !== false;

    // Penalize mismatch: lower confidence by 20 points (only for qualification docs)
    if (!educationMatch && education_label && docType === "qualification") {
      confidenceScore = Math.max(0, confidenceScore - 20);
    }

    let verificationStatus = "ai_checked";
    let documentStatus: string = "ai_checked";

    if (confidenceScore >= 90 && educationMatch) {
      verificationStatus = "verified";
      documentStatus = "validated";
    } else if (confidenceScore < 80) {
      verificationStatus = "rejected";
      documentStatus = "rejected";
    }

    // Determine verification_source based on document type
    const verificationSource = docType === "arbeitszeugnis" ? "referenz" : "formal";

    // Save to sitter_verifications
    const { error: insertError } = await supabase.from("sitter_verifications").insert({
      sitter_profile_id,
      document_id,
      full_name: extracted.full_name || null,
      qualification_type: extracted.qualification_type || null,
      issue_date: extracted.issue_date || null,
      issuing_institution: extracted.issuing_institution || null,
      confidence_score: confidenceScore,
      document_category: extracted.document_category || "formal",
      skills_summary: extracted.skills_summary || null,
      ai_recommendation: extracted.ai_recommendation || null,
      education_match: educationMatch,
      status: verificationStatus,
      verification_source: verificationSource,
    });

    if (insertError) {
      console.error("Insert error:", insertError);
      throw new Error("Failed to save verification: " + insertError.message);
    }

    // Update document status
    await supabase
      .from("sitter_documents")
      .update({ validation_status: documentStatus })
      .eq("id", document_id);

    // KI-Vorprüfung: setze verification_status auf 'ai_pre_verified' (manuelle Freigabe folgt durch Admin)
    if (verificationStatus === "verified") {
      await supabase
        .from("sitter_profiles")
        .update({
          is_verified: true,
          verification_status: "ai_pre_verified",
        })
        .eq("id", sitter_profile_id);
    } else if (documentStatus === "ai_checked") {
      // Auch Teil-Treffer als KI-vorgeprüft markieren (sofern nicht schon manual_approved)
      const { data: spRow } = await supabase
        .from("sitter_profiles")
        .select("verification_status")
        .eq("id", sitter_profile_id)
        .maybeSingle();
      if (spRow?.verification_status !== "manual_approved") {
        await supabase
          .from("sitter_profiles")
          .update({ verification_status: "ai_pre_verified" })
          .eq("id", sitter_profile_id);
      }
    }

    // --- Skill suggestion logic ---
    const suggestedCompetencies = mapSkillsToCompetencies(extracted.skills_summary || "");

    if (suggestedCompetencies.length > 0) {
      // Check which competencies the sitter already has
      const { data: existingComps } = await supabase
        .from("sitter_care_competencies")
        .select("care_need_type, is_ai_verified")
        .eq("sitter_profile_id", sitter_profile_id);

      const existingTypes = new Set((existingComps || []).map((c: any) => c.care_need_type));
      const needsUpgrade = (existingComps || [])
        .filter((c: any) => suggestedCompetencies.includes(c.care_need_type) && !c.is_ai_verified)
        .map((c: any) => c.care_need_type);

      // Upgrade existing competencies to ai_verified
      for (const ct of needsUpgrade) {
        await supabase
          .from("sitter_care_competencies")
          .update({ is_ai_verified: true })
          .eq("sitter_profile_id", sitter_profile_id)
          .eq("care_need_type", ct);
      }

      // Create suggestions for competencies the sitter doesn't have yet
      const newSuggestions = suggestedCompetencies.filter((ct) => !existingTypes.has(ct));
      if (newSuggestions.length > 0) {
        for (const ct of newSuggestions) {
          await supabase.from("ai_skill_suggestions").upsert(
            {
              sitter_profile_id,
              care_need_type: ct,
              source_document_id: document_id,
              accepted: false,
            },
            { onConflict: "sitter_profile_id,care_need_type" }
          );
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: extracted,
        suggested_competencies: suggestedCompetencies,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (e) {
    console.error("verify-certificate error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
