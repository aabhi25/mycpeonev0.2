import React from "react";
import { Link, useLocation } from "wouter";
import {
  Briefcase,
  Users,
  LayoutDashboard,
  Settings,
  Menu,
  Search,
  Bell,
  ChevronDown,
  Building,
  ShieldAlert,
  KanbanSquare,
  LogOut,
  ShieldCheck,
  Key,
  Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/auth-context";

const MODULE_META: Record<string, { name: string; icon: React.ElementType; tone: string }> = {
  recruitment: { name: "Recruitment", icon: Briefcase, tone: "text-primary" },
  hr: { name: "HR & Admin", icon: Building, tone: "text-violet-500" },
  it: { name: "IT", icon: ShieldAlert, tone: "text-emerald-500" },
};

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  const allowed = user?.allowedModules ?? [];
  const hasRecruitment = allowed.includes("recruitment");

  const navigation: Array<{ name: string; href: string; icon: React.ElementType }> = [];
  if (hasRecruitment) {
    navigation.push(
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Jobs", href: "/jobs", icon: Briefcase },
      { name: "Candidates", href: "/candidates", icon: Users },
      { name: "Pipeline", href: "/pipeline", icon: KanbanSquare },
    );
  }

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "??";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="w-64 flex-shrink-0 border-r bg-sidebar flex flex-col justify-between hidden md:flex">
        <div>
          <div className="p-4 border-b">
            <div className="mb-4">
              <img
                src={`${import.meta.env.BASE_URL}mycpe-logo.png`}
                alt="MyCPE One"
                className="h-7 w-auto"
              />
              <span className="block mt-1 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                HRMS 24×7
              </span>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full justify-between shadow-sm bg-card hover:bg-accent/10">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-primary" />
                    <span>Recruitment</span>
                  </div>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="start">
                <DropdownMenuLabel>Your Modules</DropdownMenuLabel>
                {allowed.length === 0 && (
                  <div className="px-2 py-2 text-xs text-muted-foreground">
                    No modules enabled. Contact your administrator.
                  </div>
                )}
                {allowed.map((key) => {
                  const meta = MODULE_META[key];
                  if (!meta) return null;
                  const Icon = meta.icon;
                  const isActive = key === "recruitment";
                  return (
                    <DropdownMenuItem key={key} asChild>
                      <Link href={isActive ? "/" : `/modules/${key}`}>
                        <div className="flex items-center gap-2 w-full cursor-pointer">
                          <Icon className={`h-4 w-4 ${meta.tone}`} />
                          <span className="flex-1">{meta.name}</span>
                          {!isActive && (
                            <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                              Soon
                            </span>
                          )}
                        </div>
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            {user?.businessName && (
              <div className="mt-3 text-[11px] text-muted-foreground">
                <div className="font-medium text-foreground/80">{user.businessName}</div>
              </div>
            )}
          </div>

          <nav className="p-2 space-y-1">
            {navigation.map((item) => {
              const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
              return (
                <Link key={item.name} href={item.href}>
                  <div
                    className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md cursor-pointer transition-colors ${
                      isActive
                        ? "bg-primary/10 text-primary"
                        : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    }`}
                  >
                    <item.icon className={`h-4 w-4 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                    {item.name}
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                data-testid="profile-menu-trigger"
                className="w-full flex items-center gap-3 rounded-md px-2 py-2 hover:bg-sidebar-accent transition-colors text-left"
              >
                <Avatar className="h-9 w-9 border border-border">
                  <AvatarImage src={user?.avatarUrl || ""} />
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-medium leading-none truncate">{user?.name}</span>
                  <span className="text-xs text-muted-foreground mt-1 capitalize">
                    {user?.role?.replace("_", " ")}
                  </span>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm font-medium">{user?.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">{user?.email}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/settings">
                  <div className="flex items-center gap-2 w-full cursor-pointer">
                    <Settings className="h-4 w-4" />
                    <span>Settings</span>
                  </div>
                </Link>
              </DropdownMenuItem>
              {user?.role === "business_admin" && (
                <DropdownMenuItem asChild>
                  <Link href="/users">
                    <div className="flex items-center gap-2 w-full cursor-pointer">
                      <Users className="h-4 w-4" />
                      <span>Manage Users</span>
                    </div>
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                data-testid="logout-button"
                onClick={() => logout()}
                className="text-destructive focus:text-destructive cursor-pointer"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b bg-card flex items-center justify-between px-4 flex-shrink-0 z-10">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" className="md:hidden">
              <Menu className="h-4 w-4" />
            </Button>
            <div className="text-sm text-muted-foreground font-medium hidden sm:block">
              {location === "/"
                ? "Dashboard"
                : location
                    .split("/")
                    .filter(Boolean)
                    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
                    .join(" / ")}
            </div>
          </div>

          <div className="flex-1 max-w-md px-4 hidden md:block">
            <div className="relative group">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search candidates, jobs... (Ctrl+K)"
                className="h-9 w-full rounded-md border border-input bg-muted/50 px-9 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="default" size="sm" className="hidden sm:flex rounded-full">
              Explore Services
            </Button>
            <Button variant="ghost" size="icon" className="relative text-muted-foreground">
              <Bell className="h-5 w-5" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-accent border-2 border-card"></span>
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-auto bg-background p-6">
          <div className="mx-auto max-w-6xl">{children}</div>
        </div>
      </main>
    </div>
  );
}

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .substring(0, 2)
        .toUpperCase()
    : "SU";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="w-64 flex-shrink-0 border-r bg-sidebar flex flex-col justify-between hidden md:flex">
        <div>
          <div className="p-4 border-b">
            <img
              src={`${import.meta.env.BASE_URL}mycpe-logo.png`}
              alt="MyCPE One"
              className="h-7 w-auto"
            />
            <span className="block mt-1 text-[10px] font-medium uppercase tracking-wider text-accent">
              Superadmin Console
            </span>
          </div>
          <nav className="p-2 space-y-1">
            <Link href="/admin">
              <div
                data-testid="admin-nav-businesses"
                className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md cursor-pointer ${
                  location === "/admin" || location === "/admin/"
                    ? "bg-primary/10 text-primary"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Businesses
              </div>
            </Link>
            <Link href="/admin/database">
              <div
                data-testid="admin-nav-database"
                className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md cursor-pointer ${
                  location.startsWith("/admin/database")
                    ? "bg-primary/10 text-primary"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                }`}
              >
                <Database className="h-4 w-4" />
                Database
              </div>
            </Link>
            <Link href="/admin/api-keys">
              <div
                data-testid="admin-nav-api-keys"
                className={`flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md cursor-pointer ${
                  location === "/admin/api-keys"
                    ? "bg-primary/10 text-primary"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                }`}
              >
                <Key className="h-4 w-4" />
                API
              </div>
            </Link>
          </nav>
        </div>
        <div className="p-3 border-t">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                data-testid="profile-menu-trigger"
                className="w-full flex items-center gap-3 rounded-md px-2 py-2 hover:bg-sidebar-accent transition-colors text-left"
              >
                <Avatar className="h-9 w-9 border border-border">
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col flex-1 min-w-0">
                  <span className="text-sm font-medium leading-none truncate">{user?.name}</span>
                  <span className="text-xs text-muted-foreground mt-1">Superadmin</span>
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>{user?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                data-testid="logout-button"
                onClick={() => logout()}
                className="text-destructive focus:text-destructive cursor-pointer"
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b bg-card flex items-center px-4 flex-shrink-0">
          <div className="text-sm font-medium">Platform Administration</div>
        </header>
        <div className="flex-1 overflow-auto bg-background p-6">
          <div className="mx-auto max-w-6xl">{children}</div>
        </div>
      </main>
    </div>
  );
}
