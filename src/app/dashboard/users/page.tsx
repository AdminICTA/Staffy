
'use client';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MoreHorizontal, PlusCircle, Trash2, Upload, Edit, Printer, Filter, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { User, UserRole, Division } from "@/lib/types";
import { useEffect, useState, useRef, useMemo } from "react";
import { collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { v4 as uuidv4 } from 'uuid';
import { useRouter } from "next/navigation";
import { Textarea } from "@/components/ui/textarea";
import { useAuthState } from 'react-firebase-hooks/auth';

const roles: UserRole[] = ['Staff', 'Division CC', 'Divisional Head', 'HOD', 'Admin'];

const formSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Name is required."),
  nic: z.string().min(1, "NIC is required."),
  designation: z.string().min(1, "Designation is required."),
  dob: z.string().min(1, "Date of birth is required."),
  mobile: z.string().min(1, "Mobile number is required."),
  appointmentDate: z.string().min(1, "Appointment date is required."),
  email: z.string().email("Invalid email address."),
  password: z.string().min(6, "Password must be at least 6 characters.").optional().or(z.literal('')),
  role: z.enum(roles),
  avatar: z.string().optional(),
  division: z.string().min(1, "Division is required."),
  divisionRemarks: z.string().optional(),
  basicSalary: z.string().optional(),
  salaryCode: z.string().optional(),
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
}).refine(data => {
  if (data.id) return true;
  return !!data.password && data.password.length >= 6;
}, {
  message: "Password is required for new users.",
  path: ["password"],
}).refine(data => {
    if (data.division === 'Other' && !data.divisionRemarks) {
        return false;
    }
    return true;
}, {
    message: 'Remarks are required when division is "Other".',
    path: ['divisionRemarks'],
});

const initialVisibleColumns = {
  role: true,
  division: true,
  joinedDate: true,
  mobile: false,
  nic: false,
  appointmentDate: false,
  designation: false,
  dob: false,
  email: false,
  basicSalary: false,
  salaryCode: false,
};

const initialFilters = {
    division: "all",
    role: "all",
    hasPcLaptop: false,
    hasLgnAccount: false,
    hasRouter: false,
    hasUps: false,
};

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [divisions, setDivisions] = useState<Division[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const { toast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [adminUser, adminLoading] = useAuthState(auth);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState(initialFilters);
  const [isFilterDialogOpen, setIsFilterDialogOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(initialVisibleColumns);


  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
  });
  
  const resetForm = () => {
     form.reset({
        name: "",
        nic: "",
        designation: "",
        dob: "",
        mobile: "",
        appointmentDate: "",
        email: "",
        password: "",
        role: 'Staff',
        avatar: "",
        division: "",
        divisionRemarks: "",
        basicSalary: "",
        salaryCode: "",
        inventory: {
            pcLaptop: false,
            lgnAccount: false,
            printer: "",
            router: false,
            ups: false,
        },
        workingHistory: [],
    });
  }

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "workingHistory",
  });
  
  const [newHistoryEntry, setNewHistoryEntry] = useState({ name: '', place: '' });

    useEffect(() => {
        if (adminUser && !currentUser) {
            const userDocRef = doc(db, 'users', adminUser.uid);
            const unsub = onSnapshot(userDocRef, (doc) => {
                if (doc.exists()) {
                    setCurrentUser({ id: doc.id, ...doc.data() } as User);
                } else {
                    setCurrentUser(null)
                }
            });
            return () => unsub();
        }
    }, [adminUser, currentUser]);

  useEffect(() => {
    if (!currentUser) return;

    setLoading(true);

    const unsubscribeUsers = onSnapshot(collection(db, "users"), (snapshot) => {
      let usersData: User[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
      
      if (currentUser.role === 'Divisional Head' || currentUser.role === 'Division CC') {
         usersData = usersData.filter(user => user.division === currentUser.division);
      }

      setUsers(usersData);
      setLoading(false);
    });

    const unsubscribeDivisions = onSnapshot(collection(db, "divisions"), (snapshot) => {
        setDivisions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Division)));
    });

    return () => {
        unsubscribeUsers();
        unsubscribeDivisions();
    };
  }, [currentUser]);
  
  const handleOpenModal = (user: User | null = null) => {
      resetForm();
      if (user) {
          setEditingUser(user);
          form.reset({
            id: user.id,
            name: user.name,
            nic: user.nic,
            designation: user.designation,
            dob: user.dob,
            mobile: user.mobile,
            appointmentDate: user.appointmentDate,
            email: user.email,
            role: user.role,
            avatar: user.avatar,
            division: user.division,
            divisionRemarks: user.divisionRemarks || '',
            basicSalary: user.basicSalary || '',
            salaryCode: user.salaryCode || '',
            inventory: user.inventory ?? { pcLaptop: false, lgnAccount: false, printer: "", router: false, ups: false },
            workingHistory: user.workingHistory ? user.workingHistory.map(item => ({...item, id: uuidv4() })) : [],
          });
      } else {
          setEditingUser(null);
      }
      setIsModalOpen(true);
  }

    const handleDeleteUser = async (userId: string) => {
    if (!confirm("Are you sure you want to delete this user? This action cannot be undone and will delete the user's authentication record and data.")) {
      return;
    }
    try {
      await deleteDoc(doc(db, "users", userId));
      toast({
        title: "User Deleted",
        description: "The user has been removed from the system.",
      });
    } catch (error: any) {
      console.error("Error deleting user: ", error);
      toast({
        variant: "destructive",
        title: "Deletion Failed",
        description: "Could not delete user. See console for details.",
      });
    }
  };


  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        form.setValue('avatar', reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };


  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!adminUser) {
        toast({ variant: 'destructive', title: 'Authentication Error', description: 'Admin not signed in.' });
        return;
    }

    try {
        const { id, password, ...userDocData } = values;
        const dataToSave = {
            ...userDocData,
            workingHistory: values.workingHistory.map(({ id, ...rest }) => rest), // remove uuid
        };

        if (editingUser) { // Update existing user
            const userRef = doc(db, 'users', editingUser.id);
            await updateDoc(userRef, dataToSave);
            toast({
                title: "User Updated",
                description: "The user's profile has been successfully updated.",
            });
        } else { // Create new user
            const userCredential = await createUserWithEmailAndPassword(auth, values.email, values.password!);
            const newUser = userCredential.user;

            await updateProfile(newUser, {
                displayName: values.name,
                photoURL: values.avatar || undefined,
            });
            
            const newUserRef = doc(db, 'users', newUser.uid);
            await setDoc(newUserRef, {
                ...dataToSave,
                id: newUser.uid,
                joinedDate: new Date().toISOString()
            });
            
            if (auth.currentUser?.uid !== adminUser.uid) {
                await auth.updateCurrentUser(adminUser);
            }

            toast({
                title: "User Created",
                description: "The new user has been successfully added.",
            });
        }

        setIsModalOpen(false);
        setEditingUser(null);
        resetForm();

    } catch (error: any) {
        console.error(error);
        toast({
            variant: "destructive",
            title: "Operation Failed",
            description: error.message,
        });
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      const searchMatch = searchTerm.length > 0 ? 
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        user.email.toLowerCase().includes(searchTerm.toLowerCase()) : true;
      
      const divisionMatch = filters.division === 'all' || user.division === filters.division;
      const roleMatch = filters.role === 'all' || user.role === filters.role;
      const pcMatch = !filters.hasPcLaptop || user.inventory?.pcLaptop === true;
      const lgnMatch = !filters.hasLgnAccount || user.inventory?.lgnAccount === true;
      const routerMatch = !filters.hasRouter || user.inventory?.router === true;
      const upsMatch = !filters.hasUps || user.inventory?.ups === true;

      return searchMatch && divisionMatch && roleMatch && pcMatch && lgnMatch && routerMatch && upsMatch;
    });
  }, [users, searchTerm, filters]);
  
  const clearFilters = () => {
    setSearchTerm("");
    setFilters(initialFilters);
  }
  
  const handlePrint = () => {
    try {
      window.print();
    } catch(e) {
      console.error("Ignored call to 'print()'. The document is sandboxed, and the 'allow-modals' keyword is not set.", e)
    }
  };
  
  const avatarPreview = form.watch('avatar');
  const selectedDivision = form.watch('division');
  const isSubmitting = form.formState.isSubmitting;
  const hasAvatar = !!form.watch('avatar');
  
  if (adminLoading || !currentUser) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>
  }

  return (
    <div className="flex flex-col gap-8 print:gap-2" id="users-page">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between print:hidden gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline">User Management</h1>
          <p className="text-muted-foreground">Create, view, and manage all user accounts.</p>
        </div>
        <div className="flex items-center gap-2">
            <Button onClick={() => setIsFilterDialogOpen(true)} variant="outline">
                <Filter className="mr-2 h-4 w-4" />
                Filter & Print
            </Button>
            {currentUser.role === 'Admin' && (
                <Button onClick={() => handleOpenModal()}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add User
                </Button>
            )}
        </div>
      </div>
      
      <div className="flex items-center gap-4 print:hidden">
        <Input 
          placeholder="Search by name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm"
        />
        {(searchTerm || Object.values(filters).some(v => v !== 'all' && v !== false)) &&
          <Button variant="ghost" onClick={clearFilters} className="text-muted-foreground">
            <X className="mr-2 h-4 w-4"/>
            Clear Filters
          </Button>
        }
      </div>


      {/* Add User / Edit User Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-4xl print:hidden">
        <DialogHeader>
            <DialogTitle className="font-headline">{editingUser ? "Edit Staff Profile" : "New Staff Profile"}</DialogTitle>
            <DialogDescription>
                Fill in the details for the staff member.
            </DialogDescription>
        </DialogHeader>
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="grid max-h-[70vh] grid-cols-1 gap-x-6 gap-y-8 overflow-y-auto p-4 md:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2 lg:col-span-3">
                    <Label>Profile Image</Label>
                    <div className="flex items-center gap-4">
                        <Avatar className="h-24 w-24">
                            <AvatarImage src={avatarPreview || undefined} />
                            <AvatarFallback>{form.getValues('name')?.charAt(0) ?? 'U'}</AvatarFallback>
                        </Avatar>
                        <Button variant="outline" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                            <Upload className="mr-2 h-4 w-4" />
                            Borrow Image
                        </Button>
                        <Input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
                    </div>
                </div>

                <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="Jane Doe" {...field} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="nic" render={({ field }) => (<FormItem><FormLabel>NIC</FormLabel><FormControl><Input placeholder="123456789V" {...field} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="designation" render={({ field }) => (<FormItem><FormLabel>Designation with Grade</FormLabel><FormControl><Input placeholder="e.g., Staff Assistant - GII" {...field} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="dob" render={({ field }) => (<FormItem><FormLabel>Date of Birth</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="mobile" render={({ field }) => (<FormItem><FormLabel>Mobile Number</FormLabel><FormControl><Input placeholder="+94771234567" {...field} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="appointmentDate" render={({ field }) => (<FormItem><FormLabel>Appointment Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
                
                <FormField control={form.control} name="email" render={({ field }) => (<FormItem className="lg:col-span-2"><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="jane.doe@example.com" {...field} disabled={!!editingUser} /></FormControl><FormMessage /></FormItem>)} />
                
                {!editingUser && (
                  <FormField control={form.control} name="password" render={({ field }) => (<FormItem><FormLabel>Password</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>)} />
                )}
                
                 <FormField control={form.control} name="division" render={({ field }) => (
                    <FormItem>
                        <FormLabel>Division</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a division" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {divisions.map(div => <SelectItem key={div.id} value={div.name}>{div.name}</SelectItem>)}
                                <SelectItem value="Other">Other (Please Specify in Remarks)</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                    </FormItem>
                )} />

                {selectedDivision === 'Other' && (
                  <FormField
                      control={form.control}
                      name="divisionRemarks"
                      render={({ field }) => (
                      <FormItem className="lg:col-span-2">
                          <FormLabel>Division Remarks</FormLabel>
                          <FormControl><Textarea placeholder="Please specify user's division/branch" {...field} /></FormControl>
                          <FormMessage />
                      </FormItem>
                      )}
                  />
                )}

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
                
                <FormField control={form.control} name="basicSalary" render={({ field }) => (<FormItem><FormLabel>Basic Salary</FormLabel><FormControl><Input placeholder="50000.00" {...field} /></FormControl><FormMessage /></FormItem>)} />
                <FormField control={form.control} name="salaryCode" render={({ field }) => (<FormItem><FormLabel>Salary Code</FormLabel><FormControl><Input placeholder="SC-123" {...field} /></FormControl><FormMessage /></FormItem>)} />


                <div className="lg:col-span-3">
                <p className="font-medium mb-2">Inventory Checklist</p>
                <div className="space-y-2 rounded-md border p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField control={form.control} name="inventory.pcLaptop" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>PC/Laptop</FormLabel></div></FormItem>)} />
                    <FormField control={form.control} name="inventory.lgnAccount" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>LGN Account</FormLabel></div></FormItem>)} />
                    <FormField control={form.control} name="inventory.router" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>Router</FormLabel></div></FormItem>)} />
                    <FormField control={form.control} name="inventory.ups" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>UPS</FormLabel></div></FormItem>)} />
                    <FormField control={form.control} name="inventory.printer" render={({ field }) => (<FormItem className="sm:col-span-2"><FormLabel>Printer Name</FormLabel><FormControl><Input placeholder="e.g., HP LaserJet Pro M404dn" {...field.value ? { ...field, value: field.value } : { ...field, value: '' }} /></FormControl><FormMessage /></FormItem>)} />
                </div>
                </div>
                
                <div className="lg:col-span-3 space-y-2">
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
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting
                        ? (editingUser ? (hasAvatar ? 'Uploading & Saving...' : 'Saving changes...') : (hasAvatar ? 'Uploading & Creating...' : 'Creating user...'))
                        : (editingUser ? 'Save Changes' : 'Create User')
                    }
                </Button>
            </DialogFooter>
            </form>
        </Form>
        </DialogContent>
      </Dialog>
      
      {/* Filter & Print Dialog */}
      <Dialog open={isFilterDialogOpen} onOpenChange={setIsFilterDialogOpen}>
          <DialogContent className="print:hidden">
              <DialogHeader>
                  <DialogTitle>Filter & Print Options</DialogTitle>
                  <DialogDescription>
                      Select filters to refine the user list and choose which columns to print.
                  </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                  <div className="space-y-2">
                      <Label>Filters</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Select value={filters.division} onValueChange={(value) => setFilters(f => ({...f, division: value}))}>
                              <SelectTrigger><SelectValue placeholder="Filter by Division" /></SelectTrigger>
                              <SelectContent>
                                  <SelectItem value="all">All Divisions</SelectItem>
                                  {divisions.map(d => <SelectItem key={d.id} value={d.name}>{d.name}</SelectItem>)}
                                   <SelectItem value="Unassigned">Unassigned</SelectItem>
                              </SelectContent>
                          </Select>
                          <Select value={filters.role} onValueChange={(value) => setFilters(f => ({...f, role: value as UserRole | 'all'}))}>
                              <SelectTrigger><SelectValue placeholder="Filter by Role" /></SelectTrigger>
                              <SelectContent>
                                  <SelectItem value="all">All Roles</SelectItem>
                                  {roles.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                              </SelectContent>
                          </Select>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-4">
                          <div className="flex items-center space-x-2">
                              <Checkbox id="hasPcLaptop" checked={filters.hasPcLaptop} onCheckedChange={(checked) => setFilters(f => ({...f, hasPcLaptop: !!checked}))} />
                              <Label htmlFor="hasPcLaptop" className="font-normal">Has PC/Laptop</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                              <Checkbox id="hasLgnAccount" checked={filters.hasLgnAccount} onCheckedChange={(checked) => setFilters(f => ({...f, hasLgnAccount: !!checked}))} />
                              <Label htmlFor="hasLgnAccount" className="font-normal">Has LGN Account</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                              <Checkbox id="hasRouter" checked={filters.hasRouter} onCheckedChange={(checked) => setFilters(f => ({...f, hasRouter: !!checked}))} />
                              <Label htmlFor="hasRouter" className="font-normal">Has Router</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                              <Checkbox id="hasUps" checked={filters.hasUps} onCheckedChange={(checked) => setFilters(f => ({...f, hasUps: !!checked}))} />
                              <Label htmlFor="hasUps" className="font-normal">Has UPS</Label>
                          </div>
                      </div>
                  </div>
                   <div className="space-y-2">
                      <Label>Columns to Display & Print</Label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {Object.keys(initialVisibleColumns).map((key) => (
                              <div key={key} className="flex items-center space-x-2">
                                  <Checkbox 
                                      id={`col-${key}`}
                                      checked={visibleColumns[key as keyof typeof visibleColumns]}
                                      onCheckedChange={(checked) => setVisibleColumns(cols => ({ ...cols, [key]: !!checked }))}
                                  />
                                  <Label htmlFor={`col-${key}`} className="capitalize font-normal">
                                      {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                                  </Label>
                              </div>
                          ))}
                      </div>
                  </div>
              </div>
              <DialogFooter className="sm:justify-between flex-col-reverse sm:flex-row gap-2">
                  <Button variant="ghost" onClick={clearFilters}>Clear All Filters</Button>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setIsFilterDialogOpen(false)}>Close</Button>
                    <Button onClick={handlePrint}><Printer className="mr-2 h-4 w-4" />Print Results</Button>
                  </div>
              </DialogFooter>
          </DialogContent>
      </Dialog>
      
      <div id="print-container">
        <div className="hidden print:block text-center mb-4">
            <h2 className="text-xl font-bold">Staff Details Report</h2>
            <p className="text-sm">Generated on: {new Date().toLocaleDateString()}</p>
        </div>
        <Card className="print:shadow-none print:border-none">
          <CardHeader className="print:hidden">
            <CardTitle>All Users</CardTitle>
            <CardDescription>A list of all users in the system.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    {visibleColumns.role && <TableHead>Role</TableHead>}
                    {visibleColumns.division && <TableHead>Division</TableHead>}
                    {visibleColumns.joinedDate && <TableHead>Joined</TableHead>}
                    {visibleColumns.mobile && <TableHead>Mobile</TableHead>}
                    {visibleColumns.nic && <TableHead>NIC</TableHead>}
                    {visibleColumns.appointmentDate && <TableHead>Appointment</TableHead>}
                    {visibleColumns.designation && <TableHead>Designation</TableHead>}
                    {visibleColumns.dob && <TableHead>DOB</TableHead>}
                    {visibleColumns.email && <TableHead className="hidden print:table-cell">Email</TableHead>}
                    {visibleColumns.basicSalary && <TableHead>Basic Salary</TableHead>}
                    {visibleColumns.salaryCode && <TableHead>Salary Code</TableHead>}
                    
                    <TableHead className="print:hidden">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={Object.values(visibleColumns).filter(Boolean).length + 2} className="text-center">Loading...</TableCell>
                    </TableRow>
                  ) : filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 print:hidden">
                            <AvatarImage src={user.avatar || undefined} alt={user.name} />
                            <AvatarFallback>{user.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">{user.name}</div>
                            <div className="text-sm text-muted-foreground print:hidden">{user.email}</div>
                          </div>
                        </div>
                      </TableCell>
                      {visibleColumns.role && <TableCell>
                        <Badge variant={
                          user.role === 'Admin' ? 'destructive' :
                          user.role === 'HOD' || user.role === 'Divisional Head' ? 'default' : 'secondary'
                        } className="capitalize print:border print:text-black print:bg-white">{user.role}</Badge>
                      </TableCell>}
                      {visibleColumns.division && <TableCell>{user.division === 'Other' ? user.divisionRemarks : user.division || 'Unassigned'}</TableCell>}
                      {visibleColumns.joinedDate && <TableCell>{user.joinedDate ? new Date(user.joinedDate).toLocaleDateString() : 'N/A'}</TableCell>}
                      {visibleColumns.mobile && <TableCell>{user.mobile || 'N/A'}</TableCell>}
                      {visibleColumns.nic && <TableCell>{user.nic || 'N/A'}</TableCell>}
                      {visibleColumns.appointmentDate && <TableCell>{user.appointmentDate ? new Date(user.appointmentDate).toLocaleDateString() : 'N/A'}</TableCell>}
                      {visibleColumns.designation && <TableCell>{user.designation || 'N/A'}</TableCell>}
                      {visibleColumns.dob && <TableCell>{user.dob ? new Date(user.dob).toLocaleDateString() : 'N/A'}</TableCell>}
                      {visibleColumns.email && <TableCell className="hidden print:table-cell">{user.email}</TableCell>}
                      {visibleColumns.basicSalary && <TableCell>{user.basicSalary || 'N/A'}</TableCell>}
                      {visibleColumns.salaryCode && <TableCell>{user.salaryCode || 'N/A'}</TableCell>}
                      <TableCell className="print:hidden">
                         <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-haspopup="true" size="icon" variant="ghost">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Toggle menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem onClick={() => router.push(`/dashboard/users/${user.id}`)}>
                                View Details
                            </DropdownMenuItem>
                            {currentUser.role === 'Admin' && <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem onClick={() => handleOpenModal(user)}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteUser(user.id)}>
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                              </DropdownMenuItem>
                            </>}
                          </DropdownMenuContent>
                        </DropdownMenu>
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
  );
}
