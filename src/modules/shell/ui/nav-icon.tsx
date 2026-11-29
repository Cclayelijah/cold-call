import {
  BarChart3Icon,
  BotIcon,
  BriefcaseBusinessIcon,
  ContactIcon,
  FolderKanbanIcon,
  HandshakeIcon,
  LayoutDashboardIcon,
  type LucideIcon,
  MegaphoneIcon,
  PhoneIcon,
  ScrollTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon,
  UsersRoundIcon,
} from "lucide-react";

import type { NavIcon } from "@/modules/shell/domain/navigation";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboardIcon,
  projects: FolderKanbanIcon,
  contacts: ContactIcon,
  calling: PhoneIcon,
  deals: HandshakeIcon,
  campaigns: MegaphoneIcon,
  finance: BriefcaseBusinessIcon,
  analytics: BarChart3Icon,
  automations: BotIcon,
  members: UsersIcon,
  teams: UsersRoundIcon,
  roles: ShieldCheckIcon,
  audit: ScrollTextIcon,
  settings: SettingsIcon,
};

export function NavIconGlyph({ icon, className }: { icon: NavIcon; className?: string }) {
  const Icon = ICONS[icon];
  return <Icon className={className} aria-hidden />;
}
