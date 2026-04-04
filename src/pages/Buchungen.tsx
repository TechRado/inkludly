import { useNavigate, Link } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import ParentLayout from "@/components/ParentLayout";
import MyBookingsList from "@/components/MyBookingsList";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import { ArrowLeft, Loader2 } from "lucide-react";

const Buchungen = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    if (!user) navigate("/auth");
  }, [user, authLoading]);

  if (authLoading || !user) {
    return (
      <ParentLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </ParentLayout>
    );
  }

  return (
    <ParentLayout>
      <div className="container mx-auto px-4 max-w-2xl">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> Zurück
        </Link>
        <h1 className="font-heading text-2xl font-bold text-foreground mb-6">Meine Buchungen</h1>
        <div className="space-y-6">
          <MyBookingsList parentId={user.id} />
          <CompletedBookingsList role="parent" id={user.id} />
        </div>
      </div>
    </ParentLayout>
  );
};

export default Buchungen;
