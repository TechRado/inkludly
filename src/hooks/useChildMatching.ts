import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { decryptField } from "@/lib/encryption";
import { fromPending } from "@/lib/pendingTables";
import { praxisGrund, type PraxisZeile } from "@/lib/rankingGruende";
import { fetchNachweisHaken, KEIN_NACHWEIS } from "@/lib/nachweisHaken";
import { roundedDistanceKm } from "@/lib/sitterSearch";
import { normalizeSkillKeys } from "@/lib/matchingCatalog";
import { sitterGruppe, type AusbildungZeile } from "@/lib/sitterGruppe";

interface ChildWithNeeds {
  id: string;
  first_name: string;
  parent_id: string;
  diagnoses: string[];
  care_needs: string[];
  // #76: Fähigkeiten aus SPECIAL_SKILLS_OPTIONS, die das Kind braucht.
  required_skills: string[];
  parentPostalCode: string | null;
  nativeLanguages: string[];
  languages: string[];
  allergicToPets: boolean;
  smokeSensitive: boolean;
}

export interface MatchedSitter {
  sitter: any;
  matchedNeeds: string[];
  // PLZ-Mittelpunkt zu PLZ-Mittelpunkt, ganze km. Der Server liefert nur
  // Sitter, die alle Bedarfe abdecken und höchstens 50 km entfernt sind.
  distanceKm: number | null;
  languageMatch: {
    sharedLanguages: string[];
    sharedNative: string[];
    hasMatch: boolean;
  };
}

// ok: Ergebnis da (auch leer). missing_plz: keine PLZ im Profil oder die PLZ
// fehlt in plz_geodata, der Server kann dann keine Entfernung rechnen.
// error: Geodaten oder Suche konnten nicht geladen werden.
export type SearchStatus = "ok" | "missing_plz" | "error";

export function useChildMatching() {
  const { user, profile } = useAuth();
  const [children, setChildren] = useState<ChildWithNeeds[]>([]);
  const [childrenLoaded, setChildrenLoaded] = useState(false);
  const [childrenError, setChildrenError] = useState<string | null>(null);
  const [childrenReloadKey, setChildrenReloadKey] = useState(0);
  const [matchedSitters, setMatchedSitters] = useState<MatchedSitter[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [searchStatus, setSearchStatus] = useState<SearchStatus>("ok");
  const [searchReloadKey, setSearchReloadKey] = useState(0);

  const isParentWithChildren = !!user && children.length > 0;

  const retrySearch = () => {
    setSearchStatus("ok");
    setSearchReloadKey((k) => k + 1);
  };

  const reloadChildren = () => {
    setChildrenError(null);
    setChildrenLoaded(false);
    setChildrenReloadKey((k) => k + 1);
  };

  // Fetch children
  useEffect(() => {
    if (!user) {
      setChildrenLoaded(true);
      setLoading(false);
      return;
    }

    const fetchChildren = async () => {
      try {
        const [childrenRes, careNeedsRes, skillsRes] = await Promise.all([
          supabase.from("children").select("id, first_name, parent_id, diagnoses, native_languages, languages, allergic_to_pets, smoke_sensitive").eq("parent_id", user.id),
          supabase.from("child_care_needs").select("child_id, care_need_type"),
          supabase.from("child_required_skills").select("child_id, skill_key"),
        ]);

        // Debug: log parent_id + filter + raw result for RLS troubleshooting
        console.debug("[useChildMatching] children query", {
          table: "children",
          filter: { parent_id: user.id },
          authUid: user.id,
          rowCount: childrenRes.data?.length ?? 0,
          error: childrenRes.error?.message ?? null,
          errorCode: (childrenRes.error as any)?.code ?? null,
        });

        if (childrenRes.error) throw childrenRes.error;
        if (careNeedsRes.error) throw careNeedsRes.error;
        if (skillsRes.error) throw skillsRes.error;

        if ((childrenRes.data?.length ?? 0) === 0) {
          console.warn(
            "[useChildMatching] Kein Kind-Profil gefunden — möglicher RLS- oder Filter-Mismatch.",
            {
              parent_id_used: user.id,
              supabase_filter: `children.parent_id = '${user.id}'`,
              hint: "Prüfe, ob children.parent_id == auth.uid() für dieses Konto gesetzt ist und die SELECT-RLS-Policy greift.",
            }
          );
        }

        const needsByChild: Record<string, string[]> = {};
        for (const n of careNeedsRes.data || []) {
          if (!needsByChild[n.child_id]) needsByChild[n.child_id] = [];
          needsByChild[n.child_id].push(n.care_need_type);
        }

        const skillsByChild: Record<string, string[]> = {};
        for (const r of skillsRes.data || []) {
          if (!skillsByChild[r.child_id]) skillsByChild[r.child_id] = [];
          skillsByChild[r.child_id].push(r.skill_key);
        }

        const parentPLZ = profile?.postal_code || null;

        const childrenWithNeeds: ChildWithNeeds[] = await Promise.all(
          (childrenRes.data || []).map(async (c) => {
            const rawDiagnoses = (c.diagnoses as string[]) || [];
            const decryptedDiagnoses = await Promise.all(
              rawDiagnoses.map((d) => decryptField(d, user.id).then((v) => v ?? d))
            );
            return {
              id: c.id,
              first_name: c.first_name,
              parent_id: c.parent_id,
              diagnoses: decryptedDiagnoses,
              care_needs: needsByChild[c.id] || [],
              required_skills: normalizeSkillKeys(skillsByChild[c.id]),
              parentPostalCode: parentPLZ,
              nativeLanguages: (c as any).native_languages || [],
              languages: (c as any).languages || [],
              allergicToPets: !!(c as any).allergic_to_pets,
              smokeSensitive: !!(c as any).smoke_sensitive,
            };
          })
        );

        setChildren(childrenWithNeeds);
        setChildrenError(null);
        setChildrenLoaded(true);
        if (childrenWithNeeds.length > 0 && !selectedChildId) {
          setSelectedChildId(childrenWithNeeds[0].id);
        }
      } catch (err: any) {
        console.error("Failed to load children:", err);
        setChildrenError(err?.message || "Unbekannter Fehler beim Laden der Kinddaten.");
        setChildrenLoaded(true);
        setLoading(false);
      }
    };

    fetchChildren();
  }, [user, profile, childrenReloadKey]);

  // Fetch matching sitters via server-side RPC
  const selectedChild = useMemo(() => children.find((c) => c.id === selectedChildId), [children, selectedChildId]);

  useEffect(() => {
    if (!user) {
      setMatchedSitters([]);
      setLoading(false);
      return;
    }

    // Wait until children are loaded
    if (children.length === 0 && loading) return;

    const fetchMatches = async () => {
      setLoading(true);

      const parentPlz = (selectedChild?.parentPostalCode || profile?.postal_code || "").trim();

      // Ohne PLZ oder ohne Geodaten liefert der Server immer null Treffer.
      // Das ist kein "niemand in eurer Nähe", sondern ein fehlendes Profilfeld.
      if (!parentPlz) {
        setMatchedSitters([]);
        setSearchStatus("missing_plz");
        setLoading(false);
        return;
      }

      const { data: geoRow, error: geoError } = await supabase
        .from("plz_geodata")
        .select("plz")
        .eq("plz", parentPlz)
        .maybeSingle();

      if (geoError) {
        console.error("PLZ geodata error:", geoError.code ?? "unknown");
        setMatchedSitters([]);
        setSearchStatus("error");
        setLoading(false);
        return;
      }

      if (!geoRow) {
        setMatchedSitters([]);
        setSearchStatus("missing_plz");
        setLoading(false);
        return;
      }

      const parentCity = profile?.city || "";
      const careNeeds = selectedChild?.care_needs || [];

      // Combine native + additional languages for matching filter
      const childLangs = [
        ...(selectedChild?.nativeLanguages || []),
        ...(selectedChild?.languages || []),
      ];

      // Call server-side matching function
      // #76: Fähigkeiten nur mitschicken, wenn das Kind welche braucht. So
      // funktioniert die Suche für alle anderen Kinder auch vor der Migration
      // 20261216001100. Parameter gehen im POST-Body, nie in die URL.
      const requiredSkills = selectedChild?.required_skills || [];
      const { data: rpcData, error: rpcError } = await supabase.rpc("get_matching_sitters", {
        _parent_plz: parentPlz,
        _care_needs: careNeeds,
        _parent_city: parentCity,
        _child_languages: childLangs,
        _allergic_to_pets: !!selectedChild?.allergicToPets,
        _smoke_sensitive: !!selectedChild?.smokeSensitive,
        ...(requiredSkills.length > 0 ? { _required_skills: requiredSkills } : {}),
      });

      if (rpcError) {
        // Nur der Fehlercode, keine Parameter: Bedarfe sind Gesundheitsdaten.
        console.error("Matching RPC error:", rpcError.code ?? "unknown");
        setMatchedSitters([]);
        setSearchStatus("error");
        setLoading(false);
        return;
      }

      const sitterIds = (rpcData || []).map((r: any) => r.sitter_profile_id);

      // Fetch educations + competencies for display (single query each)
      const [eduRes, compRes, releaseRes, hakenBySitter, praxisRes, ausbildungRes] = await Promise.all([
        sitterIds.length > 0
          ? supabase.from("sitter_educations").select("sitter_profile_id, education_type, label").in("sitter_profile_id", sitterIds)
          : Promise.resolve({ data: [] }),
        sitterIds.length > 0
          ? supabase.from("sitter_care_competencies").select("sitter_profile_id, care_need_type, is_ai_verified").in("sitter_profile_id", sitterIds)
          : Promise.resolve({ data: [] }),
        sitterIds.length > 0
          ? fromPending("sitter_verification_effective").select("sitter_profile_id, is_verified, ranking_points, viewed_at").in("sitter_profile_id", sitterIds)
          : Promise.resolve({ data: [] }),
        // Haken (#79): nur ja/nein und drei Daten, zählt nicht im Ranking.
        fetchNachweisHaken(sitterIds),
        // #78: eingesehene Praxisjahre je Bedarf, nur für den Grund auf der Karte.
        sitterIds.length > 0 && careNeeds.length > 0
          ? fromPending("sitter_nachweise_public")
              .select("sitter_profile_id, care_need, praxis_jahre")
              .eq("kind", "praxis")
              .in("sitter_profile_id", sitterIds)
          : Promise.resolve({ data: [] }),
        // Fachkraft oder Privatperson: nur eingesehene Abschlüsse zählen.
        sitterIds.length > 0
          ? fromPending("sitter_nachweise_public")
              .select("sitter_profile_id, abschluss, abschluss_status, viewed_at")
              .eq("kind", "ausbildung")
              .in("sitter_profile_id", sitterIds)
          : Promise.resolve({ data: [] }),
      ]);

      const ausbildungBySitter: Record<string, AusbildungZeile[]> = {};
      for (const z of (ausbildungRes?.data || []) as (AusbildungZeile & { sitter_profile_id: string })[]) {
        (ausbildungBySitter[z.sitter_profile_id] ||= []).push(z);
      }

      const eduBySitter: Record<string, any[]> = {};
      for (const e of eduRes.data || []) {
        if (!eduBySitter[e.sitter_profile_id]) eduBySitter[e.sitter_profile_id] = [];
        eduBySitter[e.sitter_profile_id].push(e);
      }

      const releaseBySitter: Record<string, { is_verified: boolean; viewed_at: string | null; ranking_points: number }> = {};
      for (const row of releaseRes.data || []) {
        releaseBySitter[row.sitter_profile_id] = row;
      }

      const praxisBySitter: Record<string, PraxisZeile[]> = {};
      for (const z of (praxisRes?.data || []) as (PraxisZeile & { sitter_profile_id: string })[]) {
        (praxisBySitter[z.sitter_profile_id] ||= []).push(z);
      }

      const compBySitter: Record<string, any[]> = {};
      for (const c of compRes.data || []) {
        if (!compBySitter[c.sitter_profile_id]) compBySitter[c.sitter_profile_id] = [];
        compBySitter[c.sitter_profile_id].push(c);
      }

      // Get child's languages for matching
      const childAllLangs: string[] = [
        ...(selectedChild?.nativeLanguages || []),
        ...(selectedChild?.languages || []),
      ];
      const childNativeLangs: string[] = selectedChild?.nativeLanguages || [];

      // Reshape RPC results to match existing consumer expectations
      const results: MatchedSitter[] = (rpcData || []).map((r: any) => {
        const sitterAllLangs: string[] = [
          ...(r.native_languages || []),
          ...(r.languages || []),
        ];
        const sitterNativeLangs: string[] = r.native_languages || [];

        const sharedLanguages = sitterAllLangs.filter((l: string) =>
          childAllLangs.some((cl) => cl.toLowerCase() === l.toLowerCase())
        );
        const sharedNative = sitterNativeLangs.filter((l: string) =>
          childNativeLangs.some((cl) => cl.toLowerCase() === l.toLowerCase())
        );

        const gruppeInfo = sitterGruppe(ausbildungBySitter[r.sitter_profile_id]);

        return {
          sitter: {
            id: r.sitter_profile_id,
            gruppe: gruppeInfo.gruppe,
            ausbildung_viewed_at: gruppeInfo.ausbildungViewedAt,
            profile_id: r.profile_id,
            experience_years: r.experience_years,
            hourly_rate: r.hourly_rate,
            max_radius_km: r.max_radius_km,
            is_verified: false,
            fuehrungszeugnis_current: releaseBySitter[r.sitter_profile_id]?.is_verified === true,
            fuehrungszeugnis_viewed_at: releaseBySitter[r.sitter_profile_id]?.viewed_at ?? null,
            ranking_points: releaseBySitter[r.sitter_profile_id]?.ranking_points === 50 ? 50 : 0,
            nachweis_haken: hakenBySitter[r.sitter_profile_id] ?? KEIN_NACHWEIS,
            praxis_grund: praxisGrund(praxisBySitter[r.sitter_profile_id] ?? [], careNeeds),
            is_highlighted: r.is_highlighted,
            highlight_expires_at: r.highlight_expires_at,
            has_pets: r.has_pets,
            is_smoker: r.is_smoker,
            languages: r.languages,
            native_languages: r.native_languages,
            setting_preference: r.setting_preference,
            profiles: {
              full_name: r.full_name,
              avatar_url: r.avatar_url,
              city: r.city,
              bio: r.bio,
              postal_code: r.postal_code,
              user_id: r.user_id,
            },
            sitter_educations: eduBySitter[r.sitter_profile_id] || [],
            sitter_care_competencies: compBySitter[r.sitter_profile_id] || [],
          },
          matchedNeeds: r.matched_needs || [],
          distanceKm: roundedDistanceKm(r.distance_km),
          languageMatch: {
            sharedLanguages: [...new Set(sharedLanguages)],
            sharedNative: [...new Set(sharedNative)],
            hasMatch: sharedLanguages.length > 0,
          },
        };
      });

      setMatchedSitters(results);
      setSearchStatus("ok");
      setLoading(false);
    };

    fetchMatches().catch((err: any) => {
      console.error("Matching error:", err?.code ?? "unknown");
      setMatchedSitters([]);
      setSearchStatus("error");
      setLoading(false);
    });
  }, [user, profile, selectedChild, children.length, searchReloadKey]);

  return {
    children,
    selectedChildId,
    setSelectedChildId,
    matchedSitters,
    loading,
    isParentWithChildren,
    childrenLoaded,
    childrenError,
    reloadChildren,
    searchStatus,
    retrySearch,
  };
}
