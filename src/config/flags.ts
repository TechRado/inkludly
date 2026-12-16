/**
 * KI-Dokumentprüfung und die Annahme von KI-Skill-Vorschlägen.
 *
 * Standard aus, bis Alex Opt-in, einen AVV und den Eintrag in Datenschutz.tsx
 * freigibt. Das Server-Flag ist das Env `CERTIFICATE_AI_REVIEW_ENABLED` und
 * muss genau `true` sein. Dieses Frontend-Flag schaltet die Oberfläche.
 * Beide bleiben aus, bis sie zusammen freigegeben werden.
 *
 * #26 ist noch nicht auf main. `AiSkillSuggestions` ist darüber ausgeblendet.
 * Nach dem Merge von #26 müssen `handleAcceptSuggestion` und
 * `handleAcceptAllSuggestions` in `SitterProfile` bei
 * `accept_ai_skill_suggestion` bleiben und diesen Guard behalten.
 * Einen Ablehnen-Knopf gibt es in #26 nicht. Kommt einer dazu, gehört er
 * in `AiSkillSuggestions`, damit dieses Flag ihn mit ausblendet.
 */
export const aiVerificationEnabled = false;
