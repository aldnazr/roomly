"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { NavUser } from "./nav-user";
import {
  IconChartBar,
  IconDashboard,
  IconDoor,
  IconHistory,
  IconMessageStar,
  IconReceiptRefund,
  IconUser,
  IconUsers,
  type Icon,
} from "@tabler/icons-react";
import { NavMain } from "./nav-main";
import { RoomlyHeader } from "./roomly-header";
import { logout } from "@/lib/auth/logout";
import { useAuthMe } from "@/features/auth/use-auth";

type SidebarNavItem = {
  title: string;
  url: string;
  icon?: Icon;
  permission?: string | string[];
};

const NAV_ITEMS: SidebarNavItem[] = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: IconDashboard,
  },
  {
    title: "Room",
    url: "/room",
    icon: IconDoor,
  },
  {
    title: "User",
    url: "/user",
    icon: IconUser,
  },
  {
    title: "Role",
    url: "/role",
    icon: IconUsers,
  },
  {
    title: "History",
    url: "/history",
    icon: IconHistory,
  },
  {
    title: "Refund",
    url: "/refunds",
    icon: IconReceiptRefund,
    permission: "refunds.approve",
  },
  {
    title: "Review",
    url: "/reviews",
    icon: IconMessageStar,
    permission: "reviews.moderate",
  },
  {
    title: "Report",
    url: "/reports",
    icon: IconChartBar,
    permission: ["reports.occupancy.view", "reports.revenue.view"],
  },
];

function hasPermission(
  permissions: string[] | undefined,
  permission: string | string[],
): boolean {
  if (!permissions) return false;
  const required = Array.isArray(permission) ? permission : [permission];
  return required.some((item) => permissions.includes(item));
}

export function AppSidebar() {
  const { data: userData, isLoading } = useAuthMe();
  const permissions = userData?.data?.permissions;

  const items = NAV_ITEMS.filter((item) => {
    if (!item.permission) return true;
    if (isLoading) return false;
    return hasPermission(permissions, item.permission);
  });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <RoomlyHeader />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={items} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          logout={async () => {
            await logout("/guest");
          }}
        />
      </SidebarFooter>
    </Sidebar>
  );
}
