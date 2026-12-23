import {
  ContactRound,
  History,
  Inbox,
  LayoutDashboard,
  type LucideIcon,
  Megaphone,
  Settings,
  Sparkles,
  Target,
  UserCog,
  Users,
} from "lucide-react";
import type { UserRole } from "@/shared/api/generated/model";

export type NavItem = { href: string; label: string; icon: LucideIcon; roles: UserRole[] };

const EVERYONE: UserRole[] = ["owner", "admin", "certification", "marketing"];
const CERTIFICATION: UserRole[] = ["owner", "admin", "certification"];
const MARKETING: UserRole[] = ["owner", "admin", "marketing"];

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dasbor", icon: LayoutDashboard, roles: EVERYONE },
  { href: "/candidates", label: "Kandidat", icon: Users, roles: CERTIFICATION },
  { href: "/assessors", label: "Asesor", icon: ContactRound, roles: CERTIFICATION },
  { href: "/matching", label: "Pencocokan AI", icon: Sparkles, roles: CERTIFICATION },
  { href: "/leads", label: "Lead", icon: Target, roles: MARKETING },
  { href: "/inbox", label: "Kotak masuk", icon: Inbox, roles: MARKETING },
  { href: "/campaigns", label: "Kampanye", icon: Megaphone, roles: MARKETING },
  { href: "/activity", label: "Aktivitas", icon: History, roles: EVERYONE },
  { href: "/members", label: "Anggota", icon: UserCog, roles: EVERYONE },
  { href: "/settings", label: "Pengaturan", icon: Settings, roles: EVERYONE },
];

/** Hides what the API would refuse with 403. */
export function navFor(role: UserRole): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

/** The nav item for `pathname`: an exact match or its sub-pages ("/candidates/x"). */
export function activeItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}
