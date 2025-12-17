import AdminLayout from "@/components/layout/admin-layout";
import { RadialHub } from "@/components/dashboard/radial-hub";

export default function AdminDashboard() {
  return (
    <AdminLayout>
      <div className="h-[calc(100vh-6rem)] w-full flex flex-col">
        {/* For the hub view, we might want to hide the page title or keep it minimal */}
        <RadialHub />
      </div>
    </AdminLayout>
  );
}
