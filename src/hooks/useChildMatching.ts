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
  radiusOk: boolean;
  skillsOk: boolean;
  isFullMatch: boolean;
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

      const [childrenRes, careNeedsRes, sittersRes, plzRes] = await Promise.all([
        supabase.from("children").select("id, first_name, parent_id, diagnoses").eq("parent_id", user.id),
        supabase.from("child_care_needs").select("child_id, care_need_type"),
        supabase
          .from("sitter_profiles")
          .select(`*, profiles:profile_id (full_name, avatar_url, city, bio, postal_code, user_id), sitter_care_competencies (care_need_type), sitter_educations (education_type, label)`),
        supabase.from("plz_geodata").select("plz, lat, lon"),
      ]);

      // Build PLZ lookup
      const plzMap: Record<string, { lat: number; lon: number }> = {};
      for (const row of plzRes.data || []) {
        plzMap[row.plz] = { lat: Number(row.lat), lon: Number(row.lon) };
      }
      setPlzData(plzMap);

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

  // Binary matching: Radius (binary) + Skills coverage (binary)
  // 100% Match = both conditions TRUE
  const matchedSitters = useMemo((): MatchedSitter[] => {
    const child = children.find((c) => c.id === selectedChildId);
    if (!child || sitters.length === 0) return [];

    const parentGeo = child.parentPostalCode ? plzData[child.parentPostalCode] : null;
    const childNeeds = child.care_needs;

    return sitters
      .map((sitter) => {
        const competencies: string[] =
          sitter.sitter_care_competencies?.map((c: any) => c.care_need_type) || [];

        // --- Radius check (binary) ---
        let radiusOk = false;
        if (parentGeo) {
          const sitterPLZ = sitter.profiles?.postal_code;
          const sitterGeo = sitterPLZ ? plzData[sitterPLZ] : null;
          if (sitterGeo) {
            const dist = haversineKm(parentGeo.lat, parentGeo.lon, sitterGeo.lat, sitterGeo.lon);
            const travelRadius = sitter.max_radius_km ?? 10;
            radiusOk = dist <= travelRadius;
          }
        }

        // --- Skills coverage check (binary) ---
        const matchedNeeds: string[] = [];
        for (const need of childNeeds) {
          if (competencies.includes(need)) matchedNeeds.push(need);
        }
        // Skills OK if sitter covers ALL child needs (or child has no needs)
        const skillsOk = childNeeds.length === 0 || matchedNeeds.length === childNeeds.length;

        const isFullMatch = radiusOk && skillsOk;

        // Score for sorting: full match first, then partial
        let score = 0;
        if (isFullMatch) score = 100;
        else if (skillsOk) score = 70;
        else if (radiusOk) score = 50;
        else if (childNeeds.length > 0) score = Math.round((matchedNeeds.length / childNeeds.length) * 40);

        return { sitter, score, matchedNeeds, radiusOk, skillsOk, isFullMatch };
      })
      .sort((a, b) => b.score - a.score);
  }, [children, selectedChildId, sitters, plzData]);

  return {
    children,
    selectedChildId,
    setSelectedChildId,
    matchedSitters,
    loading,
    isParentWithChildren,
  };
}
