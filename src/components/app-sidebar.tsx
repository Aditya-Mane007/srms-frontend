import { Link, useLocation } from "react-router"
import {
  BuildingIcon,
  CalendarIcon,
  Building2Icon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  FileSpreadsheetIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  ShieldIcon,
} from "lucide-react"
import { useCan, usePermissions } from "@/access"
import { useAuth } from "@/auth"
import { ALL, useCompanies, useSelection } from "@/data"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"

const nav: { title: string; to?: string; icon: typeof ShieldIcon; need?: string[] }[] = [
  { title: "Dashboard", to: "/", icon: LayoutDashboardIcon },
  { title: "Companies", to: "/companies", icon: BuildingIcon, need: ["companies:read"] },
  { title: "Months", to: "/months", icon: CalendarIcon, need: ["companies:read"] },
  { title: "Registers", to: "/registers", icon: FileSpreadsheetIcon },
]

// Identity and access: grouped under one collapsible "IAM" item
const iam: { title: string; to: string; need: string[] }[] = [
  { title: "Users", to: "/users", need: ["users:manage", "companies:assign"] },
  { title: "Roles", to: "/roles", need: ["roles:manage", "users:manage"] },
]

/** sidebar-07's team switcher, used as the company picker. */
function CompanySwitcher() {
  const { isMobile } = useSidebar()
  const { sel, select } = useSelection()
  const { data: companies = [] } = useCompanies()
  const company = companies.find((c) => c.id === sel.companyId)
  const all = sel.companyId === ALL
  const { data: me } = usePermissions()
  const item = (id: string) => ({
    "aria-current": id === sel.companyId || undefined,
    className: id === sel.companyId ? "bg-accent font-medium text-accent-foreground" : undefined,
    onClick: () => select({ companyId: id }),
  })

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" aria-label="Choose company" />}>
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-xs font-semibold text-sidebar-primary-foreground">
              {all ? <Building2Icon className="size-4" /> : (company?.code.slice(0, 3) ?? "—")}
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{all ? "All companies" : (company?.name ?? "No companies assigned")}</span>
              <span className="truncate text-xs">{all ? `${companies.length} ${companies.length === 1 ? "company" : "companies"}` : company ? company.code : "Ask your admin for access"}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56" align="start" side={isMobile ? "bottom" : "right"} sideOffset={4}>
            <DropdownMenuGroup className="flex flex-col gap-1">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Company</DropdownMenuLabel>
              {me?.companiesAll && (
                <DropdownMenuItem {...item(ALL)}>
                  <Building2Icon /> All companies
                </DropdownMenuItem>
              )}
              {companies.map((c) => (
                <DropdownMenuItem key={c.id} {...item(c.id)}>
                  {c.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function NavUser() {
  const { auth, logout } = useAuth()
  const { isMobile } = useSidebar()
  if (auth.status !== "in") return null
  const { name, email, tenant } = auth.me
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" aria-label="Account menu" />}>
            <Avatar>
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-xs">{tenant.name}</span>
            </div>
            <ChevronsUpDownIcon className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56" side={isMobile ? "bottom" : "right"} align="end" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="font-normal">
                <span className="block truncate font-medium text-foreground">{name}</span>
                <span className="block truncate text-xs">{email}</span>
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout}>
              <LogOutIcon /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

export function AppSidebar() {
  const { pathname } = useLocation()
  const can = useCan()
  const iamLinks = iam.filter((l) => can(...l.need))
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <CompanySwitcher />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            {nav.filter((n) => !n.need || can(...n.need)).map(({ title, to, icon: Icon }) => (
              <SidebarMenuItem key={title}>
                {to ? (
                  <SidebarMenuButton
                    tooltip={title}
                    isActive={to === "/" ? pathname === "/" : pathname.startsWith(to)}
                    render={<Link to={to} />}
                  >
                    <Icon />
                    <span>{title}</span>
                  </SidebarMenuButton>
                ) : (
                  <>
                    <SidebarMenuButton disabled tooltip={`${title} (coming soon)`}>
                      <Icon />
                      <span>{title}</span>
                    </SidebarMenuButton>
                    <SidebarMenuBadge>Soon</SidebarMenuBadge>
                  </>
                )}
              </SidebarMenuItem>
            ))}
            {iamLinks.length > 0 && (
              <Collapsible defaultOpen={iamLinks.some((l) => pathname.startsWith(l.to))} render={<SidebarMenuItem />}>
                <CollapsibleTrigger render={<SidebarMenuButton tooltip="IAM" className="group/iam" />}>
                  <ShieldIcon />
                  <span>IAM</span>
                  <ChevronRightIcon className="ml-auto transition-transform group-data-[panel-open]/iam:rotate-90" />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {iamLinks.map((l) => (
                      <SidebarMenuSubItem key={l.to}>
                        <SidebarMenuSubButton isActive={pathname.startsWith(l.to)} render={<Link to={l.to} />}>
                          <span>{l.title}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </Collapsible>
            )}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
