/**
 * Statische Lookup-Tabelle der Top-Pflegekassen mit Postanschrift für Leistungsanträge
 * (Verhinderungspflege § 39 SGB XI / Entlastungsbetrag § 45b SGB XI).
 *
 * Hinweis: Adressen wurden nach bestem Wissen recherchiert, können sich aber ändern.
 * Im Zweifel sollte die offizielle Website der jeweiligen Kasse geprüft werden.
 */
export interface InsuranceContact {
  key: string;
  label: string;
  /** Postanschrift für Pflege-Leistungsanträge (mehrzeilig mit \n). */
  address: string;
  /** E-Mail-Adresse für die Einreichung — undefined wenn nicht offiziell verfügbar. */
  email?: string;
}

export const INSURANCE_CONTACTS: InsuranceContact[] = [
  {
    key: "tk",
    label: "Techniker Krankenkasse (TK)",
    address: "Techniker Krankenkasse\nPflegekasse bei der TK\n22291 Hamburg",
    email: "service@tk.de",
  },
  {
    key: "aok_bayern",
    label: "AOK Bayern",
    address: "AOK Bayern – Die Gesundheitskasse\nPflegekasse\n81728 München",
    email: "service@by.aok.de",
  },
  {
    key: "barmer",
    label: "Barmer",
    address: "BARMER Pflegekasse\nLichtscheider Straße 89\n42285 Wuppertal",
    email: "service@barmer.de",
  },
  {
    key: "dak",
    label: "DAK-Gesundheit",
    address: "DAK-Gesundheit Pflegekasse\nNagelsweg 27–31\n20097 Hamburg",
    email: "service@dak.de",
  },
  {
    key: "ikk_classic",
    label: "IKK classic",
    address: "IKK classic Pflegekasse\nTannenstraße 4 b\n01099 Dresden",
    email: "service@ikk-classic.de",
  },
  {
    key: "kkh",
    label: "KKH Kaufmännische Krankenkasse",
    address: "KKH Kaufmännische Krankenkasse\nPflegekasse\n30144 Hannover",
    email: "service@kkh.de",
  },
  {
    key: "big_direkt",
    label: "BIG direkt gesund",
    address: "BIG direkt gesund\nPflegekasse\nRheinische Straße 1\n44137 Dortmund",
    email: "info@big-direkt.de",
  },
  {
    key: "mobil_bkk",
    label: "mhplus BKK (Mobil BKK)",
    address: "mhplus Betriebskrankenkasse\nPflegekasse\nFranckstraße 8\n71636 Ludwigsburg",
    email: "info@mhplus.de",
  },
  {
    key: "bkk_vbu",
    label: "BKK·VBU",
    address: "BKK·VBU Pflegekasse\nLindenstraße 67\n10969 Berlin",
    email: "service@bkk-vbu.de",
  },
  {
    key: "salus_bkk",
    label: "Salus BKK",
    address: "Salus BKK Pflegekasse\nKölner Straße 8\n61184 Karben",
    email: "service@salus-bkk.de",
  },
];

/**
 * Versucht, einen freien Krankenkassen-String (aus dem Kind-Profil) auf
 * einen bekannten Eintrag zu mappen. Gibt undefined zurück, wenn nichts passt.
 */
export function findInsuranceContact(name: string | null | undefined): InsuranceContact | undefined {
  if (!name) return undefined;
  const n = name.toLowerCase();
  return INSURANCE_CONTACTS.find(
    (c) => n.includes(c.label.toLowerCase()) || c.label.toLowerCase().includes(n) || n.includes(c.key),
  );
}
