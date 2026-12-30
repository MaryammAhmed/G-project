import type { TranslationKey } from "@/lib/i18n";

/* Live hints while typing. The server decides (validate_password_strength in Backend/security.py).
   NIST SP 800-63B-4: length matters; forced symbols, capitals and digits do not. */
export const PASSWORD_RULES: { test: (password: string, name: string) => boolean; text: TranslationKey }[] = [
  { test: (p) => p.length >= 15, text: "auth.atLeastFifteen" },
  { test: (p) => new Set(p).size >= 5, text: "auth.notRepeated" },
  { test: (p, name) => p.length > 0 && (name.length < 3 || !p.toLowerCase().includes(name.toLowerCase())), text: "auth.notYourName" },
];
