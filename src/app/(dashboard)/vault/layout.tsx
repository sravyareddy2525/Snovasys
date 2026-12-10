import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { VaultShell } from "@/components/vault/VaultSidebar";

export default async function VaultLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  return <VaultShell user={user}>{children}</VaultShell>;
}
