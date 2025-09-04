
'use client'

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { MoreHorizontal, PlusCircle, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from 'zod';
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import type { Division } from "@/lib/types";
import { collection, onSnapshot, addDoc, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

const formSchema = z.object({
    id: z.string().optional(),
    name: z.string().min(1, "Division name is required."),
    description: z.string().min(1, "Description is required."),
});

export default function DivisionsPage() {
    const { toast } = useToast();
    const [divisions, setDivisions] = useState<Division[]>([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingDivision, setEditingDivision] = useState<Division | null>(null);

    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: { name: '', description: '' },
    });

    useEffect(() => {
        const unsubscribe = onSnapshot(collection(db, "divisions"), (snapshot) => {
            const divisionsData: Division[] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Division));
            setDivisions(divisionsData);
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const handleOpenModal = (division: Division | null = null) => {
        if (division) {
            setEditingDivision(division);
            form.reset(division);
        } else {
            setEditingDivision(null);
            form.reset({ name: '', description: '' });
        }
        setIsModalOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (confirm("Are you sure you want to delete this division? This action cannot be undone.")) {
            try {
                await deleteDoc(doc(db, 'divisions', id));
                toast({ title: "Division Deleted", description: "The division has been successfully removed." });
            } catch (error: any) {
                toast({ variant: 'destructive', title: 'Deletion Failed', description: error.message });
            }
        }
    };

    const onSubmit = async (values: z.infer<typeof formSchema>) => {
        try {
            if (editingDivision) {
                const divisionRef = doc(db, 'divisions', editingDivision.id);
                await updateDoc(divisionRef, {
                    name: values.name,
                    description: values.description,
                });
                toast({ title: 'Division Updated', description: 'The division has been successfully updated.' });
            } else {
                await addDoc(collection(db, 'divisions'), {
                    name: values.name,
                    description: values.description,
                    createdAt: new Date().toISOString(),
                });
                toast({ title: 'Division Created', description: 'The new division has been added.' });
            }
            setIsModalOpen(false);
            setEditingDivision(null);
            form.reset();
        } catch (error: any) {
            toast({ variant: 'destructive', title: 'Operation Failed', description: error.message });
        }
    };


    return (
        <div className="flex flex-col gap-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold font-headline">Divisions</h1>
                    <p className="text-muted-foreground">Manage the divisions in your organization.</p>
                </div>
                <Button onClick={() => handleOpenModal()}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Division
                </Button>
            </div>

            <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="font-headline">{editingDivision ? 'Edit Division' : 'New Division'}</DialogTitle>
                        <DialogDescription>
                            {editingDivision ? 'Update the details for this division.' : 'Add a new division to the system.'}
                        </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                            <FormField control={form.control} name="name" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Division Name</FormLabel>
                                    <FormControl><Input placeholder="e.g., Human Resources" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="description" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Description</FormLabel>
                                    <FormControl><Textarea placeholder="Describe the division's role and responsibilities." {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <DialogFooter>
                                <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
                                <Button type="submit" disabled={form.formState.isSubmitting}>
                                    {form.formState.isSubmitting ? 'Saving...' : 'Save Division'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                </DialogContent>
            </Dialog>

            <Card>
                <CardHeader>
                    <CardTitle>All Divisions</CardTitle>
                    <CardDescription>A list of all registered divisions.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead>Created At</TableHead>
                                <TableHead><span className="sr-only">Actions</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow><TableCell colSpan={4} className="text-center">Loading...</TableCell></TableRow>
                            ) : divisions.map((division) => (
                                <TableRow key={division.id}>
                                    <TableCell className="font-medium">{division.name}</TableCell>
                                    <TableCell className="text-muted-foreground max-w-sm truncate">{division.description}</TableCell>
                                    <TableCell>{new Date(division.createdAt).toLocaleDateString()}</TableCell>
                                    <TableCell>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button aria-haspopup="true" size="icon" variant="ghost">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                    <span className="sr-only">Toggle menu</span>
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem onClick={() => handleOpenModal(division)}>Edit</DropdownMenuItem>
                                                <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(division.id)}>
                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                    Delete
                                                </DropdownMenuItem>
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
