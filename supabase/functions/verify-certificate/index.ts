import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import {
  SIGNED_URL_TTL_SECONDS,
  CERTIFICATE_REVIEW_WINDOW_SECONDS,
  aiSuggestionDecision,
  callerMayAccessDocument,
  certificateAiReviewEnabled,
  certificateRateLimitAllows,
  corsHeadersFor,
  isUuid,
  nextDocumentStatus,
  reviewRoute,
  storedDocumentType,
} from "../_shared/certificateVerification.ts";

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
- Dauer der Tätigkeit und den Zeitraum
- Konkrete pflegerische oder pädagogische Tätigkeiten
- Die ausstellende Stelle
Setze document_category immer auf "informal".
Bei Arbeitszeugnissen: Lies den gesamten Text und fasse Tätigkeiten, Dauer und fachliche Aufgaben als kommagetrennte Stichpunkte für skills_summary. Übernimm keine Gesundheitsdaten.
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
- 0-49: Kaum lesbar oder verdächtig

Das Ergebnis ist ein Vorschlag für die manuelle Prüfung. Setze niemanden als verifiziert.`;
}

function getUserPrompt(documentType: string, educationLabel?: string): string {
  const typeLabels: Record<string, string> = {
    arbeitszeugnis: "Arbeitszeugnis / Referenz",
    erste_hilfe_kind: "Erste Hilfe am Kind",
    spezial_zertifikat: "Spezial-Zertifikat",
    qualification: "Qualifikationsdokument",
  };

  const docLabel = typeLabels[documentType] || "Qualifikationsdokument";

  if (documentType === "arbeitszeugnis") {
    return `Analysiere dieses Arbeitszeugnis/Referenzschreiben einer Fachkraft für Kinderbetreuung.

Fokus:
1. Extrahiere den Namen, die ausstellende Institution und das Datum.
2. Fasse die genannten Tätigkeiten zusammen. Übernimm keine Gesundheitsdaten.
3. Extrahiere die Tätigkeitsdauer und den Umfang der Erfahrung.
4. Schreibe Tätigkeiten und Dauer in skills_summary, ohne Gesundheitsdaten.
5. Setze document_category auf "informal".
6. KI-Empfehlung: Für welche Betreuungssituationen ist die Fachkraft anhand von Tätigkeit und Dauer geeignet? Ohne Gesundheitsdaten.
7. education_match: true (bei Arbeitszeugnissen immer true).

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

5. KI-Empfehlung: Basierend auf Qualifikation UND erkannten Fachkompetenzen, formuliere eine kurze Empfehlung (1-2 Sätze). Das bleibt ein Vorschlag zur manuellen Prüfung.

6. education_match: Stimmt der Dokumentinhalt mit der angegebenen Ausbildung "${educationLabel || "nicht angegeben"}" überein? true/false.

Rufe die Funktion "extract_certificate_data" mit den extrahierten Daten auf.`;
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(req.headers.get("Origin")), "Content-Type": "application/json" },
  });
}

function internalError(req: Request, logLabel: string, err?: unknown): Response {
  const detail = err instanceof Error ? err.message : err ? String(err) : "";
  console.error(logLabel, detail);
  return json(req, { error: "Internal error" }, 500);
}

type StoredSuggestion = {
  qualification_type: string | null;
  confidence_score: number | null;
  education_match: boolean | null;
  document_category: string | null;
  ai_recommendation: string | null;
};

function suggestionBody(row: StoredSuggestion, suggested: string[], idempotent: boolean) {
  return {
    success: true,
    manual_review: false,
    suggestion_only: true,
    idempotent,
    data: {
      qualification_type: row.qualification_type,
      confidence_score: row.confidence_score ?? 0,
      education_match: row.education_match !== false,
      document_category: row.document_category || "formal",
      ai_recommendation: row.ai_recommendation,
    },
    suggested_competencies: suggested,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeadersFor(req.headers.get("Origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json(req, { error: "Unauthorized" }, 401);
    }
    const token = authHeader.slice("Bearer ".length);

    const authClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !userData?.user) {
      return json(req, { error: "Unauthorized" }, 401);
    }
    const authUserId = userData.user.id;

    let body: { document_id?: unknown };
    try {
      body = await req.json();
    } catch {
      return json(req, { error: "Invalid JSON" }, 400);
    }

    // file_path, sitter_profile_id, document_type and education_label from the
    // client are ignored. They are taken from the document row after the
    // ownership check below.
    const documentId = body?.document_id;
    if (!isUuid(documentId)) {
      return json(req, { error: "document_id is required" }, 400);
    }

    // Ownership is resolved with the caller's JWT so RLS hides other people's
    // documents. service_role is used only after this check, for writes the
    // sitter is not allowed to do.
    const { data: doc, error: docErr } = await authClient
      .from("sitter_documents")
      .select("id, file_path, document_type, education_label, sitter_profile_id, validation_status")
      .eq("id", documentId)
      .maybeSingle();

    if (docErr) {
      return internalError(req, "verify-certificate document lookup failed", docErr.message);
    }
    if (!doc) {
      return json(req, { error: "Forbidden" }, 403);
    }

    const { data: sitter, error: sitterErr } = await authClient
      .from("sitter_profiles")
      .select("id, profile_id")
      .eq("id", doc.sitter_profile_id)
      .maybeSingle();

    if (sitterErr) {
      return internalError(req, "verify-certificate profile lookup failed", sitterErr.message);
    }
    if (!sitter) {
      return json(req, { error: "Forbidden" }, 403);
    }

    const { data: profile, error: profileErr } = await authClient
      .from("profiles")
      .select("user_id")
      .eq("id", sitter.profile_id)
      .maybeSingle();

    if (profileErr) {
      return internalError(req, "verify-certificate owner lookup failed", profileErr.message);
    }

    const filePath = doc.file_path;
    if (!callerMayAccessDocument({
      authUserId,
      ownerUserId: profile?.user_id,
      filePath,
    })) {
      return json(req, { error: "Forbidden" }, 403);
    }

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    if (!serviceRoleKey || !supabaseUrl) {
      return internalError(req, "verify-certificate service credentials missing");
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const since = new Date(Date.now() - CERTIFICATE_REVIEW_WINDOW_SECONDS * 1000).toISOString();
    const { count, error: rateError } = await supabase
      .from("certificate_review_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", authUserId)
      .gte("created_at", since);
    if (rateError) {
      return internalError(req, "verify-certificate rate limit lookup failed", rateError.message);
    }
    if (!certificateRateLimitAllows(count ?? 0)) {
      return json(req, { error: "Zu viele Prüfungen. Bitte später erneut versuchen." }, 429);
    }
    const { error: rateInsertError } = await supabase
      .from("certificate_review_attempts")
      .insert({ user_id: authUserId });
    if (rateInsertError) {
      return internalError(req, "verify-certificate rate limit insert failed", rateInsertError.message);
    }

    const educationLabel = doc.education_label || undefined;
    const docType = storedDocumentType({
      documentType: doc.document_type,
      educationLabel,
      filePath,
    });
    const aiEnabled = certificateAiReviewEnabled(Deno.env.get("CERTIFICATE_AI_REVIEW_ENABLED"));

    // The stored upload row decides the type. A client value of qualification
    // cannot pull a Führungszeugnis into the model. With the flag off, nothing
    // is sent to the model.
    if (reviewRoute({
      aiEnabled,
      documentType: doc.document_type,
      educationLabel,
      filePath,
    }) === "manual_review") {
      return json(req, {
        success: true,
        manual_review: true,
        suggestion_only: false,
        idempotent: true,
        message: !aiEnabled
          ? "Die KI-Prüfung ist aus. Das Dokument geht in die manuelle Admin-Prüfung."
          : "Erweiterte Führungszeugnisse werden manuell geprüft und nicht an die KI übermittelt.",
      });
    }

    const { data: existingVerification, error: existingErr } = await authClient
      .from("sitter_verifications")
      .select("qualification_type, confidence_score, education_match, document_category, ai_recommendation")
      .eq("document_id", doc.id)
      .limit(1)
      .maybeSingle();

    if (existingErr) {
      return internalError(req, "verify-certificate existing verification lookup failed", existingErr.message);
    }
    if (existingVerification) {
      return json(req, suggestionBody(existingVerification, [], true));
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return internalError(req, "verify-certificate AI key missing");
    }

    const { data: signedUrlData, error: urlError } = await authClient.storage
      .from("sitter-documents")
      .createSignedUrl(filePath, SIGNED_URL_TTL_SECONDS);

    if (urlError || !signedUrlData?.signedUrl) {
      return internalError(req, "verify-certificate signed url failed", urlError?.message);
    }

    const fileUrl = signedUrlData.signedUrl;
    const ext = filePath.split(".").pop()?.toLowerCase() || "";
    const isImage = ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);
    const isPdf = ext === "pdf";

    const userContent: unknown[] = [
      {
        type: "text",
        text: getUserPrompt(docType, educationLabel),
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
        return json(req, { error: "Rate limit erreicht, bitte später erneut versuchen." }, 429);
      }
      if (aiResponse.status === 402) {
        return json(req, { error: "Guthaben aufgebraucht." }, 402);
      }
      return internalError(req, "verify-certificate AI gateway error", String(aiResponse.status));
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return internalError(req, "verify-certificate AI returned no structured data");
    }

    const extracted = JSON.parse(toolCall.function.arguments);
    const decision = aiSuggestionDecision({
      confidenceScore: extracted.confidence_score,
      educationMatch: extracted.education_match,
      educationLabel,
      documentType: docType,
    });

    const { error: insertError } = await supabase.from("sitter_verifications").insert({
      sitter_profile_id: doc.sitter_profile_id,
      document_id: doc.id,
      full_name: extracted.full_name || null,
      qualification_type: extracted.qualification_type || null,
      issue_date: extracted.issue_date || null,
      issuing_institution: extracted.issuing_institution || null,
      confidence_score: decision.confidenceScore,
      document_category: extracted.document_category || "formal",
      skills_summary: extracted.skills_summary || null,
      ai_recommendation: extracted.ai_recommendation || null,
      education_match: decision.educationMatch,
      status: decision.verificationStatus,
      verification_source: decision.verificationSource,
    });

    if (insertError) {
      if (insertError.code === "23505") {
        const { data: raced } = await authClient
          .from("sitter_verifications")
          .select("qualification_type, confidence_score, education_match, document_category, ai_recommendation")
          .eq("document_id", doc.id)
          .limit(1)
          .maybeSingle();
        if (raced) {
          return json(req, suggestionBody(raced, [], true));
        }
      }
      return internalError(req, "verify-certificate insert failed", insertError.message);
    }

    if (decision.profileUpdate !== null) {
      throw new Error("AI suggestion must not update the sitter profile");
    }

    const documentStatus = nextDocumentStatus(doc.validation_status);
    if (documentStatus) {
      const { error: statusError } = await supabase
        .from("sitter_documents")
        .update({ validation_status: documentStatus })
        .eq("id", doc.id)
        .eq("sitter_profile_id", doc.sitter_profile_id)
        .in("validation_status", ["pending", "ai_checked"]);
      if (statusError) {
        return internalError(req, "verify-certificate document status update failed", statusError.message);
      }
    }

    const suggestedCompetencies = mapSkillsToCompetencies(extracted.skills_summary || "");
    let newSuggestions: string[] = [];
    if (suggestedCompetencies.length > 0) {
      const { data: existingComps } = await supabase
        .from("sitter_care_competencies")
        .select("care_need_type")
        .eq("sitter_profile_id", doc.sitter_profile_id);

      const existingTypes = new Set((existingComps || []).map((c: { care_need_type: string }) => c.care_need_type));
      newSuggestions = suggestedCompetencies.filter((ct) => !existingTypes.has(ct));
      for (const ct of newSuggestions) {
        await supabase.from("ai_skill_suggestions").upsert(
          {
            sitter_profile_id: doc.sitter_profile_id,
            care_need_type: ct,
            source_document_id: doc.id,
            accepted: false,
          },
          { onConflict: "sitter_profile_id,care_need_type" },
        );
      }
    }

    return json(req, suggestionBody({
      qualification_type: extracted.qualification_type || null,
      confidence_score: decision.confidenceScore,
      education_match: decision.educationMatch,
      document_category: extracted.document_category || "formal",
      ai_recommendation: extracted.ai_recommendation || null,
    }, newSuggestions, false));
  } catch (e) {
    return internalError(req, "verify-certificate error", e);
  }
});
