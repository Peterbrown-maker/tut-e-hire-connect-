import { useState, useEffect } from "react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, FileText, Calendar, Building, User } from "lucide-react";
import { ApplicationService, Application } from "@/services/applicationService";
import { AuthService } from "@/services/authService";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";

const ManagerApplications = () => {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    setCurrentUser({ role: "hiring_manager" });
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      setLoading(true);
      const response = await ApplicationService.getApplications();
      // Filter applications for jobs posted by the current manager
      const managerApplications = response.applications.filter(
        (app: Application) => app.job?.postedBy === currentUser.id
      );
      setApplications(managerApplications);
    } catch (error: any) {
      toast({
        title: "Error loading applications",
        description: error.response?.data?.message || "Failed to load applications",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "shortlisted":
        return "bg-blue-100 text-blue-800";
      case "rejected":
        return "bg-red-100 text-red-800";
      case "interviewed":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const updateApplicationStatus = async (applicationId: string, newStatus: string) => {
    try {
      await ApplicationService.updateApplicationStatus(applicationId, newStatus);
      toast({
        title: "Status updated",
        description: `Application status changed to ${newStatus}`,
      });
      fetchApplications(); // Refresh the list
    } catch (error: any) {
      toast({
        title: "Error updating status",
        description: error.response?.data?.message || "Failed to update application status",
        variant: "destructive",
      });
    }
  };

  if (!currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navigation userRole={currentUser.role} />

      <main className="flex-1 py-12 bg-background">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <h1 className="font-heading text-3xl font-bold text-foreground mb-2">
              Job Applications
            </h1>
            <p className="text-muted-foreground">
              Review and manage applications for your job postings
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin" />
              <span className="ml-2 text-muted-foreground">Loading applications...</span>
            </div>
          ) : applications.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  No applications received
                </h3>
                <p className="text-muted-foreground text-center mb-4">
                  You haven't received any applications for your job postings yet.
                </p>
                <Button onClick={() => navigate("/jobs/create")}>
                  Post a Job
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {applications.map((application) => (
                <Card key={application.applicationId} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-lg mb-1">
                          {application.job?.title || 'Job Application'}
                        </CardTitle>
                        <CardDescription className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {application.applicantName || 'Applicant'}
                        </CardDescription>
                      </div>
                      <Badge className={getStatusColor(application.status)}>
                        {application.status.charAt(0).toUpperCase() + application.status.slice(1)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        Applied on {formatDate(application.submittedDate)}
                      </div>

                      {application.qualifications && (
                        <div>
                          <p className="text-sm font-medium text-foreground mb-1">
                            Qualifications:
                          </p>
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {application.qualifications}
                          </p>
                        </div>
                      )}

                      {application.cvPath && (
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm text-muted-foreground">
                            CV uploaded
                          </span>
                        </div>
                      )}

                      <div className="pt-2 flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/jobs/${application.jobId}`)}
                        >
                          View Job
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/manager/interviews`)}
                        >
                          Schedule Interview
                        </Button>
                      </div>

                      <div className="pt-2">
                        <select
                          className="w-full p-2 border rounded"
                          value={application.status}
                          onChange={(e) => updateApplicationStatus(application.applicationId, e.target.value)}
                        >
                          <option value="pending">Pending</option>
                          <option value="shortlisted">Shortlisted</option>
                          <option value="rejected">Rejected</option>
                          <option value="interviewed">Interviewed</option>
                        </select>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ManagerApplications;
