import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, MapPin, DollarSign, Briefcase, Calendar, ChevronLeft, FileText, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Job } from "@/lib/api";
import { JobService } from "@/services/jobService";
import { ApplicationService } from "@/services/applicationService";
import { AuthService } from "@/services/authService";
import { ApplicationForm } from "@/components/ApplicationForm";

// Mock data - will be replaced with API call
const mockJob = {
  id: "1",
  title: "Computer Science Tutor",
  department: "Computer Science",
  location: "Pretoria Campus",
  type: "Part-time",
  salary: "R150/hour",
  deadline: "30 Nov 2025",
  postedDate: "1 Nov 2025",
  description: "We are seeking an experienced Computer Science tutor to assist students with programming fundamentals, data structures, and algorithms. The ideal candidate will have strong understanding of Java and Python programming languages.",
  responsibilities: [
    "Conduct tutorial sessions for first and second-year students",
    "Help students understand programming concepts and best practices",
    "Assist with debugging and code reviews",
    "Mark assignments and provide constructive feedback",
    "Hold office hours for one-on-one student consultations"
  ],
  requirements: [
    "Currently enrolled in 3rd year or higher Computer Science program",
    "Minimum GPA of 3.0 (65%)",
    "Strong knowledge of Java and Python",
    "Excellent communication and interpersonal skills",
    "Previous tutoring or teaching experience is a plus"
  ],
  qualifications: [
    "Completed Data Structures and Algorithms course",
    "Experience with object-oriented programming",
    "Familiarity with software development tools and IDEs"
  ]
};

const JobDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!id) return;

      try {
        setLoading(true);
        const [jobData, userData] = await Promise.all([
          JobService.getJobById(id),
          AuthService.getCurrentUser()
        ]);
        setJob(jobData);
        setCurrentUser(userData);
      } catch (error: any) {
        toast({
          title: "Error loading job",
          description: error.response?.data?.message || "Failed to load job details",
          variant: "destructive",
        });
        navigate('/jobs');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id, navigate, toast]);



  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navigation />
        <main className="flex-1 flex items-center justify-center">
          <div className="flex items-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Loading job details...</span>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navigation />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-2">Job not found</h2>
            <p className="text-muted-foreground">The job you're looking for doesn't exist.</p>
            <Link to="/jobs" className="text-primary hover:underline mt-4 inline-block">
              Back to jobs
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navigation />
      
      <main className="flex-1 py-12 bg-background">
        <div className="container mx-auto px-4 max-w-4xl">
          <Link 
            to="/jobs"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to all jobs
          </Link>

          <div className="space-y-8">
            {/* Header */}
            <div>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="font-heading text-4xl font-bold text-foreground mb-2">
                    {job.title}
                  </h1>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Briefcase className="h-4 w-4" />
                    <span>{job.department}</span>
                  </div>
                </div>
                <Badge variant={job.status === 'active' ? 'default' : 'secondary'} className="text-base px-4 py-2">
                  {job.status === 'active' ? 'Active' : 'Closed'}
                </Badge>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">TUT Campus</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">Competitive</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">Deadline: {new Date(job.deadline).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-foreground">Posted: {new Date(job.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>

            {/* Apply Section */}
            <Card className="bg-accent/5 border-accent">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-heading text-lg font-semibold text-foreground mb-1">
                      Ready to Apply?
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Submit your application before {new Date(job.deadline).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {currentUser?.role === 'student' ? (
                      <ApplicationForm
                        job={job}
                        trigger={
                          <Button size="lg">
                            <FileText className="mr-2 h-5 w-5" />
                            Apply Now
                          </Button>
                        }
                      />
                    ) : currentUser ? (
                      <div className="text-sm text-muted-foreground">
                        Only students can apply for positions
                      </div>
                    ) : (
                      <Button size="lg" onClick={() => navigate('/auth')}>
                        <FileText className="mr-2 h-5 w-5" />
                        Login to Apply
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Job Description */}
            <Card>
              <CardHeader>
                <CardTitle>Job Description</CardTitle>
              </CardHeader>
              <CardContent className="prose prose-sm max-w-none">
                <p className="text-muted-foreground">{job.description}</p>
              </CardContent>
            </Card>

            {/* Responsibilities */}
            <Card>
              <CardHeader>
                <CardTitle>Key Responsibilities</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mockJob.responsibilities.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0" />
                      <span className="text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Requirements */}
            <Card>
              <CardHeader>
                <CardTitle>Requirements</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mockJob.requirements.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-accent mt-2 shrink-0" />
                      <span className="text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Qualifications */}
            <Card>
              <CardHeader>
                <CardTitle>Preferred Qualifications</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {mockJob.qualifications.map((item, index) => (
                    <li key={index} className="flex items-start gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-success mt-2 shrink-0" />
                      <span className="text-muted-foreground">{item}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Bottom Apply Section */}
            <div className="flex justify-center pt-4">
              {currentUser?.role === 'student' ? (
                <ApplicationForm
                  job={job}
                  trigger={
                    <Button size="lg" className="w-full md:w-auto">
                      <FileText className="mr-2 h-5 w-5" />
                      Apply for this Position
                    </Button>
                  }
                />
              ) : currentUser ? (
                <div className="text-center">
                  <p className="text-muted-foreground mb-2">
                    Only students can apply for positions
                  </p>
                  <Button variant="outline" onClick={() => navigate('/student/applications')}>
                    View Your Applications
                  </Button>
                </div>
              ) : (
                <Button size="lg" className="w-full md:w-auto" onClick={() => navigate('/auth')}>
                  <FileText className="mr-2 h-5 w-5" />
                  Login to Apply
                </Button>
              )}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default JobDetail;
