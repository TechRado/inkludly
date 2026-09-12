import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Mascot } from "@/components/Mascot";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FBF9F3] px-4">
      <div className="text-center">
        <Mascot pose="neutral" size={72} className="mx-auto mb-4" />
        <h1 className="mb-2 text-4xl font-bold text-slate-800">404</h1>
        <p className="mb-6 text-lg text-muted-foreground">
          Diese Seite gibt es nicht (mehr).
        </p>
        {/* Link, not <a>: an anchor would do a full page reload and throw
            away the loaded app on what is usually just a typo'd URL. */}
        <Link
          to="/"
          className="inline-flex items-center rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
        >
          Zurück zur Startseite
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
