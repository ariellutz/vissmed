import AdminLayout from "@/components/layout/admin-layout";
import { CardDashboard } from "@/components/dashboard/card-dashboard";

export default function AdminDashboard() {
  return (
    <AdminLayout transparentHeader>
      <CardDashboard />
    </AdminLayout>
  );
}
