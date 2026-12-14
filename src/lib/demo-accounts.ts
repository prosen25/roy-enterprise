/** SPEC §1.3. Only accounts available in P0 are listed; the rest appear in the picker as phases land. */
export const DEMO_PASSWORD = "Demo@1234";

export const DEMO_ACCOUNTS = [
  { email: "ravi@demo.roy", name: "Ravi", role: "CUSTOMER", persona: "EV DIYer" },
  { email: "priya@demo.roy", name: "Priya", role: "CUSTOMER", persona: "Home owner" },
  {
    email: "arjun@greensun.demo",
    name: "Arjun",
    role: "CUSTOMER",
    persona: "Solar installer (B2B from P6)",
  },
  {
    email: "meera@voltmotors.demo",
    name: "Meera",
    role: "CUSTOMER",
    persona: "OEM buyer (B2B from P6)",
  },
  { email: "newco@demo.roy", name: "NewCo", role: "CUSTOMER", persona: "Company sign-up pending" },
  { email: "admin@demo.roy", name: "Admin", role: "ADMIN", persona: "Roy staff" },
] as const;

/**
 * The accounts offered for one-click sign-in. The admin is left out unless `DEMO_ADMIN_LOGIN` is
 * "true" (local development and CI only), so a public site never hands out the console.
 */
export const demoLogins = () =>
  DEMO_ACCOUNTS.filter((a) => a.role !== "ADMIN" || process.env.DEMO_ADMIN_LOGIN === "true");
