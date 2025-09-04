
'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useForm } from "react-hook-form";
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
import { Upload } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";


const profileFormSchema = z.object({
  name: z.string().min(1, "Name is required."),
  nic: z.string().min(1, "NIC is required."),
  dob: z.string().min(1, "Date of birth is required."),
  mobile: z.string().min(1, "Mobile number is required."),
  division: z.string().optional(),
  divisionRemarks: z.string().optional(),
  avatar: z.string().optional(),
}).refine(data => {
    if (data.division === 'Other' && !data.divisionRemarks) {
        return false;
    }
    return true;
}, {
    message: 'Remarks are required when division is "Other".',
    path: ['divisionRemarks'],
});


export default function ProfilePage() {
    const { toast } = useToast();
    const [user, loadingAuth] = useAuthState(auth);
    const [divisions, setDivisions] = useState<Division[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const form = useForm<z.infer<typeof profileFormSchema>>({
      resolver: zodResolver(profileFormSchema),
      defaultValues: {
        name: '',
        nic: '',
        dob: '',
        mobile: '',
        division: '',
        divisionRemarks: '',
        avatar: '',
      }
    });
    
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
                    form.reset({
                        name: userData.name || '',
                        nic: userData.nic || '',
                        dob: userData.dob || '',
                        mobile: userData.mobile || '',
                        division: userData.division || '',
                        divisionRemarks: userData.divisionRemarks || '',
                        avatar: userData.avatar || '',
                    });
                }
            }
        };
        fetchUserData();
    }, [user, form]);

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

    const onSubmit = async (values: z.infer<typeof profileFormSchema>) => {
        if (!user) {
            toast({ variant: 'destructive', title: 'Not authenticated' });
            return;
        }

        try {
            const userRef = doc(db, 'users', user.uid);
            await updateDoc(userRef, {
                name: values.name,
                nic: values.nic,
                dob: values.dob,
                mobile: values.mobile,
                division: values.division,
                divisionRemarks: values.divisionRemarks || '',
                avatar: values.avatar,
            });
            toast({ title: 'Profile Updated', description: 'Your personal details have been saved.' });
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Update Failed', description: error.message });
        }
    };
    
    const avatarPreview = form.watch('avatar');
    const selectedDivision = form.watch('division');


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
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                            <div className="space-y-2">
                                <FormLabel>Profile Image</FormLabel>
                                <div className="flex items-center gap-4">
                                    <Avatar className="h-24 w-24">
                                        <AvatarImage src={avatarPreview} />
                                        <AvatarFallback>{form.getValues('name')?.charAt(0) ?? 'U'}</AvatarFallback>
                                    </Avatar>
                                    <Button variant="outline" size="sm" type="button" onClick={() => fileInputRef.current?.click()}>
                                        <Upload className="mr-2 h-4 w-4" />
                                        Upload Image
                                    </Button>
                                    <Input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input placeholder="Your full name" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="mobile" render={({ field }) => (<FormItem><FormLabel>Mobile Number</FormLabel><FormControl><Input placeholder="+94771234567" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="nic" render={({ field }) => (<FormItem><FormLabel>NIC</FormLabel><FormControl><Input placeholder="123456789V" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                <FormField control={form.control} name="dob" render={({ field }) => (<FormItem><FormLabel>Date of Birth</FormLabel><FormControl><Input type="date" {...field} /></FormControl><FormMessage /></FormItem>)} />
                                
                                <FormField
                                    control={form.control}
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
                                                 <SelectItem value="Other">Other (Please Specify)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                    )}
                                />
                                {selectedDivision === 'Other' && (
                                    <FormField
                                        control={form.control}
                                        name="divisionRemarks"
                                        render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Division Remarks</FormLabel>
                                            <FormControl><Textarea placeholder="Please specify your division/branch" {...field} /></FormControl>
                                            <FormMessage />
                                        </FormItem>
                                        )}
                                    />
                                )}
                            </div>

                            <Button type="submit" disabled={form.formState.isSubmitting}>
                                {form.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </form>
                    </Form>
                </CardContent>
            </Card>
        </div>
    )
}
