

## Plan: Navbar-Links trennen + Login-Redirect auf Dashboard

### Änderungen

**1. `src/components/Navbar.tsx`** — Zwei separate Links für Eltern

- `profileLink` zurück auf `/eltern/profil` setzen (statt `/dashboard`)
- Neuen Nav-Link **"Mein Dashboard"** mit `LayoutDashboard`-Icon → `/dashboard` einfügen (nur für eingeloggte Eltern)
- Reihenfolge Desktop: Fachkraft suchen · **Mein Dashboard** · Nachrichten · **Mein Profil** · (Admin)
- Gleiche Reihenfolge im Mobile-Menü

**2. `src/pages/Auth.tsx`** (Zeile 80-81) — Login-Redirect

- Eltern nach Login auf `/dashboard` statt `/eltern/profil` weiterleiten:
  ```
  } else if (userRoles.includes("eltern")) {
    navigate("/dashboard");  // war: /eltern/profil
  }
  ```

### Kein Änderungsbedarf
- `ParentLayout.tsx` — Bottom-Tab-Bar ist bereits korrekt (Home → `/dashboard`, Profil → `/eltern/profil`)
- `ElternProfile.tsx` — bleibt vollständig unverändert
- `Dashboard.tsx` — bleibt unverändert

