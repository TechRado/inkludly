import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface ChildWithNeeds {
  id: string;
  first_name: string;
  parent_id: string;
  diagnoses: string[];
  care_needs: string[];
  parentPostalCode: string | null;
}

export interface MatchedSitter {
  sitter: any;
  score: number;
  matchedNeeds: string[];
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export function useChildMatching() {
  const { user, profile } = useAuth();
  const [children, setChildren] = useState<ChildWithNeeds[]>([]);
  const [sitters, setSitters] = useState<any[]>([]);
  const [plzData, setPlzData] = useState<Record<string, { lat: number; lon: number }>>({});
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const isParentWithChildren = !!user && children.length > 0;

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const fetchAll = async () => {
      setLoading(true);

      const [childrenRes, careNeedsRes, sittersRes, plzRes, availRes] = await Promise.all([
        supabase.from("children").select("id, first_name, parent_id, diagnoses").eq("parent_id", user.id),
        supabase.from("child_care_needs").select("child_id, care_need_type"),
        supabase
          .from("sitter_profiles")
          .select(`*, profiles:profile_id (full_name, avatar_url, city, bio, postal_code, user_id), sitter_care_competencies (care_need_type), sitter_educations (education_type, label)`),
        supabase.from("plz_geodata").select("plz, lat, lon"),
        supabase
          .from("sitter_availability_slots")
          .select("sitter_profile_id, day_date")
          .gte("day_date", new Date().toISOString().split("T")[0])
          .lte("day_date", new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0]),
      ]);

      // Build PLZ lookup
      const plzMap: Record<string, { lat: number; lon: number }> = {};
      for (const row of plzRes.data || []) {
        plzMap[row.plz] = { lat: Number(row.lat), lon: Number(row.lon) };
      }
      setPlzData(plzMap);

      // Build availability count per sitter
      const avMap: Record<string, number> = {};
      for (const slot of availRes.data || []) {
        avMap[slot.sitter_profile_id] = (avMap[slot.sitter_profile_id] || 0) + 1;
      }
      setAvailabilityMap(avMap);

      // Build care needs per child
      const needsByChild: Record<string, string[]> = {};
      for (const n of careNeedsRes.data || []) {
        if (!needsByChild[n.child_id]) needsByChild[n.child_id] = [];
        needsByChild[n.child_id].push(n.care_need_type);
      }

      const parentPLZ = profile?.postal_code || null;

      const childrenWithNeeds: ChildWithNeeds[] = (childrenRes.data || []).map((c) => ({
        id: c.id,
        first_name: c.first_name,
        parent_id: c.parent_id,
        diagnoses: (c.diagnoses as string[]) || [],
        care_needs: needsByChild[c.id] || [],
        parentPostalCode: parentPLZ,
      }));

      setChildren(childrenWithNeeds);
      if (childrenWithNeeds.length > 0 && !selectedChildId) {
        setSelectedChildId(childrenWithNeeds[0].id);
      }

      setSitters(sittersRes.data || []);
      setLoading(false);
    };

    fetchAll();
  }, [user, profile]);

  // Calculate matches for selected child
  // Scoring: Diagnosis (50%) + Location (25%) + Availability (15%) + Qualification Bonus (10%)
  const matchedSitters = useMemo((): MatchedSitter[] => {
    const child = children.find((c) => c.id === selectedChildId);
    if (!child || sitters.length === 0) return [];

    const parentGeo = child.parentPostalCode ? plzData[child.parentPostalCode] : null;

    return sitters
      .map((sitter) => {
        const competencies: string[] =
          sitter.sitter_care_competencies?.map((c: any) => c.care_need_type) || [];
        const sitterEducations: string[] =
          sitter.sitter_educations?.map((e: any) => e.education_type) || [];

        // --- Diagnosis match (50%) ---
        const childNeeds = child.care_needs;
        const matchedNeeds: string[] = [];
        if (childNeeds.length > 0) {
          for (const need of childNeeds) {
            if (competencies.includes(need)) matchedNeeds.push(need);
          }
        }
        const diagnosisScore =
          childNeeds.length > 0
            ? (matchedNeeds.length / childNeeds.length) * 50
            : competencies.length > 0
            ? 20
            : 0;

        // --- Location (25%) ---
        let locationScore = 5;
        if (parentGeo) {
          const sitterPLZ = sitter.profiles?.postal_code;
          const sitterGeo = sitterPLZ ? plzData[sitterPLZ] : null;
          if (sitterGeo) {
            const dist = haversineKm(parentGeo.lat, parentGeo.lon, sitterGeo.lat, sitterGeo.lon);
            if (dist < 5) locationScore = 25;
            else if (dist < 15) locationScore = 18;
            else if (dist < 30) locationScore = 10;
            else locationScore = 3;
          }
        }

        // --- Availability (15%) ---
        const slotCount = availabilityMap[sitter.id] || 0;
        const availabilityScore = Math.min(slotCount * 3, 15);

        // --- Qualification bonus (10%) ---
        const qualBonus = Math.min((competencies.length + sitterEducations.length) * 2, 10);

        const score = Math.round(diagnosisScore + locationScore + availabilityScore + qualBonus);

        return { sitter, score: Math.min(score, 100), matchedNeeds };
      })
      .sort((a, b) => b.score - a.score);
  }, [children, selectedChildId, sitters, plzData, availabilityMap]);

  return {
    children,
    selectedChildId,
    setSelectedChildId,
    matchedSitters,
    loading,
    isParentWithChildren,
  };
}
