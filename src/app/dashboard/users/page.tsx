
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle, Trash2, Upload, Wand2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { User, UserRole, WorkingHistoryItem } from "@/lib/types";
import { useEffect, useState } from "react";
import { collection, onSnapshot, doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import Image from "next/image";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { generateUserAvatar } from "@/ai/flows/generate-user-avatar-flow";
import { v4 as uuidv4 } from 'uuid';

const roles: UserRole[] = ['Staff', 'Division CC', 'Divisional Head', 'HOD', 'Admin'];

const formSchema = z.object({
  name: z.string().min(1, "Name is required."),
  nic: z.string().min(1, "NIC is required."),
  designation: z.string().min(1, "Designation is required."),
  dob: z.string().min(1, "Date of birth is required."),
  mobile: z.string().min(1, "Mobile number is required."),
  appointmentDate: z.string().min(1, "Appointment date is required."),
  email: z.string().email("Invalid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  role: z.enum(roles),
  avatar: z.string().optional(),
  inventory: z.object({
    pcLaptop: z.boolean(),
    lgnAccount: z.boolean(),
    printer: z.string().optional(),
    router: z.boolean(),
    ups: z.boolean(),
  }),
  workingHistory: z.array(z.object({
    id: z.string(),
    name: z.string().min(1, "Name is required."),
    place: z.string().min(1, "Place is required."),
  })),
});

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      nic: "",
      designation: "",
      dob: "",
      mobile: "",
      appointmentDate: "",
      email: "",
      password: "",
      role: 'Staff',
      avatar: "https://picsum.photos/200/200",
      inventory: {
        pcLaptop: false,
        lgnAccount: false,
        printer: "",
        router: false,
        ups: false,
      },
      workingHistory: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "workingHistory",
  });
  
  const [newHistoryEntry, setNewHistoryEntry] = useState({ name: '', place: '' });

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
      const usersData: User[] = [];
      snapshot.forEach((doc) => {
        usersData.push({ id: doc.id, ...doc.data() } as User);
      });
      setUsers(usersData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleBorrowImage = async () => {
    try {
      form.setValue('avatar', 'https://picsum.photos/200/200?grayscale');
      const { dataUri } = await generateUserAvatar({ prompt: "a professional, high-quality headshot of a staff member, suitable for a corporate profile" });
      form.setValue('avatar', dataUri);
    } catch (error) {
      console.error("Failed to generate avatar:", error);
      toast({
        variant: "destructive",
        title: "Image Generation Failed",
        description: "Could not borrow an image at this time.",
      });
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      // 1. Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, values.email, values.password);
      const user = userCredential.user;

      // 2. Update Firebase Auth Profile
      await updateProfile(user, {
        displayName: values.name,
        photoURL: values.avatar,
      });

      // 3. Create user document in Firestore
      const userDoc: Omit<User, 'id' | 'joinedDate'> = {
        name: values.name,
        email: values.email,
        nic: values.nic,
        designation: values.designation,
        dob: values.dob,
        mobile: values.mobile,
        appointmentDate: values.appointmentDate,
        role: values.role,
        avatar: values.avatar || '',
        inventory: values.inventory,
        workingHistory: values.workingHistory.map(({ id, ...rest }) => rest), // Remove temp id
        division: 'Unassigned',
      };

      await setDoc(doc(db, 'users', user.uid), {
          ...userDoc,
          joinedDate: new Date().toISOString()
      });

      toast({
        title: "User Created",
        description: "The new user has been successfully added.",
      });
      setIsModalOpen(false);
      form.reset();

    } catch (error: any) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "User Creation Failed",
        description: error.message,
      });
    }
  };


  const avatarPreview = form.watch('avatar');

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold font-headline">User Management</h1>
          <p className="text-muted-foreground">Create, view, and manage all user accounts.</p>
        </div>
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => {
              form.reset();
              setIsModalOpen(true)
            }}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-4xl">
            <DialogHeader>
              <DialogTitle className="font-headline">Staff Profile</DialogTitle>
              <DialogDescription>
                Fill in the details for the new staff member.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)}>
                <div className="grid max-h-[70vh] grid-cols-1 gap-6 overflow-y-auto p-4 md:grid-cols-2">
                  <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="Jane Doe" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="nic" render={({ field }) => (<FormItem><FormLabel>NIC</FormLabel><FormControl><Input placeholder="123456789V" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="designation" render={({ field }) => (<FormItem><FormLabel>Designation</FormLabel><FormControl><Input placeholder="Software Engineer" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="dob" render={({ field }) => (<FormItem><FormLabel>Date of Birth</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="mobile" render={({ field }) => (<FormItem><FormLabel>Mobile Number</FormLabel><FormControl><Input placeholder="+94771234567" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="appointmentDate" render={({ field }) => (<FormItem><FormLabel>Appointment Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="email" render={({ field }) => (<FormItem className="md:col-span-2"><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="jane.doe@example.com" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="password" render={({ field }) => (<FormItem><FormLabel>Password</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>)} />
                  <FormField control={form.control} name="role" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger><SelectValue placeholder="Select a role" /></SelectTrigger>
                        </FormControl>
                        <SelectContent>{roles.map(role => <SelectItem key={role} value={role}>{role}</SelectItem>)}</SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="space-y-2 md:col-span-2">
                    <Label>Profile Image</Label>
                    <div className="flex items-center gap-4">
                      <div className="relative h-24 w-24 rounded-md border">
                        <Image src={avatarPreview || "https://picsum.photos/200/200"} alt="Profile preview" layout="fill" objectFit="cover" className="rounded-md" data-ai-hint="profile picture" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Button variant="outline" size="sm" type="button" onClick={() => alert('File upload not implemented yet. Please use "Borrow Image".')}>
                          <Upload className="mr-2 h-4 w-4" />
                          Upload Image
                        </Button>
                        <Button variant="outline" size="sm" type="button" onClick={handleBorrowImage}>
                          <Wand2 className="mr-2 h-4 w-4" />
                          Borrow Image
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <p className="font-medium mb-2">Inventory Checklist</p>
                    <div className="space-y-2 rounded-md border p-4 grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="inventory.pcLaptop" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>PC/Laptop</FormLabel></div></FormItem>)} />
                      <FormField control={form.control} name="inventory.lgnAccount" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>LGN Account</FormLabel></div></FormItem>)} />
                      <FormField control={form.control} name="inventory.router" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>Router</FormLabel></div></FormItem>)} />
                      <FormField control={form.control} name="inventory.ups" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>UPS</FormLabel></div></FormItem>)} />
                      <FormField control={form.control} name="inventory.printer" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Printer Name</FormLabel><FormControl><Input placeholder="e.g., HP LaserJet Pro M404dn" {...field.value ? { ...field, value: field.value } : { ...field, value: '' }} /></FormControl><FormMessage /></FormItem>)} />
                    </div>
                  </div>
                  
                  <div className="md:col-span-2 space-y-2">
                    <Label>Working History</Label>
                    <div className="space-y-2 rounded-md border p-4">
                       <div className="flex items-end gap-2">
                           <div className="grow space-y-2">
                               <Label htmlFor="historyName">Name</Label>
                               <Input id="historyName" placeholder="Position or Company Name" value={newHistoryEntry.name} onChange={(e) => setNewHistoryEntry({...newHistoryEntry, name: e.target.value})} />
                           </div>
                           <div className="grow space-y-2">
                               <Label htmlFor="historyPlace">Place</Label>
                               <Input id="historyPlace" placeholder="Location" value={newHistoryEntry.place} onChange={(e) => setNewHistoryEntry({...newHistoryEntry, place: e.target.value})} />
                           </div>
                           <Button type="button" variant="outline" size="sm" onClick={() => {
                             if(newHistoryEntry.name && newHistoryEntry.place) {
                               append({ id: uuidv4(), ...newHistoryEntry });
                               setNewHistoryEntry({ name: '', place: '' });
                             }
                           }}>Add Entry</Button>
                       </div>
                       <div className="space-y-2 mt-2">
                          {fields.map((field, index) => (
                            <div key={field.id} className="flex items-center justify-between gap-2 rounded-md bg-muted p-2">
                                <p className="text-sm">{field.name} at {field.place}</p>
                                <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => remove(index)}>
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                          ))}
                       </div>
                    </div>
                  </div>

                </div>
                <DialogFooter className="mt-4">
                  <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={form.formState.isSubmitting}>
                    {form.formState.isSubmitting ? 'Creating...' : 'Create User'}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Users</CardTitle>
          <CardDescription>A list of all users in the system.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Joined Date</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center">Loading...</TableCell>
                </TableRow>
              ) : users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarImage src={user.avatar || undefined} alt={user.name} />
                        <AvatarFallback>{user.name.substring(0, 2)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">{user.name}</div>
                        <div className="text-sm text-muted-foreground">{user.email}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={
                      user.role === 'Admin' ? 'destructive' :
                      user.role === 'HOD' || user.role === 'Divisional Head' ? 'default' : 'secondary'
                    } className="capitalize">{user.role}</Badge>
                  </TableCell>
                  <TableCell>{new Date(user.joinedDate).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>Edit</DropdownMenuItem>
                        <DropdownMenuItem>View Details</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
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

    