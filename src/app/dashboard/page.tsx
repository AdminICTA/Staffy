
'use client'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { format, startOfMonth, endOfMonth, subMonths, isWithinInterval, differenceInDays, getMonth } from "date-fns";
import { Calendar, CheckCircle, Clock, UserPlus } from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import { LeaveRequest, User } from "@/lib/types";
import { collection, onSnapshot, query, where, limit, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";


const chartConfig = {
  days: {
    label: "Days",
    color: "hsl(var(--primary))",
  },
}

export default function DashboardPage() {
  const [recentRequests, setRecentRequests] = useState<LeaveRequest[]>([]);
  const [stats, setStats] = useState({
    pendingRequests: 0,
    approvedThisMonth: 0,
    teamOnLeaveToday: 0,
    newEmployees: 0,
  });
  const [monthlyLeaveData, setMonthlyLeaveData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAllData = async () => {
        setLoading(true);

        // Fetch all leave requests for stats and chart
        const leaveRequestsQuery = query(collection(db, "leaveRequests"));
        const leaveRequestsSnapshot = await getDocs(leaveRequestsQuery);
        const allLeaveRequests: LeaveRequest[] = leaveRequestsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LeaveRequest));

        // Fetch all users for stats
        const usersQuery = query(collection(db, "users"));
        const usersSnapshot = await getDocs(usersQuery);
        const allUsers: User[] = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));

        // --- Calculate Stats ---
        const now = new Date();
        const startOfThisMonth = startOfMonth(now);
        const endOfThisMonth = endOfMonth(now);
        const thirtyDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);

        const pendingRequests = allLeaveRequests.filter(req => req.status === 'Pending').length;
        
        const approvedThisMonth = allLeaveRequests.filter(req => {
            const approvedDate = new Date(req.createdAt);
            return req.status === 'Approved' && isWithinInterval(approvedDate, { start: startOfThisMonth, end: endOfThisMonth });
        }).length;

        const teamOnLeaveToday = allLeaveRequests.filter(req => {
            const startDate = new Date(req.startDate);
            const endDate = new Date(req.endDate);
            return req.status === 'Approved' && isWithinInterval(now, { start: startDate, end: endDate });
        }).length;

        const newEmployees = allUsers.filter(user => {
            const joinedDate = new Date(user.joinedDate);
            return joinedDate >= thirtyDaysAgo;
        }).length;

        setStats({
            pendingRequests,
            approvedThisMonth,
            teamOnLeaveToday,
            newEmployees,
        });

        // --- Calculate Monthly Leave Chart Data ---
        const months = Array.from({ length: 6 }, (_, i) => {
          const d = subMonths(now, 5 - i);
          return { month: format(d, 'MMM'), days: 0 };
        });

        allLeaveRequests.forEach(req => {
            if (req.status === 'Approved') {
                const startDate = new Date(req.startDate);
                const monthIndex = getMonth(startDate);
                const currentYear = now.getFullYear();

                const monthData = months.find(m => getMonth(new Date(`${m.month} 1, ${currentYear}`)) === monthIndex);
                if (monthData) {
                    const days = differenceInDays(new Date(req.endDate), startDate) + 1;
                    monthData.days += days;
                }
            }
        });
        setMonthlyLeaveData(months);


        // --- Recent requests ---
        const recentRequestsQuery = query(collection(db, "leaveRequests"), limit(4));
        const unsubscribeRecent = onSnapshot(recentRequestsQuery, (snapshot) => {
            const requests: LeaveRequest[] = [];
            snapshot.forEach((doc) => {
                requests.push({ id: doc.id, ...doc.data() } as LeaveRequest);
            });
            setRecentRequests(requests);
        });

        setLoading(false);

        // Detach listener when component unmounts
        return () => {
            unsubscribeRecent();
        };
    };

    fetchAllData();
  }, []);

  const getStatusVariant = (status: LeaveRequest['status']) => {
    switch (status) {
      case 'Approved':
      case 'Recommended':
        return 'default';
      case 'Pending':
        return 'secondary';
      case 'Denied':
        return 'destructive';
      default:
        return 'secondary';
    }
  };

  const getStatusClass = (status: LeaveRequest['status']) => {
     switch (status) {
      case 'Approved':
      case 'Recommended':
        return 'bg-green-500/20 text-green-700 border-green-500/30';
      case 'Pending':
        return 'bg-yellow-500/20 text-yellow-700 border-yellow-500/30';
      case 'Denied':
        return 'bg-red-500/20 text-red-700 border-red-500/30';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  }


  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold font-headline">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's your team's overview.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? <div className="text-2xl font-bold">...</div> : <div className="text-2xl font-bold">{stats.pendingRequests}</div>}
            <p className="text-xs text-muted-foreground">Awaiting your approval</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved This Month</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? <div className="text-2xl font-bold">...</div> : <div className="text-2xl font-bold">+{stats.approvedThisMonth}</div>}
            <p className="text-xs text-muted-foreground">In {format(new Date(), 'MMMM')}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team On Leave</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? <div className="text-2xl font-bold">...</div> : <div className="text-2xl font-bold">{stats.teamOnLeaveToday}</div>}
            <p className="text-xs text-muted-foreground">Employees on leave today</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">New Employees</CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loading ? <div className="text-2xl font-bold">...</div> : <div className="text-2xl font-bold">+{stats.newEmployees}</div>}
            <p className="text-xs text-muted-foreground">In the last 30 days</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-8 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="font-headline">Leave Overview</CardTitle>
            <CardDescription>Leave days taken by your team this year.</CardDescription>
          </CardHeader>
          <CardContent>
             {loading ? <div className="h-[300px] w-full flex items-center justify-center">Loading Chart...</div> :
                <ChartContainer config={chartConfig} className="h-[300px] w-full">
                  <BarChart accessibilityLayer data={monthlyLeaveData}>
                    <CartesianGrid vertical={false} />
                    <XAxis
                      dataKey="month"
                      tickLine={false}
                      tickMargin={10}
                      axisLine={false}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickMargin={10}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={<ChartTooltipContent />}
                    />
                    <Bar dataKey="days" fill="var(--color-days)" radius={8} />
                  </BarChart>
                </ChartContainer>
              }
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="font-headline">Recent Leave Requests</CardTitle>
            <CardDescription>The latest leave requests from your team.</CardDescription>
          </CardHeader>
          <CardContent>
             <div className="overflow-x-auto">
                 <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center">Loading...</TableCell>
                      </TableRow>
                    ) : recentRequests.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center">No recent requests found.</TableCell>
                      </TableRow>
                    ) : recentRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-8 w-8">
                               <AvatarImage src={request.userAvatar || undefined} alt={request.userName}/>
                               <AvatarFallback>{(request.userName || 'U').charAt(0)}</AvatarFallback>
                            </Avatar>
                            <span className="font-medium whitespace-nowrap">{request.userName || request.userId}</span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {format(new Date(request.startDate), 'MMM d')} - {format(new Date(request.endDate), 'MMM d')}
                        </TableCell>
                        <TableCell>
                          <Badge variant={getStatusVariant(request.status)}
                            className={getStatusClass(request.status)}>
                              {request.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
             </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
