import { Navigation } from "@/components/Navigation";
import { JobCard } from "@/components/JobCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Briefcase, Clock, FileCheck, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";

const recommendedJobs = [
  {
    id: "1",
    title: "Computer Science Tutor",
    department: "Computer Science",
    location: "Pretoria Campus",
    type: "Part-time",
    salary: "R150/hour",
    deadline: "30 Nov 2025",
    description: "Assist students with programming fundamentals, data structures, and algorithms.",
  },
  {
    id: "2",
    title: "Mathematics Teaching Assistant",
    department: "Mathematics",
    location: "Pretoria Campus",
    type: "Part-time",
    salary: "R140/hour",
    deadline: "25 Nov 2025",
    description: "Support lecturers in teaching calculus and linear algebra.",
  },
];

const StudentDashboard = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Navigation userRole="student" />
      
      <main className="flex-1 py-8 bg-background">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <h1 className="font-heading text-4xl font-bold text-foreground mb-2">
              Welcome back, John!
            </h1>
            <p className="text-muted-foreground">
              Here's what's happening with your applications
            </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Active Applications</p>
                    <p className="font-heading text-3xl font-bold text-foreground">3</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <FileCheck className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Interviews Scheduled</p>
                    <p className="font-heading text-3xl font-bold text-foreground">1</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
                    <Clock className="h-6 w-6 text-accent" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">New Opportunities</p>
                    <p className="font-heading text-3xl font-bold text-foreground">12</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
                    <Briefcase className="h-6 w-6 text-success" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Profile Strength</p>
                    <p className="font-heading text-3xl font-bold text-foreground">85%</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <TrendingUp className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Applications */}
          <Card className="mb-8">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Applications</CardTitle>
              <Button variant="ghost" asChild>
                <Link to="/student/applications">View All</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div>
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Computer Science Tutor
                    </h4>
                    <p className="text-sm text-muted-foreground">Applied 2 days ago</p>
                  </div>
                  <Badge>Under Review</Badge>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div>
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Mathematics Teaching Assistant
                    </h4>
                    <p className="text-sm text-muted-foreground">Applied 5 days ago</p>
                  </div>
                  <Badge variant="secondary">Shortlisted</Badge>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div>
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Physics Lab Demonstrator
                    </h4>
                    <p className="text-sm text-muted-foreground">Applied 1 week ago</p>
                  </div>
                  <Badge>Under Review</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recommended Jobs */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-heading text-2xl font-bold text-foreground">
                Recommended for You
              </h2>
              <Button variant="outline" asChild>
                <Link to="/jobs">Browse All Jobs</Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {recommendedJobs.map((job) => (
                <JobCard key={job.id} {...job} />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default StudentDashboard;
