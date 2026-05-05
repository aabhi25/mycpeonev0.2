import { useGetCurrentUser } from "@workspace/api-client-react";
import { User, Shield, Link as LinkIcon, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";

export default function Settings() {
  const { data: user, isLoading } = useGetCurrentUser();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
        <p className="text-muted-foreground">Manage your account and platform preferences.</p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="w-full justify-start border-b rounded-none h-auto bg-transparent p-0">
          <TabsTrigger value="profile" className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-2 bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none">
            <User className="h-4 w-4 mr-2" /> Profile
          </TabsTrigger>
          <TabsTrigger value="team" className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-2 bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none">
            <Shield className="h-4 w-4 mr-2" /> Team & Roles
          </TabsTrigger>
          <TabsTrigger value="integrations" className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-2 bg-transparent data-[state=active]:bg-transparent data-[state=active]:shadow-none">
            <LinkIcon className="h-4 w-4 mr-2" /> Integrations
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="profile" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
              <CardDescription>This is a read-only view of your profile data.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-6">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-20 w-20 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-[200px]" />
                      <Skeleton className="h-3 w-[100px]" />
                    </div>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2"><Skeleton className="h-4 w-[50px]"/><Skeleton className="h-10 w-full"/></div>
                    <div className="space-y-2"><Skeleton className="h-4 w-[50px]"/><Skeleton className="h-10 w-full"/></div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="flex items-center gap-6 pb-6 border-b">
                    <Avatar className="h-20 w-20 border">
                      <AvatarImage src={user?.avatarUrl || ""} />
                      <AvatarFallback className="text-xl bg-primary/10 text-primary">
                        {user?.name?.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="text-xl font-semibold">{user?.name}</h3>
                      <p className="text-muted-foreground capitalize">{user?.role}</p>
                    </div>
                  </div>
                  
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Full Name</Label>
                      <Input value={user?.name || ""} disabled readOnly />
                    </div>
                    <div className="space-y-2">
                      <Label>Email Address</Label>
                      <Input value={user?.email || ""} disabled readOnly />
                    </div>
                    <div className="space-y-2">
                      <Label>Role</Label>
                      <Input value={user?.role.toUpperCase() || ""} disabled readOnly className="font-mono bg-muted/50" />
                    </div>
                    <div className="space-y-2">
                      <Label>User ID</Label>
                      <Input value={`USR-${user?.id.toString().padStart(4, '0')}` || ""} disabled readOnly className="font-mono bg-muted/50" />
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="team" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Team Management</CardTitle>
              <CardDescription>Invite and manage team members and permissions.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground border border-dashed rounded-lg bg-muted/10">
                <Shield className="mx-auto h-10 w-10 mb-3 opacity-20" />
                <h3 className="font-semibold text-foreground mb-1">Role Management</h3>
                <p className="max-w-md mx-auto text-sm">Granular RBAC (Role-Based Access Control) is being configured. Only Administrators currently have full access.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="integrations" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Connected Platforms</CardTitle>
              <CardDescription>Manage your connections to external job boards and tools.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded bg-[#0077B5] flex items-center justify-center text-white font-bold text-xl">in</div>
                    <div>
                      <div className="font-semibold">LinkedIn Recruiter</div>
                      <div className="text-xs text-muted-foreground">Connected to primary corporate account</div>
                    </div>
                  </div>
                  <Button variant="outline" className="text-emerald-600 border-emerald-200 hover:bg-emerald-50 pointer-events-none">
                    <CheckCircle2 className="mr-2 h-4 w-4" /> Connected
                  </Button>
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded bg-[#2164f3] flex items-center justify-center text-white font-bold">I</div>
                    <div>
                      <div className="font-semibold">Indeed Employer</div>
                      <div className="text-xs text-muted-foreground">Connected to primary corporate account</div>
                    </div>
                  </div>
                  <Button variant="outline" className="text-emerald-600 border-emerald-200 hover:bg-emerald-50 pointer-events-none">
                    <CheckCircle2 className="mr-2 h-4 w-4" /> Connected
                  </Button>
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded bg-[#ff7b54] flex items-center justify-center text-white font-bold">N</div>
                    <div>
                      <div className="font-semibold">Naukri.com</div>
                      <div className="text-xs text-muted-foreground">Not connected</div>
                    </div>
                  </div>
                  <Button variant="outline">
                    Connect
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
