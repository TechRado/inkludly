import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import { Loader2, Baby, Heart, MessageCircle, Shield, FileText } from "lucide-react";
import { motion } from "framer-motion";

const DIAGNOSIS_LABELS: Record<string, string> = { autismus: "Autismus", adhs: "ADHS", down_syndrom: "Down-Syndrom", koerperliche_behinderung: "Körperliche Behinderung", geistige_behinderung: "Geistige Behinderung", sonstige: "Sonstige" };
const COMMUNICATION_LABELS: Record<string, string> = { nonverbal: "Nonverbal", verbal: "Verbal", talker: "Talker", gebaerden: "Gebärden" };

interface ChildData {
  id: string; first_name: string; birth_year: number | null; care_level: number | null;
  diagnoses: string[]; communication_methods: string[]; physical_medical_needs: string[];
  mental_cognitive_needs: string[]; health_insurance: string | null; insurance_number: string | null; notes: string | null;
}

const KindDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [child, setChild] = useState<ChildData | null>(null);
  const [careNeeds, setCareNeeds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!id) return;
    fetchChild();
  }, [user, authLoading, id]);

  const fetchChild = async () => {
    if (!id || !user) return;
    setLoading(true);
    const [childRes, needsRes] = await Promise.all([
      supabase.from("children").select("*").eq("id", id).eq("parent_id", user.id).single(),
      supabase.from("child_care_needs").select("care_need_type").eq("child_id", id),
    ]);
    if (childRes.data) setChild(childRes.data as ChildData);
    if (needsRes.data) setCareNeeds(needsRes.data.map((n) => n.care_need_type));
    setLoading(false);
  };

  if (authLoading || loading) {
    return <AppShell backTo="/dashboard" title="Kind"><div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div></AppShell>;
  }

  if (!child) {
    return <AppShell backTo="/dashboard"><div className="px-4 pt-8 text-center"><p className="text-muted-foreground">Kind nicht gefunden.</p></div></AppShell>;
  }

  const sections = [
    { icon: Heart, title: "Diagnosen", items: child.diagnoses?.map((d) => DIAGNOSIS_LABELS[d] || d) || [] },
    { icon: MessageCircle, title: "Kommunikation", items: child.communication_methods?.map((c) => COMMUNICATION_LABELS[c] || c) || [] },
    { icon: Shield, title: "Körperliche Bedürfnisse", items: child.physical_medical_needs || [] },
    { icon: Shield, title: "Kognitive Bedürfnisse", items: child.mental_cognitive_needs || [] },
  ];

  return (
    <AppShell backTo="/dashboard">
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center">
              <Baby className="w-7 h-7 text-primary" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-bold text-foreground">{child.first_name}</h1>
              <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                {child.birth_year && <span>Geb. {child.birth_year}</span>}
                {child.care_level != null && <span>PG {child.care_level}</span>}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {sections.map((section) => section.items.length > 0 ? (
              <div key={section.title} className="bg-card rounded-xl p-4 border border-border">
                <h2 className="text-xs font-semibold text-foreground flex items-center gap-2 mb-2"><section.icon className="w-4 h-4 text-primary" />{section.title}</h2>
                <div className="flex flex-wrap gap-1.5">{section.items.map((item) => <span key={item} className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">{item}</span>)}</div>
              </div>
            ) : null)}

            {careNeeds.length > 0 && (
              <div className="bg-card rounded-xl p-4 border border-border">
                <h2 className="text-xs font-semibold text-foreground flex items-center gap-2 mb-2"><Heart className="w-4 h-4 text-primary" /> Pflege-Bedürfnisse</h2>
                <div className="flex flex-wrap gap-1.5">{careNeeds.map((need) => <span key={need} className="text-[10px] bg-accent text-accent-foreground px-2 py-0.5 rounded-full">{need.replace(/_/g, " ")}</span>)}</div>
              </div>
            )}

            {(child.health_insurance || child.insurance_number) && (
              <div className="bg-card rounded-xl p-4 border border-border">
                <h2 className="text-xs font-semibold text-foreground flex items-center gap-2 mb-2"><FileText className="w-4 h-4 text-primary" /> Versicherung</h2>
                <div className="text-xs text-muted-foreground space-y-0.5">
                  {child.health_insurance && <p>Kasse: {child.health_insurance}</p>}
                  {child.insurance_number && <p>Nr.: {child.insurance_number}</p>}
                </div>
              </div>
            )}

            {child.notes && (
              <div className="bg-card rounded-xl p-4 border border-border">
                <h2 className="text-xs font-semibold text-foreground flex items-center gap-2 mb-2"><FileText className="w-4 h-4 text-primary" /> Notizen</h2>
                <p className="text-xs text-muted-foreground whitespace-pre-wrap">{child.notes}</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AppShell>
  );
};

export default KindDetail;
