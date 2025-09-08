
'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { User } from '@/lib/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Briefcase, Calendar, Check, CircleUserRound, Mail, Phone, X, DollarSign, Fingerprint } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

export default function UserProfilePage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.id as string;
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userId) {
      const fetchUser = async () => {
        setLoading(true);
        const userDoc = await getDoc(doc(db, 'users', userId));
        if (userDoc.exists()) {
          setUser({ id: userDoc.id, ...userDoc.data() } as User);
        } else {
          // TODO: Handle user not found case, maybe redirect
          console.error('User not found');
        }
        setLoading(false);
      };
      fetchUser();
    }
  }, [userId]);

  if (loading) {
    return <div className="flex h-screen items-center justify-center">Loading user profile...</div>;
  }

  if (!user) {
    return <div className="flex h-screen items-center justify-center">User not found.</div>;
  }
  
  const getInitials = (name: string) => {
    if (!name) return '';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  const InventoryItem = ({ label, value }: { label: string; value: boolean | string | undefined }) => (
    <div className="flex items-center gap-2 text-sm">
      {value ? <Check className="h-4 w-4 text-green-600" /> : <X className="h-4 w-4 text-destructive" />}
      <span className={!!value ? 'text-foreground' : 'text-muted-foreground'}>{label}</span>
      {typeof value === 'string' && value && <span className="text-foreground font-semibold">{`(${value})`}</span>}
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold font-headline">User Profile</h1>
          <p className="text-muted-foreground">Detailed view of the user's information.</p>
        </div>
      </div>
      
      <Card>
        <CardHeader className="flex flex-col items-center justify-center text-center">
            <Avatar className="h-24 w-24 mb-4 border-2 border-primary">
                <AvatarImage src={user.avatar || undefined} alt={user.name} />
                <AvatarFallback className="text-3xl">{getInitials(user.name)}</AvatarFallback>
            </Avatar>
            <CardTitle className="text-2xl">{user.name}</CardTitle>
            <CardDescription className="flex items-center gap-2">
                {user.designation} <Badge variant={ user.role === 'Admin' ? 'destructive' : 'default' }>{user.role}</Badge>
            </CardDescription>
        </CardHeader>
        <CardContent className="mt-4 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                
                <Card className="p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2"><CircleUserRound className="h-5 w-5 text-primary" /> Personal Details</h3>
                    <Separator className="mb-3" />
                    <div className="space-y-2 text-sm">
                        <p><strong>Email:</strong> <span className="text-muted-foreground break-all">{user.email}</span></p>
                        <p><strong>Phone:</strong> <span className="text-muted-foreground">{user.mobile || 'N/A'}</span></p>
                        <p><strong>NIC:</strong> <span className="text-muted-foreground">{user.nic || 'N/A'}</span></p>
                        <p><strong>Date of Birth:</strong> <span className="text-muted-foreground">{user.dob ? new Date(user.dob).toLocaleDateString() : 'N/A'}</span></p>
                    </div>
                </Card>

                <Card className="p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2"><Briefcase className="h-5 w-5 text-primary" /> Employment Details</h3>
                    <Separator className="mb-3" />
                    <div className="space-y-2 text-sm">
                        <p><strong>Division:</strong> <span className="text-muted-foreground">{user.division === 'Other' ? user.divisionRemarks : user.division || 'Unassigned'}</span></p>
                        <p><strong>Appointment Date:</strong> <span className="text-muted-foreground">{user.appointmentDate ? new Date(user.appointmentDate).toLocaleDateString() : 'N/A'}</span></p>
                        <p><strong>Joined Date:</strong> <span className="text-muted-foreground">{user.joinedDate ? new Date(user.joinedDate).toLocaleDateString() : 'N/A'}</span></p>
                    </div>
                </Card>

                 <Card className="p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2"><DollarSign className="h-5 w-5 text-primary" /> Salary Details</h3>
                    <Separator className="mb-3" />
                    <div className="space-y-2 text-sm">
                        <p><strong>Basic Salary:</strong> <span className="text-muted-foreground">{user.basicSalary || 'N/A'}</span></p>
                        <p><strong>Salary Code:</strong> <span className="text-muted-foreground">{user.salaryCode || 'N/A'}</span></p>
                    </div>
                </Card>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {user.inventory && (
                  <Card className="p-4">
                      <h3 className="font-semibold mb-3 flex items-center gap-2"><Check className="h-5 w-5 text-primary" /> Inventory</h3>
                      <Separator className="mb-3" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <InventoryItem label="PC / Laptop" value={user.inventory.pcLaptop} />
                          <InventoryItem label="LGN Account" value={user.inventory.lgnAccount} />
                          <InventoryItem label="Router" value={user.inventory.router} />
                          <InventoryItem label="UPS" value={user.inventory.ups} />
                          <InventoryItem label="Printer" value={user.inventory.printer} />
                      </div>
                  </Card>
                 )}

                {user.workingHistory && user.workingHistory.length > 0 && (
                    <Card className="p-4">
                        <h3 className="font-semibold mb-3 flex items-center gap-2"><Calendar className="h-5 w-5 text-primary" /> Working History</h3>
                         <Separator className="mb-3" />
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                        {user.workingHistory.map((item, index) => (
                            <div key={index} className="flex items-center gap-4 p-2 rounded-md bg-muted/50">
                                <Briefcase className="h-4 w-4 text-muted-foreground" />
                                <div>
                                   <p className="font-medium">{item.name}</p>
                                   <p className="text-sm text-muted-foreground">{item.place}</p>
                                </div>
                            </div>
                        ))}
                        </div>
                    </Card>
                )}
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
