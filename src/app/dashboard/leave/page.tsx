
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle } from "lucide-react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { useEffect, useState, useMemo } from "react";
import type { LeaveRequest, User } from "@/lib/types";
import { collection, onSnapshot, query, where, addDoc, doc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { CalendarIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth'


const leaveRequestSchema = z.object({
  leaveType: z.enum(['Annual', 'Sick', 'Unpaid', 'Maternity', 'Casual']),
  dates: z.object({
    from: z.date({ required_error: "Start date is required." }),
    to: z.date({ required_error: "End date is required." }),
  }),
  reason: z.string().min(1, "Reason is required."),
  actingOfficerId: z.string().min(1, "Acting officer is required."),
  recommenderId: z.string().min(1, "Recommender is required."),
  approverId: z.string().min(1, "Approver is required."),
});


export default function LeavePage() {
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { toast } = useToast();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const form = useForm<z.infer<typeof leaveRequestSchema>>({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: {
      reason: "",
    },
  });
  
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          setCurrentUser({ id: userDoc.id, ...userDoc.data() } as User);
        }
      } else {
        setCurrentUser(null);
      }
      setAuthLoading(false);
    });

     const usersUnsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
      const usersData: User[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
      setUsers(usersData);
    });

    return () => {
      unsubscribeAuth();
      usersUnsubscribe();
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    
    setLoading(true);

    let q = query(collection(db, "leaveRequests"));

    // Filter requests based on user role
    if (currentUser.role === 'Staff') {
        q = query(q, where("userId", "==", currentUser.id));
    } else if (currentUser.role === 'Division CC' || currentUser.role === 'Divisional Head') {
        // Show requests from their division OR requests where they are the recommender
        q = query(q, where("userDivision", "==", currentUser.division));
    } else if (currentUser.role === 'HOD') {
        q = query(q, where("approverId", "==", currentUser.id));
    }
    // Admin sees all requests without filters

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const requests: LeaveRequest[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LeaveRequest));
      setLeaveRequests(requests);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching leave requests:", error);
      toast({ variant: 'destructive', title: 'Error', description: "Could not fetch leave requests."});
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser, toast]);


  const onSubmit = async (data: z.infer<typeof leaveRequestSchema>) => {
    if (!user || !currentUser) {
      toast({ variant: "destructive", title: "Not Authenticated", description: "You must be logged in to submit a request." });
      return;
    }
    
    try {
      const newLeaveRequest = {
        userId: user.uid,
        leaveType: data.leaveType,
        startDate: data.dates.from.toISOString(),
        endDate: data.dates.to.toISOString(),
        reason: data.reason,
        actingOfficerId: data.actingOfficerId,
        recommenderId: data.recommenderId,
        approverId: data.approverId,
        status: 'Pending' as const,
        createdAt: new Date().toISOString(),
        userName: currentUser.name,
        userDesignation: currentUser.designation,
        userDivision: currentUser.division,
        userAvatar: currentUser.avatar,
      };

      await addDoc(collection(db, "leaveRequests"), newLeaveRequest);

      toast({
        title: "Leave Request Submitted",
        description: "Your request has been sent for approval.",
      });

      setIsModalOpen(false);
      form.reset();
    } catch (error: any) {
      console.error("Error submitting leave request:", error);
      toast({
        variant: "destructive",
        title: "Submission Failed",
        description: error.message,
      });
    }
  };

  const handleStatusChange = async (requestId: string, newStatus: LeaveRequest['status']) => {
      if (!user) {
         toast({ variant: 'destructive', title: 'Not authorized' });
         return;
      }
      try {
          const requestRef = doc(db, 'leaveRequests', requestId);
          await updateDoc(requestRef, { status: newStatus });
          toast({ title: 'Status Updated', description: `Request has been ${newStatus.toLowerCase()}.` });
      } catch (error: any) {
          toast({ variant: 'destructive', title: 'Update Failed', description: error.message });
      }
  };

  const getStatusClass = (status: LeaveRequest['status']) => {
     switch (status) {
      case 'Approved':
        return 'bg-green-100 text-green-800 border-green-200';
       case 'Recommended':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Denied':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  }
  
  const leaveDays = form.watch('dates') ? (form.getValues('dates.to') && form.getValues('dates.from') ? Math.max(0, (form.getValues('dates.to').getTime() - form.getValues('dates.from').getTime()) / (1000 * 3600 * 24)) + 1 : 0) : 0;
  
  const divisionHeads = users.filter(u => u.role === 'Divisional Head');
  const hods = users.filter(u => u.role === 'HOD');
  const divisionCCs = users.filter(u => u.role === 'Division CC');
  const actingOfficers = useMemo(() => {
    if (!currentUser) return [];
    return users.filter(u => u.division === currentUser.division && u.id !== currentUser.id);
  }, [currentUser, users]);


  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-headline">Leave Management</h1>
          <p className="text-muted-foreground">Review and manage all employee leave requests.</p>
        </div>
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogTrigger asChild>
            <Button>
              <PlusCircle className="mr-2 h-4 w-4" />
              Request Leave
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle className="font-headline">New Leave Request</DialogTitle>
              <DialogDescription>
                Fill out the form below to request time off.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid max-h-[70vh] gap-4 overflow-y-auto p-1">
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="leaveType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Leave Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a leave type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Annual">Annual</SelectItem>
                            <SelectItem value="Sick">Sick</SelectItem>
                            <SelectItem value="Unpaid">Unpaid</SelectItem>
                            <SelectItem value="Maternity">Maternity</SelectItem>
                            <SelectItem value="Casual">Casual</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                   <FormItem>
                      <FormLabel>Number of Days</FormLabel>
                      <Input value={leaveDays.toFixed(0)} disabled />
                    </FormItem>
                </div>

                <FormField
                  control={form.control}
                  name="dates"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Leave Dates</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={cn(
                                "pl-3 text-left font-normal",
                                !field.value?.from && "text-muted-foreground"
                              )}
                            >
                              {field.value?.from ? (
                                field.value.to ? (
                                  <>
                                    {format(field.value.from, "LLL dd, y")} -{" "}
                                    {format(field.value.to, "LLL dd, y")}
                                  </>
                                ) : (
                                  format(field.value.from, "LLL dd, y")
                                )
                              ) : (
                                <span>Pick a date range</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={field.value?.from}
                            selected={{ from: field.value?.from, to: field.value?.to }}
                            onSelect={(range) => range && field.onChange(range)}
                            numberOfMonths={2}
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="reason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reason</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Please provide a reason for your leave..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="actingOfficerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Acting Officer</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select from your division" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {actingOfficers.map(user => <SelectItem key={user.id} value={user.id}>{user.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="recommenderId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Recommend Officer</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select recommender" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                              {divisionCCs.map(user => <SelectItem key={user.id} value={user.id}>{user.name} (Div. CC)</SelectItem>)}
                              {divisionHeads.map(user => <SelectItem key={user.id} value={user.id}>{user.name} (Div. Head)</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="approverId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Approve Officer</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select approver" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {divisionHeads.map(user => <SelectItem key={user.id} value={user.id}>{user.name} (Div. Head)</SelectItem>)}
                            {hods.map(user => <SelectItem key={user.id} value={user.id}>{user.name} (HOD)</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <DialogFooter className="mt-4">
                   <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={form.formState.isSubmitting || authLoading}>
                    {form.formState.isSubmitting ? "Submitting..." : "Submit Request"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Leave Requests</CardTitle>
          <CardDescription>A list of all leave requests requiring your attention.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Leave Type</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                 <TableRow>
                  <TableCell colSpan={5} className="text-center">Loading...</TableCell>
                </TableRow>
              ) : leaveRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center">No leave requests found.</TableCell>
                </TableRow>
              ) : leaveRequests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="font-medium">{request.userName || request.userId}</div>
                    </div>
                  </TableCell>
                  <TableCell>{request.leaveType}</TableCell>
                  <TableCell>
                    {format(new Date(request.startDate), "MMM d, yyyy")} - {format(new Date(request.endDate), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell>
                    <Badge variant={'outline'} className={`capitalize ${getStatusClass(request.status)}`}>
                      {request.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleStatusChange(request.id, 'Approved')}>Approve</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleStatusChange(request.id, 'Recommended')}>Recommend</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleStatusChange(request.id, 'Denied')}>Deny</DropdownMenuItem>
                        <DropdownMenuItem>View Details</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
