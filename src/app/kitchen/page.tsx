import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { KitchenClient } from "@/components/kitchen/KitchenClient";

export default async function KitchenPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/kitchen/login");
  }
  if (user.role === "ADMIN") {
    redirect("/admin");
  }
  if (user.role !== "KITCHEN") {
    redirect("/");
  }

  return (
    <KitchenClient
      initialUser={{
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        merchantIds: user.merchantIds,
      }}
    />
  );
}
