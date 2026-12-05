import { Suspense, type ReactNode } from "react";
import { SafetyNets } from "@/components/admin/SafetyNets";
import { StaffNav } from "@/components/admin/StaffNav";
import { getStaff } from "@/lib/admin/auth";
import { listEnquiries } from "@/lib/admin/enquiries";
import { dayGroups, mine } from "@/lib/admin/enquiry";

/** How many enquiries need this person today. */
async function DueCount() {
  const staff = await getStaff();
  if (!staff) return null;
  // Without it, the menu still works
  const enquiries = await listEnquiries(staff.db).catch((e) => void console.error(e));
  if (!enquiries) return null;
  const count = Object.values(dayGroups(mine(enquiries, staff.id), new Date().getTime())).flat().length;
  return count > 0 && <span className="admin__count">{count}</span>;
}

/** Menu for signed-in staff. Each page checks who's signed in (requireStaff). */
export default function StaffLayout({ children }: { children: ReactNode }) {
  return (
    <SafetyNets>
      <StaffNav
        due={
          <Suspense>
            <DueCount />
          </Suspense>
        }
      />
      <main id="main" tabIndex={-1} className="admin__main">
        {children}
      </main>
    </SafetyNets>
  );
}
