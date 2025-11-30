import { useState, useEffect } from "react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { JobCard } from "@/components/JobCard";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Loader2 } from "lucide-react";
import { JobService, Job, JobFilters } from "@/services/jobService";
import { useToast } from "@/hooks/use-toast";

// Mock data - will be replaced with API calls
const mockJobs = [
  {
    id: "1",
    title: "Computer Science Tutor",
    department: "Computer Science",
    location: "Pretoria Campus",
    type: "Part-time",
    salary: "R150/hour",
    deadline: "30 Nov 2025",
    description: "Assist students with programming fundamentals, data structures, and algorithms. Requires strong understanding of Java and Python.",
  },
  {
    id: "2",
    title: "Mathematics Teaching Assistant",
    department: "Mathematics",
    location: "Pretoria Campus",
    type: "Part-time",
    salary: "R140/hour",
    deadline: "25 Nov 2025",
    description: "Support lecturers in teaching calculus and linear algebra. Help students during tutorial sessions and mark assignments.",
  },
  {
    id: "3",
    title: "Engineering Lab Assistant",
    department: "Engineering",
    location: "eMalahleni Campus",
    type: "Part-time",
    salary: "R160/hour",
    deadline: "15 Dec 2025",
    description: "Assist in mechanical engineering labs, maintain equipment, and help students with practical work.",
  },
  {
    id: "4",
    title: "Business Studies Tutor",
    department: "Business Management",
    location: "Pretoria Campus",
    type: "Part-time",
    salary: "R135/hour",
    deadline: "20 Nov 2025",
    description: "Provide tutoring in business management, economics, and accounting. Excellent communication skills required.",
  },
  {
    id: "5",
    title: "Library Research Assistant",
    department: "Library Services",
    location: "Soshanguve Campus",
    type: "Part-time",
    salary: "R130/hour",
    deadline: "10 Dec 2025",
    description: "Help students with research, manage library resources, and assist with information literacy programs.",
  },
  {
    id: "6",
    title: "Physics Lab Demonstrator",
    department: "Physics",
    location: "Pretoria Campus",
    type: "Part-time",
    salary: "R155/hour",
    deadline: "28 Nov 2025",
    description: "Demonstrate experiments, supervise practical sessions, and ensure lab safety. Physics major required.",
  },
];

const Jobs = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDepartment, setFilterDepartment] = useState("all");
  const [filterStatus, setFilterStatus] = useState("active");
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<any>(null);

  const { toast } = useToast();

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const filters: JobFilters = {
        page: currentPage,
        limit: 12,
        department: filterDepartment !== "all" ? filterDepartment : undefined,
        status: filterStatus as "active" | "closed",
        search: searchTerm || undefined,
      };

      const response = await JobService.getJobs(filters);
      setJobs(response.jobs);
      setPagination(response.pagination);
    } catch (error: any) {
      toast({
        title: "Error loading jobs",
        description: error.response?.data?.message || "Failed to load jobs",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [currentPage, filterDepartment, filterStatus]);

  useEffect(() => {
    // Debounce search
    const timer = setTimeout(() => {
      if (currentPage === 1) {
        fetchJobs();
      } else {
        setCurrentPage(1);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  return (
    <div className="flex min-h-screen flex-col">
      <Navigation />
      
      <main className="flex-1 py-12 bg-background">
        <div className="container mx-auto px-4">
          <div className="mb-12">
            <h1 className="font-heading text-4xl font-bold text-foreground mb-4">
              Browse Opportunities
            </h1>
            <p className="text-lg text-muted-foreground">
              Explore available positions across TUT campuses
            </p>
          </div>

          {/* Filters */}
          <div className="mb-8 space-y-4 md:space-y-0 md:grid md:grid-cols-3 md:gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search jobs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <Select value={filterDepartment} onValueChange={setFilterDepartment}>
              <SelectTrigger>
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                <SelectItem value="Computer Science">Computer Science</SelectItem>
                <SelectItem value="Mathematics">Mathematics</SelectItem>
                <SelectItem value="Engineering">Engineering</SelectItem>
                <SelectItem value="Business Management">Business Management</SelectItem>
                <SelectItem value="Library Services">Library Services</SelectItem>
                <SelectItem value="Physics">Physics</SelectItem>
              </SelectContent>
            </Select>

            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger>
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Results Count */}
          <div className="mb-6">
            {loading ? (
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <p className="text-sm text-muted-foreground">Loading jobs...</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{jobs.length}</span> of{" "}
                <span className="font-semibold text-foreground">{pagination?.totalJobs || 0}</span> opportunities
              </p>
            )}
          </div>

          {/* Job Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {jobs.map((job) => (
              <JobCard
                key={job.jobId}
                id={job.jobId}
                title={job.title}
                department={job.department}
                location="TUT Campus" // Default location since backend doesn't provide this
                type="Part-time" // Default type since backend doesn't provide this
                salary="Competitive" // Default salary since backend doesn't provide this
                deadline={new Date(job.deadline).toLocaleDateString()}
                description={job.description}
                applicationCount={job.applicationCount}
              />
            ))}
          </div>

          {jobs.length === 0 && !loading && (
            <div className="text-center py-12">
              <p className="text-lg text-muted-foreground">
                No jobs found matching your criteria
              </p>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Jobs;
