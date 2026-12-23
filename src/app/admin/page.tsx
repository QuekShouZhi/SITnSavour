import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminClient } from "@/components/admin/AdminClient";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/kitchen/login");
  }
  if (user.role !== "ADMIN") {
    redirect(user.role === "KITCHEN" ? "/kitchen" : "/");
  }

  return (
    <AdminClient
      adminName={`${user.firstName} ${user.lastName}`}
      adminEmail={user.email}
    />
  );
}
