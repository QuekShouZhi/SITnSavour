import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminChatClient } from "@/components/admin/AdminChatClient";

export default async function AdminChatPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/kitchen/login");
  }
  if (user.role !== "ADMIN") {
    redirect(user.role === "KITCHEN" ? "/kitchen" : "/");
  }

  return <AdminChatClient />;
}
