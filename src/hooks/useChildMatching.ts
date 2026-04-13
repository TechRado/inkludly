import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

interface ChildWithNeeds {
  id: string;
  first_name: string;
  parent_id: string;
  diagnoses: string[];
  care_needs: string[];
  required_qualifications: string[];
  required_skills: string[];
  parentPostalCode: string | null;
}

export interface MatchedSitter {
  sitter: any;
  score: number;
  matchedNeeds: string[];
  matchedQualifications: string[];
  matchedSkills: string[];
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

      const [childrenRes, careNeedsRes, childSkillsRes, childQualsRes, sittersRes, plzRes, availRes, sitterSkillsRes] = await Promise.all([
        supabase.from("children").select("id, first_name, parent_id, diagnoses").eq("parent_id", user.id),
        supabase.from("child_care_needs").select("child_id, care_need_type"),
        supabase.from("child_required_skills").select("child_id, skill_key"),
        supabase.from("child_required_qualifications").select("child_id, qualification_key"),
        supabase
          .from("sitter_profiles")
          .select(`*, profiles:profile_id (full_name, avatar_url, city, bio, postal_code, user_id), sitter_care_competencies (care_need_type), sitter_special_skills (skill_key)`),
        supabase.from("plz_geodata").select("plz, lat, lon"),
        supabase
          .from("sitter_availability_slots")
          .select("sitter_profile_id, day_date")
          .gte("day_date", new Date().toISOString().split("T")[0])
          .lte("day_date", new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0]),
        // Also fetch sitter educations for qualification matching
        supabase.from("sitter_educations").select("sitter_profile_id, education_type"),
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

      // Build required skills per child
      const skillsByChild: Record<string, string[]> = {};
      for (const s of childSkillsRes.data || []) {
        if (!skillsByChild[s.child_id]) skillsByChild[s.child_id] = [];
        skillsByChild[s.child_id].push(s.skill_key);
      }

      // Build required qualifications per child
      const qualsByChild: Record<string, string[]> = {};
      for (const q of childQualsRes.data || []) {
        if (!qualsByChild[q.child_id]) qualsByChild[q.child_id] = [];
        qualsByChild[q.child_id].push(q.qualification_key);
      }

      // Build sitter educations map
      const eduBySitter: Record<string, string[]> = {};
      for (const e of sitterSkillsRes.data || []) {
        if (!eduBySitter[e.sitter_profile_id]) eduBySitter[e.sitter_profile_id] = [];
        eduBySitter[e.sitter_profile_id].push(e.education_type);
      }

      const parentPLZ = profile?.postal_code || null;

      const childrenWithNeeds: ChildWithNeeds[] = (childrenRes.data || []).map((c) => ({
        id: c.id,
        first_name: c.first_name,
        parent_id: c.parent_id,
        diagnoses: (c.diagnoses as string[]) || [],
        care_needs: needsByChild[c.id] || [],
        required_skills: skillsByChild[c.id] || [],
        required_qualifications: qualsByChild[c.id] || [],
        parentPostalCode: parentPLZ,
      }));

      setChildren(childrenWithNeeds);
      if (childrenWithNeeds.length > 0 && !selectedChildId) {
        setSelectedChildId(childrenWithNeeds[0].id);
      }

      // Attach education data to sitters
      const sittersWithEdu = (sittersRes.data || []).map((s: any) => ({
        ...s,
        _educationTypes: eduBySitter[s.id] || [],
      }));

      setSitters(sittersWithEdu);
      setLoading(false);
    };

    fetchAll();
  }, [user, profile]);

  // Calculate matches for selected child
  const matchedSitters = useMemo((): MatchedSitter[] => {
    const child = children.find((c) => c.id === selectedChildId);
    if (!child || sitters.length === 0) return [];

    const parentGeo = child.parentPostalCode ? plzData[child.parentPostalCode] : null;

    return sitters
      .map((sitter) => {
        const competencies: string[] =
          sitter.sitter_care_competencies?.map((c: any) => c.care_need_type) || [];
        const sitterSkills: string[] =
          sitter.sitter_special_skills?.map((s: any) => s.skill_key) || [];
        const sitterQuals: string[] = sitter._educationTypes || [];

        // --- Prio 1: Hard Match (40%) — Qualifications + Special Skills ---
        const childReqQuals = child.required_qualifications;
        const childReqSkills = child.required_skills;
        const totalHardReqs = childReqQuals.length + childReqSkills.length;

        const matchedQualifications: string[] = [];
        for (const q of childReqQuals) {
          if (sitterQuals.includes(q)) matchedQualifications.push(q);
        }

        const matchedSkills: string[] = [];
        for (const s of childReqSkills) {
          if (sitterSkills.includes(s)) matchedSkills.push(s);
        }

        const hardMatchCount = matchedQualifications.length + matchedSkills.length;

        // If there are hard requirements and none match → score = 0
        if (totalHardReqs > 0 && hardMatchCount === 0) {
          return { sitter, score: 0, matchedNeeds: [], matchedQualifications: [], matchedSkills: [] };
        }

        const hardMatchScore = totalHardReqs > 0
          ? (hardMatchCount / totalHardReqs) * 40
          : (sitterQuals.length > 0 || sitterSkills.length > 0 ? 15 : 0); // base if sitter has skills but no child reqs

        // --- Prio 2: Diagnosis experience (35%) ---
        const childNeeds = child.care_needs;
        const matchedNeeds: string[] = [];
        if (childNeeds.length > 0) {
          for (const need of childNeeds) {
            if (competencies.includes(need)) matchedNeeds.push(need);
          }
        }
        const diagnosisScore =
          childNeeds.length > 0
            ? (matchedNeeds.length / childNeeds.length) * 35
            : competencies.length > 0
            ? 15
            : 0;

        // --- Prio 3: Location (15%) + Availability (10%) ---
        let locationScore = 3;
        if (parentGeo) {
          const sitterPLZ = sitter.profiles?.postal_code;
          const sitterGeo = sitterPLZ ? plzData[sitterPLZ] : null;
          if (sitterGeo) {
            const dist = haversineKm(parentGeo.lat, parentGeo.lon, sitterGeo.lat, sitterGeo.lon);
            if (dist < 5) locationScore = 15;
            else if (dist < 15) locationScore = 12;
            else if (dist < 30) locationScore = 7;
            else locationScore = 3;
          }
        }

        const slotCount = availabilityMap[sitter.id] || 0;
        const availabilityScore = Math.min(slotCount * 2, 10);

        const score = Math.round(hardMatchScore + diagnosisScore + locationScore + availabilityScore);

        return { sitter, score: Math.min(score, 100), matchedNeeds, matchedQualifications, matchedSkills };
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
