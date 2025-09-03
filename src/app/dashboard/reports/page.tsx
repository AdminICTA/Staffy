
'use client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, Pie, PieChart, Sector, XAxis, YAxis } from "recharts";
import { useMemo, useState, useEffect } from "react";
import type { PieSectorDataItem } from 'recharts/types/polar/Pie';
import { LeaveRequest } from "@/lib/types";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

const leaveByMonthData = [
  { month: "Jan", Approved: 5, Denied: 1 },
  { month: "Feb", Approved: 7, Denied: 2 },
  { month: "Mar", Approved: 6, Denied: 1 },
  { month: "Apr", Approved: 8, Denied: 3 },
  { month: "May", Approved: 10, Denied: 2 },
  { month: "Jun", Approved: 9, Denied: 1 },
];

const barChartConfig = {
  Approved: { label: "Approved", color: "hsl(var(--chart-2))" },
  Denied: { label: "Denied", color: "hsl(var(--chart-5))" },
};

export default function ReportsPage() {
    const [activeIndex, setActiveIndex] = useState(0);
    const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      const unsubscribe = onSnapshot(collection(db, "leaveRequests"), (snapshot) => {
        const requests: LeaveRequest[] = [];
        snapshot.forEach((doc) => {
          requests.push({ id: doc.id, ...doc.data() } as LeaveRequest);
        });
        setLeaveRequests(requests);
        setLoading(false);
      });

      return () => unsubscribe();
    }, []);

    const pieChartData = useMemo(() => {
      if (loading) return [];
      const leaveTypeData = leaveRequests.reduce((acc, req) => {
        const type = req.leaveType;
        if (!acc[type]) {
          acc[type] = 0;
        }
        acc[type]++;
        return acc;
      }, {} as Record<string, number>);

      return Object.keys(leaveTypeData).map((key, index) => ({
        name: key,
        value: leaveTypeData[key],
        fill: `hsl(var(--chart-${index + 1}))`,
      }));
    }, [leaveRequests, loading]);


    const onPieEnter = (_: unknown, index: number) => {
        setActiveIndex(index);
    };

    const activeShape = (props: PieSectorDataItem) => {
        const RADIAN = Math.PI / 180;
        const { cx = 0, cy = 0, midAngle, innerRadius = 0, outerRadius = 0, startAngle, endAngle, fill, payload, percent = 0, value } = props;
        const sin = Math.sin(-RADIAN * (midAngle || 0));
        const cos = Math.cos(-RADIAN * (midAngle || 0));
        const sx = cx + (outerRadius + 10) * cos;
        const sy = cy + (outerRadius + 10) * sin;
        const mx = cx + (outerRadius + 30) * cos;
        const my = cy + (outerRadius + 30) * sin;
        const ex = mx + (cos >= 0 ? 1 : -1) * 22;
        const ey = my;
        const textAnchor = cos >= 0 ? 'start' : 'end';

        return (
            <g>
            <text x={cx} y={cy} dy={8} textAnchor="middle" fill={fill} className="font-headline text-lg">
                {payload.name}
            </text>
            <Sector
                cx={cx}
                cy={cy}
                innerRadius={innerRadius}
                outerRadius={outerRadius}
                startAngle={startAngle}
                endAngle={endAngle}
                fill={fill}
            />
            <Sector
                cx={cx}
                cy={cy}
                startAngle={startAngle}
                endAngle={endAngle}
                innerRadius={outerRadius + 6}
                outerRadius={outerRadius + 10}
                fill={fill}
            />
            <path d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`} stroke={fill} fill="none" />
            <circle cx={ex} cy={ey} r={2} fill={fill} stroke="none" />
            <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} textAnchor={textAnchor} fill="hsl(var(--foreground))">{`${value} Requests`}</text>
            <text x={ex + (cos >= 0 ? 1 : -1) * 12} y={ey} dy={18} textAnchor={textAnchor} fill="hsl(var(--muted-foreground))">
                {`(${(percent * 100).toFixed(2)}%)`}
            </text>
            </g>
        );
    };

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold font-headline">Reports & Analytics</h1>
        <p className="text-muted-foreground">Visualize leave data and user activity.</p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Leave Distribution by Type</CardTitle>
            <CardDescription>Breakdown of all leave requests by their type.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? <div className="h-[350px] w-full flex items-center justify-center">Loading...</div> :
              <ChartContainer config={{}} className="h-[350px] w-full">
                <PieChart>
                  <ChartTooltip
                      cursor={false}
                      content={<ChartTooltipContent hideLabel />}
                  />
                  <Pie
                      activeIndex={activeIndex}
                      activeShape={activeShape}
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={120}
                      dataKey="value"
                      onMouseEnter={onPieEnter}
                  />
                </PieChart>
              </ChartContainer>
            }
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Leave Status</CardTitle>
            <CardDescription>Approved vs. Denied leave requests per month.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={barChartConfig} className="h-[350px] w-full">
              <BarChart data={leaveByMonthData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="month" tickLine={false} tickMargin={10} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="Approved" fill="var(--color-Approved)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Denied" fill="var(--color-Denied)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
