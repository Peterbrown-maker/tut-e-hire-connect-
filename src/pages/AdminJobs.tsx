import { useState, useEffect } from "react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { JobService } from "@/services/jobService";
import { Job } from "@/lib/api";
import { Edit, Trash2, Plus } from "lucide-react";
import { Link } from "react-router-dom";

const AdminJobs = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    requirements: [] as string[],
    department: "",
    deadline: "",
    status: "active" as "active" | "closed"
  });
  const [deleteJobId, setDeleteJobId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      const response = await JobService.getJobs({ limit: 100 });
      setJobs(response.jobs);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch jobs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (job: Job) => {
    setEditingJob(job);
    setEditForm({
      title: job.title,
      description: job.description,
      requirements: job.requirements || [],
      department: job.department,
      deadline: job.deadline ? new Date(job.deadline).toISOString().split('T')[0] : "",
      status: job.status as "active" | "closed"
    });
  };

  const handleUpdateJob = async () => {
    if (!editingJob) return;

    try {
      await JobService.updateJob(editingJob.jobId, {
        title: editForm.title,
        description: editForm.description,
        requirements: editForm.requirements,
        department: editForm.department,
        deadline: editForm.deadline,
        status: editForm.status
      });

      toast({
        title: "Success",
        description: "Job updated successfully",
      });

      setEditingJob(null);
      fetchJobs();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update job",
        variant: "destructive",
      });
    }
  };

  const handleDeleteJob = async () => {
    if (!deleteJobId) return;

    try {
      await JobService.deleteJob(deleteJobId);

      toast({
        title: "Success",
        description: "Job deleted successfully",
      });

      setDeleteJobId(null);
      fetchJobs();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete job",
        variant: "destructive",
      });
    }
  };

  const handleRequirementChange = (index: number, value: string) => {
    const newRequirements = [...editForm.requirements];
    newRequirements[index] = value;
    setEditForm({ ...editForm, requirements: newRequirements });
  };

  const addRequirement = () => {
    setEditForm({ ...editForm, requirements: [...editForm.requirements, ""] });
  };

  const removeRequirement = (index: number) => {
    const newRequirements = editForm.requirements.filter((_, i) => i !== index);
    setEditForm({ ...editForm, requirements: newRequirements });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navigation userRole="admin" />
        <main className="flex-1 py-8 bg-background">
          <div className="container mx-auto px-4">
            <div className="text-center">Loading jobs...</div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navigation userRole="admin" />

      <main className="flex-1 py-8 bg-background">
        <div className="container mx-auto px-4">
          <div className="mb-8 flex justify-between items-center">
            <div>
              <h1 className="font-heading text-4xl font-bold text-foreground mb-2">
                Job Management
              </h1>
              <p className="text-muted-foreground">
                Manage all job postings on the platform
              </p>
            </div>
            <Button asChild>
              <Link to="/jobs/create">
                <Plus className="h-4 w-4 mr-2" />
                Create Job
              </Link>
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>All Jobs ({jobs.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Deadline</TableHead>
                    <TableHead>Applications</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((job) => (
                    <TableRow key={job.jobId}>
                      <TableCell className="font-medium">{job.title}</TableCell>
                      <TableCell>{job.department}</TableCell>
                      <TableCell>
                        <Badge variant={job.status === 'active' ? 'default' : 'secondary'}>
                          {job.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {job.deadline ? new Date(job.deadline).toLocaleDateString() : 'N/A'}
                      </TableCell>
                      <TableCell>{job.applicationCount || 0}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm" onClick={() => handleEdit(job)}>
                                <Edit className="h-4 w-4" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl">
                              <DialogHeader>
                                <DialogTitle>Edit Job</DialogTitle>
                              </DialogHeader>
                              <div className="space-y-4">
                                <div>
                                  <Label htmlFor="title">Title</Label>
                                  <Input
                                    id="title"
                                    value={editForm.title}
                                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="description">Description</Label>
                                  <Textarea
                                    id="description"
                                    value={editForm.description}
                                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                  />
                                </div>
                                <div>
                                  <Label>Requirements</Label>
                                  {editForm.requirements.map((req, index) => (
                                    <div key={index} className="flex gap-2 mt-2">
                                      <Input
                                        value={req}
                                        onChange={(e) => handleRequirementChange(index, e.target.value)}
                                        placeholder="Enter requirement"
                                      />
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => removeRequirement(index)}
                                      >
                                        Remove
                                      </Button>
                                    </div>
                                  ))}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={addRequirement}
                                    className="mt-2"
                                  >
                                    Add Requirement
                                  </Button>
                                </div>
                                <div>
                                  <Label htmlFor="department">Department</Label>
                                  <Input
                                    id="department"
                                    value={editForm.department}
                                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="deadline">Deadline</Label>
                                  <Input
                                    id="deadline"
                                    type="date"
                                    value={editForm.deadline}
                                    onChange={(e) => setEditForm({ ...editForm, deadline: e.target.value })}
                                  />
                                </div>
                                <div>
                                  <Label htmlFor="status">Status</Label>
                                  <Select value={editForm.status} onValueChange={(value: "active" | "closed") => setEditForm({ ...editForm, status: value })}>
                                    <SelectTrigger>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="active">Active</SelectItem>
                                      <SelectItem value="closed">Closed</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                <div className="flex justify-end gap-2">
                                  <Button variant="outline" onClick={() => setEditingJob(null)}>
                                    Cancel
                                  </Button>
                                  <Button onClick={handleUpdateJob}>
                                    Update Job
                                  </Button>
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setDeleteJobId(job.jobId)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This action cannot be undone. This will permanently delete the job "{job.title}".
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel onClick={() => setDeleteJobId(null)}>
                                  Cancel
                                </AlertDialogCancel>
                                <AlertDialogAction onClick={handleDeleteJob}>
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default AdminJobs;
