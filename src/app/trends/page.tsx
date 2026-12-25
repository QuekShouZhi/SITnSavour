import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export default async function TrendsRedirectPage() {
  const user = await getCurrentUser();
  if (!user || user.role === "CUSTOMER") {
    redirect("/");
  }
  if (user.role === "ADMIN") {
    redirect("/admin?tab=trends");
  }
  redirect("/kitchen?tab=trends");
}
