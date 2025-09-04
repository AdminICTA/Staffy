
'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState, useRef } from "react";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, updateDoc, collection, onSnapshot } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import type { User, Division } from "@/lib/types";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Upload, Trash2, KeyRound, Eye, EyeOff } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { v4 as uuidv4 } from 'uuid';
import { Label } from "@/components/ui/label";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { Separator } from "@/components/ui/separator";

const profileFormSchema = z.object({
    name: z.string().min(1, "Name is required."),
    nic: z.string().min(1, "NIC is required."),
    designation: z.string().min(1, "Designation is required."),
    dob: z.string().min(1, "Date of birth is required."),
    mobile: z.string().min(1, "Mobile number is required."),
    appointmentDate: z.string().min(1, "Appointment date is required."),
    division: z.string().optional(),
    divisionRemarks: z.string().optional(),
    avatar: z.string().optional(),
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
    if (data.division === 'Other' && !data.divisionRemarks) {
        return false;
    }
    return true;
}, {
    message: 'Remarks are required when division is "Other".',
    path: ['divisionRemarks'],
});

const passwordFormSchema = z.object({
    currentPassword: z.string().min(1, { message: "Current password is required." }),
    newPassword: z.string().min(6, { message: "New password must be at least 6 characters." }),
    confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords don't match.",
    path: ["confirmPassword"],
});


export default function ProfilePage() {
    const { toast } = useToast();
    const [user, loadingAuth] = useAuthState(auth);
    const [divisions, setDivisions] = useState<Division[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const profileForm = useForm<z.infer<typeof profileFormSchema>>({
      resolver: zodResolver(profileFormSchema),
      defaultValues: {
        name: '',
        nic: '',
        designation: '',
        dob: '',
        mobile: '',
        appointmentDate: '',
        division: '',
        divisionRemarks: '',
        avatar: '',
        basicSalary: '',
        salaryCode: '',
        inventory: {
            pcLaptop: false,
            lgnAccount: false,
            printer: '',
            router: false,
            ups: false,
        },
        workingHistory: [],
      }
    });

    const passwordForm = useForm<z.infer<typeof passwordFormSchema>>({
        resolver: zodResolver(passwordFormSchema),
        defaultValues: {
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
        }
    });

    const { fields, append, remove } = useFieldArray({
        control: profileForm.control,
        name: "workingHistory",
    });
    const [newHistoryEntry, setNewHistoryEntry] = useState({ name: '', place: '' });

    
    // Fetch divisions for the dropdown
    useEffect(() => {
        const unsubscribe = onSnapshot(collection(db, "divisions"), (snapshot) => {
            const divisionsData: Division[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Division));
            setDivisions(divisionsData);
        });
        return () => unsubscribe();
    }, []);

    // Fetch and set user data
    useEffect(() => {
        const fetchUserData = async () => {
            if (user) {
                const userDocRef = doc(db, 'users', user.uid);
                const userDoc = await getDoc(userDocRef);
                if (userDoc.exists()) {
                    const userData = userDoc.data() as User;
                    profileForm.reset({
                        name: userData.name || '',
                        nic: userData.nic || '',
                        designation: userData.designation || '',
                        dob: userData.dob || '',
                        mobile: userData.mobile || '',
                        appointmentDate: userData.appointmentDate || '',
                        division: userData.division || '',
                        divisionRemarks: userData.divisionRemarks || '',
                        avatar: userData.avatar || '',
                        basicSalary: userData.basicSalary || '',
                        salaryCode: userData.salaryCode || '',
                        inventory: userData.inventory ?? { pcLaptop: false, lgnAccount: false, printer: "", router: false, ups: false },
                        workingHistory: userData.workingHistory ? userData.workingHistory.map(item => ({...item, id: uuidv4() })) : [],
                    });
                }
            }
        };
        fetchUserData();
    }, [user, profileForm]);

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                profileForm.setValue('avatar', reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const onProfileSubmit = async (values: z.infer<typeof profileFormSchema>) => {
        if (!user) {
            toast({ variant: 'destructive', title: 'Not authenticated' });
            return;
        }

        try {
            const userRef = doc(db, 'users', user.uid);
            await updateDoc(userRef, {
                ...values,
                workingHistory: values.workingHistory.map(({ id, ...rest }) => rest), // remove uuid before saving
            });
            toast({ title: 'Profile Updated', description: 'Your personal details have been saved.' });
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Update Failed', description: error.message });
        }
    };

    const onPasswordSubmit = async (values: z.infer<typeof passwordFormSchema>) => {
        if (!user || !user.email) {
            toast({ variant: 'destructive', title: 'Not authenticated' });
            return;
        }

        try {
            const credential = EmailAuthProvider.credential(user.email, values.currentPassword);
            await reauthenticateWithCredential(user, credential);
            await updatePassword(user, values.newPassword);
            
            toast({ title: 'Password Updated', description: 'Your password has been changed successfully.' });
            passwordForm.reset();

        } catch (error: any) {
            console.error(error);
            toast({ variant: 'destructive', title: 'Password Change Failed', description: "Please check your current password and try again." });
        }
    }
    
    const avatarPreview = profileForm.watch('avatar');
    const selectedDivision = profileForm.watch('division');


    if (loadingAuth) {
        return <div className="flex h-screen items-center justify-center">Loading...</div>;
    }


    return (
        <div className="flex flex-col gap-8">
            <div>
                <h1 className="text-3xl font-bold font-headline">Personal Details</h1>
                <p className="text-muted-foreground">View and edit your personal information.</p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle>Edit Your Profile</CardTitle>
                    <CardDescription>
                        Keep your personal information up to date.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...profileForm}>
                        <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-8">
                           
                            <div className="space-y-2">
                                <FormLabel>Profile Image</FormLabel>
                                <div className="flex items-center gap-4">
                                    <Avatar className="h-24 w-24">
                                        <AvatarImage src={avatarPreview || undefined} />
                                        <AvatarFallback>{profileForm.getValues('name')?.charAt(0) ?? 'U'}</AvatarFallback>
                                    </Avatar>
                                    <Button variant="outline" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                                        <Upload className="mr-2 h-4 w-4" />
                                        Borrow Image
                                    </Button>
                                    <Input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
                                </div>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <FormField control={profileForm.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="Your full name" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={profileForm.control} name="nic" render={({ field }) => (<FormItem><FormLabel>NIC</FormLabel><FormControl><Input placeholder="123456789V" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={profileForm.control} name="designation" render={({ field }) => (<FormItem><FormLabel>Designation with Grade</FormLabel><FormControl><Input placeholder="e.g., Staff Assistant - Grade II" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={profileForm.control} name="dob" render={({ field }) => (<FormItem><FormLabel>Date of Birth</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={profileForm.control} name="mobile" render={({ field }) => (<FormItem><FormLabel>Mobile Number</FormLabel><FormControl><Input placeholder="+94771234567" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={profileForm.control} name="appointmentDate" render={({ field }) => (<FormItem><FormLabel>Appointment Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                
                                <FormField control={profileForm.control} name="basicSalary" render={({ field }) => (<FormItem><FormLabel>Basic Salary</FormLabel><FormControl><Input placeholder="e.g., 50000.00" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={profileForm.control} name="salaryCode" render={({ field }) => (<FormItem><FormLabel>Salary Code</FormLabel><FormControl><Input placeholder="e.g., SC-123" {...field} /></FormControl><FormMessage /></FormItem>)} />

                                <FormField
                                    control={profileForm.control}
                                    name="division"
                                    render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Division</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select your division" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {divisions.map(div => <SelectItem key={div.id} value={div.name}>{div.name}</SelectItem>)}
                                                 <SelectItem value="Other">Other (Please Specify in Remarks)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                    )}
                                />
                                {selectedDivision === 'Other' && (
                                    <FormField
                                        control={profileForm.control}
                                        name="divisionRemarks"
                                        render={({ field }) => (
                                        <FormItem className="lg:col-span-2">
                                            <FormLabel>Division Remarks</FormLabel>
                                            <FormControl><Textarea placeholder="Please specify your division/branch" {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                        )}
                                    />
                                )}
                            </div>

                            <div className="space-y-4">
                               <h3 className="text-lg font-medium">Inventory Checklist</h3>
                               <div className="space-y-2 rounded-md border p-4 grid grid-cols-2 gap-4">
                                    <FormField control={profileForm.control} name="inventory.pcLaptop" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>PC/Laptop</FormLabel></div></FormItem>)} />
                                    <FormField control={profileForm.control} name="inventory.lgnAccount" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>LGN Account</FormLabel></div></FormItem>)} />
                                    <FormField control={profileForm.control} name="inventory.router" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>Router</FormLabel></div></FormItem>)} />
                                    <FormField control={profileForm.control} name="inventory.ups" render={({ field }) => (<FormItem className="flex flex-row items-start space-x-3 space-y-0"><FormControl><Checkbox checked={field.value} onCheckedChange={field.onChange} /></FormControl><div className="space-y-1 leading-none"><FormLabel>UPS</FormLabel></div></FormItem>)} />
                                    <FormField control={profileForm.control} name="inventory.printer" render={({ field }) => (<FormItem className="col-span-2"><FormLabel>Printer Name</FormLabel><FormControl><Input placeholder="e.g., HP LaserJet Pro M404dn" {...field.value ? { ...field, value: field.value } : { ...field, value: '' }} /></FormControl><FormMessage /></FormItem>)} />
                                </div>
                            </div>
                            
                             <div className="space-y-4">
                                <h3 className="text-lg font-medium">Working History</h3>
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


                            <Button type="submit" disabled={profileForm.formState.isSubmitting}>
                                {profileForm.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /> Change Password</CardTitle>
                    <CardDescription>
                        Update your password here. Make sure it's a strong one.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Form {...passwordForm}>
                        <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4 max-w-sm">
                             <FormField
                                control={passwordForm.control}
                                name="currentPassword"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Current Password</FormLabel>
                                        <div className="relative">
                                            <FormControl>
                                                <Input type={showCurrentPassword ? "text" : "password"} placeholder="••••••••" {...field} />
                                            </FormControl>
                                            <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} className="absolute inset-y-0 right-0 flex items-center pr-3">
                                                {showCurrentPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                                            </button>
                                        </div>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={passwordForm.control}
                                name="newPassword"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>New Password</FormLabel>
                                        <div className="relative">
                                            <FormControl>
                                                <Input type={showNewPassword ? "text" : "password"} placeholder="••••••••" {...field} />
                                            </FormControl>
                                            <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute inset-y-0 right-0 flex items-center pr-3">
                                                {showNewPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                                            </button>
                                        </div>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                             <FormField
                                control={passwordForm.control}
                                name="confirmPassword"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Confirm New Password</FormLabel>
                                        <div className="relative">
                                            <FormControl>
                                                <Input type={showConfirmPassword ? "text" : "password"} placeholder="••••••••" {...field} />
                                            </FormControl>
                                            <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute inset-y-0 right-0 flex items-center pr-3">
                                                {showConfirmPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                                            </button>
                                        </div>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
                                {passwordForm.formState.isSubmitting ? 'Updating Password...' : 'Update Password'}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
    )
}
