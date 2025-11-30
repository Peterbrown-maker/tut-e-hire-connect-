import { Link, useParams } from "react-router-dom";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, MapPin, DollarSign, Briefcase, Calendar, ChevronLeft, FileText } from "lucide-react";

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
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    const fetchJob = async () => {
      if (!id) return;

      try {
        setLoading(true);
        const jobData = await JobService.getJobById(id);
        setJob(jobData);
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

    fetchJob();
  }, [id, navigate, toast]);

  const handleApply = async () => {
    if (!job) return;

    try {
      setApplying(true);
      const applicationData = {
        jobId: job.jobId,
        qualifications: "Will be updated with actual qualifications",
        cvPath: "Will be uploaded via S3"
      };

      await ApplicationService.createApplication(applicationData);

      toast({
        title: "Application submitted",
        description: "Your application has been submitted successfully!",
      });

      navigate('/student/dashboard');
    } catch (error: any) {
      toast({
        title: "Application failed",
        description: error.response?.data?.message || "Failed to submit application",
        variant: "destructive",
      });
    } finally {
      setApplying(false);
    }
  };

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

            {/* Apply Button */}
            <Card className="bg-accent/5 border-accent">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-heading text-lg font-semibold text-foreground mb-1">
                      Ready to Apply?
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Submit your application before {mockJob.deadline}
                    </p>
                  </div>
                  <Button size="lg" className="shrink-0">
                    <FileText className="mr-2 h-5 w-5" />
                    Apply Now
                  </Button>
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

            {/* Bottom Apply Button */}
            <div className="flex justify-center pt-4">
              <Button size="lg" className="w-full md:w-auto" onClick={handleApply} disabled={applying}>
                {applying ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Applying...
                  </>
                ) : (
                  <>
                    <FileText className="mr-2 h-5 w-5" />
                    Apply for this Position
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default JobDetail;
