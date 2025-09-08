
'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Briefcase,
  CalendarCheck,
  LayoutDashboard,
  LineChart,
  LogOut,
  Settings,
  Users,
  UserCog,
} from 'lucide-react'
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
} from '@/components/ui/sidebar'
import { Logo } from '@/components/logo'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { usePathname, useRouter } from 'next/navigation'
import { auth, db } from '@/lib/firebase'
import { signOut, onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth'
import { useToast } from '@/hooks/use-toast'
import { doc, onSnapshot } from 'firebase/firestore'
import type { User } from '@/lib/types'

const allMenuItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['Admin', 'HOD', 'Divisional Head', 'Division CC', 'Staff'] },
  { href: '/dashboard/leave', label: 'Leave', icon: CalendarCheck, roles: ['Admin', 'HOD', 'Divisional Head', 'Division CC', 'Staff'] },
  { href: '/dashboard/users', label: 'Users', icon: Users, roles: ['Admin'] },
  { href: '/dashboard/users', label: 'Staff', icon: Users, roles: ['HOD', 'Divisional Head', 'Division CC'] },
  { href: '/dashboard/divisions', label: 'Divisions', icon: Briefcase, roles: ['Admin'] },
  { href: '/dashboard/reports', label: 'Reports', icon: LineChart, roles: ['Admin', 'HOD', 'Divisional Head', 'Division CC'] },
  { href: '/dashboard/profile', label: 'Personal Details', icon: UserCog, roles: ['Admin', 'HOD', 'Divisional Head', 'Division CC', 'Staff'] },
]

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { toast } = useToast()
  const [user, setUser] = React.useState<FirebaseUser | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [currentUser, setCurrentUser] = React.useState<User | null>(null)

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
      } else {
        setUser(null);
        router.push('/login');
      }
      setLoading(false);
    }, (error) => {
      toast({ title: 'Authentication Error', description: error.message, variant: 'destructive' })
      setLoading(false);
    });

    return () => unsubscribe();
  }, [router, toast]);


  React.useEffect(() => {
    if (user) {
      const unsub = onSnapshot(doc(db, "users", user.uid), (doc) => {
        if (doc.exists()) {
          setCurrentUser({ id: doc.id, ...doc.data() } as User)
        } else {
          // Handle case where user document doesn't exist
          setCurrentUser(null)
        }
      });
      return () => unsub();
    } else {
        setCurrentUser(null)
    }
  }, [user]);

  const handleLogout = async () => {
    try {
      await signOut(auth)
      router.push('/login')
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Logout Failed',
        description: error.message,
      })
    }
  }

  const getInitials = (name: string) => {
    if (!name) return '';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('');
  };
  
  const menuItems = React.useMemo(() => {
    if (!currentUser) return [];
    return allMenuItems.filter(item => item.roles.includes(currentUser.role));
  }, [currentUser]);

  if (loading || !currentUser) {
     return (
        <div className="flex h-screen items-center justify-center">
            <p>Loading...</p>
        </div>
     )
  }
  
  if (!user) {
    return null; // or a loading spinner, as the redirect will happen
  }

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2">
            <Logo />
            <div className="grow" />
            <SidebarTrigger />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            {menuItems.map((item) => (
              <SidebarMenuItem key={item.label}>
                <SidebarMenuButton
                  asChild
                  isActive={pathname === item.href}
                  tooltip={item.label}
                >
                  <Link href={item.href} prefetch={false}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="flex h-auto w-full items-center justify-start gap-2 p-2"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage
                    src={currentUser?.avatar || undefined}
                    alt={currentUser?.name}
                  />
                  <AvatarFallback>{currentUser ? getInitials(currentUser.name) : '...'}</AvatarFallback>
                </Avatar>
                <div className="text-left group-data-[collapsible=icon]:hidden">
                  <p className="font-medium truncate">{currentUser?.name ?? 'Loading...'}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {currentUser?.email ?? ''}
                  </p>
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                 <Link href="/dashboard/profile">
                    <Settings className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                 </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <main className="min-h-dvh p-4 sm:p-6 lg:p-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  )
}
