import { ListTodo, type LucideIcon, Settings, Users } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/items", label: "Item", icon: ListTodo },
  { href: "/members", label: "Anggota", icon: Users },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

/** The nav item for `pathname`: an exact match or its sub-pages ("/items/x"). */
export function activeItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}
