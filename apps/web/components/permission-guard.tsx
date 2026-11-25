"use client";

import { useAuthMe } from "@/features/auth/use-auth";
import { forbidden } from "next/navigation";

type RequiredPermission = string | string[];

function isAllowed(
  permissions: string[] | undefined,
  permission: RequiredPermission,
): boolean {
  if (!permissions) return false;
  const required = Array.isArray(permission) ? permission : [permission];
  return required.some((item) => permissions.includes(item));
}

export function useHasPermission(permission: RequiredPermission): boolean {
  const { data: userData } = useAuthMe();
  return isAllowed(userData?.data?.permissions, permission);
}

export function PermissionGuard({
  permission,
  children,
}: {
  permission: RequiredPermission;
  children: React.ReactNode;
}) {
  const { data: userData, isLoading } = useAuthMe();

  if (isLoading) return null;

  if (!isAllowed(userData?.data?.permissions, permission)) {
    forbidden();
  }

  return <>{children}</>;
}
