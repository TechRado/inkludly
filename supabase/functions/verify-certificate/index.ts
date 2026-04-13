import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { document_id, file_path, sitter_profile_id, education_label } = await req.json();

    if (!document_id || !file_path || !sitter_profile_id) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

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
        text: `Analysiere dieses Dokument (Zertifikat/Urkunde/Arbeitszeugnis einer Fachkraft für Kinderbetreuung).

${education_label ? `WICHTIG: Der/die Fachkraft gibt an, dieses Dokument belege die Ausbildung: "${education_label}". Prüfe ob der Dokumentinhalt tatsächlich mit dieser Angabe übereinstimmt und setze education_match entsprechend.` : ""}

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

5. KI-Empfehlung: Basierend auf Qualifikation UND erkannten Fachkompetenzen, formuliere eine kurze Empfehlung (1-2 Sätze), für welche konkreten Betreuungsszenarien diese Fachkraft besonders geeignet ist.

6. education_match: Stimmt der Dokumentinhalt mit der angegebenen Ausbildung "${education_label || "nicht angegeben"}" überein? true/false.

Rufe die Funktion "extract_certificate_data" mit den extrahierten Daten auf.`,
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
            content: `Du bist ein Experte für die Verifizierung von Qualifikationsdokumenten im Bereich Kinderbetreuung und Pflege.
Analysiere das hochgeladene Dokument und extrahiere die relevanten Informationen.

Dokumentkategorie:
- "formal": Staatliche Urkunden, Diplome, IHK-Zertifikate, Berufsabschlüsse
- "informal": Arbeitszeugnisse, Beurteilungen, Fortbildungsnachweise, Teilnahmebescheinigungen

Bei informellen Dokumenten: Lies den gesamten Text sorgfältig und extrahiere ALLE erwähnten Fachkompetenzen, Behinderungsbilder und Praxiserfahrungen als kommagetrennte Stichpunkte für skills_summary.
Bei formalen Dokumenten: skills_summary kann leer bleiben oder die Fachrichtung enthalten.

Bewerte mit dem confidence_score wie sicher du bist, dass das Dokument echt und lesbar ist:
- 80-100: Klar lesbar, sieht authentisch aus
- 50-79: Teilweise lesbar oder unsicher
- 0-49: Kaum lesbar oder verdächtig`,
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
                    description: "Kommagetrennte Stichpunkte der erkannten Fachkompetenzen und Praxiserfahrungen (z.B. 'Autismus-Spektrum, Gebärdensprache, Deeskalationstraining, Schulbegleitung'). Bei formalen Dokumenten kann dies die Fachrichtung sein.",
                  },
                  ai_recommendation: {
                    type: "string",
                    description: "1-2 Sätze Empfehlung, für welche konkreten Betreuungsszenarien die Fachkraft besonders geeignet ist, basierend auf Qualifikation und erkannten Skills.",
                  },
                  education_match: {
                    type: "boolean",
                    description: "true wenn der Dokumentinhalt mit der angegebenen Ausbildung übereinstimmt, false wenn nicht. Bei fehlender Angabe: true.",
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

    // Penalize mismatch: lower confidence by 20 points
    if (!educationMatch && education_label) {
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

    // If auto-verified, also set sitter profile as verified
    if (verificationStatus === "verified") {
      await supabase
        .from("sitter_profiles")
        .update({ is_verified: true })
        .eq("id", sitter_profile_id);
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: extracted,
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
