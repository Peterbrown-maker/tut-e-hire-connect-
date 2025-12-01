import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Briefcase, Users, FileCheck, Calendar, Plus, Eye, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";

const HiringManagerDashboard = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Navigation userRole="hiring_manager" />

      <main className="flex-1 py-8 bg-background">
        <div className="container mx-auto px-4">
          <div className="mb-8">
            <h1 className="font-heading text-4xl font-bold text-foreground mb-2">
              Hiring Manager Dashboard
            </h1>
            <p className="text-muted-foreground">
              Manage your job postings and review applications
            </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">My Job Postings</p>
                    <p className="font-heading text-3xl font-bold text-foreground">8</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <Briefcase className="h-6 w-6 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Total Applications</p>
                    <p className="font-heading text-3xl font-bold text-foreground">42</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
                    <FileCheck className="h-6 w-6 text-accent" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Interviews Scheduled</p>
                    <p className="font-heading text-3xl font-bold text-foreground">5</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-success/10 flex items-center justify-center">
                    <Calendar className="h-6 w-6 text-success" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Shortlisted</p>
                    <p className="font-heading text-3xl font-bold text-foreground">12</p>
                  </div>
                  <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <Card className="hover:shadow-md transition-shadow">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  Post New Job
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">
                  Create a new job posting for your department
                </p>
                <Button asChild className="w-full">
                  <Link to="/jobs/create">Create Job</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Review Applications
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">
                  Review and manage applications for your jobs
                </p>
                <Button variant="outline" asChild className="w-full">
                  <Link to="/manager/applications">View Applications</Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md transition-shadow">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Schedule Interviews
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">
                  Manage interview schedules and communications
                </p>
                <Button variant="outline" asChild className="w-full">
                  <Link to="/manager/interviews">Manage Interviews</Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* My Job Postings */}
          <Card className="mb-8">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>My Job Postings</CardTitle>
              <Button variant="ghost" asChild>
                <Link to="/manager/jobs">View All</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div className="flex-1">
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Computer Science Tutor
                    </h4>
                    <p className="text-sm text-muted-foreground">Computer Science Department • Posted 2 days ago</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge>12 Applications</Badge>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/manager/jobs/1/applications">Review</Link>
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div className="flex-1">
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Mathematics Teaching Assistant
                    </h4>
                    <p className="text-sm text-muted-foreground">Mathematics Department • Posted 5 days ago</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge>8 Applications</Badge>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/manager/jobs/2/applications">Review</Link>
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div className="flex-1">
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Physics Lab Demonstrator
                    </h4>
                    <p className="text-sm text-muted-foreground">Physics Department • Posted 1 week ago</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge className="bg-green-100 text-green-800">3 Shortlisted</Badge>
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/manager/jobs/3/applications">Review</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Applications */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Applications</CardTitle>
              <Button variant="ghost" asChild>
                <Link to="/manager/applications">View All</Link>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div>
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Sarah Johnson
                    </h4>
                    <p className="text-sm text-muted-foreground">Applied for Computer Science Tutor • 2 hours ago</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">New</Badge>
                    <Button variant="outline" size="sm">
                      <Eye className="h-4 w-4 mr-1" />
                      Review
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div>
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Michael Chen
                    </h4>
                    <p className="text-sm text-muted-foreground">Applied for Mathematics Teaching Assistant • 4 hours ago</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">New</Badge>
                    <Button variant="outline" size="sm">
                      <Eye className="h-4 w-4 mr-1" />
                      Review
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                  <div>
                    <h4 className="font-heading font-semibold text-foreground mb-1">
                      Emily Davis
                    </h4>
                    <p className="text-sm text-muted-foreground">Applied for Physics Lab Demonstrator • 6 hours ago</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-blue-100 text-blue-800">Shortlisted</Badge>
                    <Button variant="outline" size="sm">
                      <MessageSquare className="h-4 w-4 mr-1" />
                      Contact
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default HiringManagerDashboard;
