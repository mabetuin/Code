import { AccountSync } from "@/domains/comptes/ui/account-sync";
import { isCountryCode } from "@/domains/regles/domain/countries";

/** Every page of a studied country keeps its progress in step with the account (F14). */
export default async function CountryLayout({
  children,
  params,
}: LayoutProps<"/[locale]/[country]">) {
  const { country } = await params;
  return (
    <>
      {isCountryCode(country) && <AccountSync country={country} />}
      {children}
    </>
  );
}
