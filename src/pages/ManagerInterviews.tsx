import { useState, useEffect } from "react";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, User, MapPin, Plus, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

const ManagerInterviews = () => {
  const [interviews, setInterviews] = useState([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    setCurrentUser({ role: "hiring_manager" });
    // TODO: Fetch interviews from API
    // For now, using mock data
    setInterviews([
      {
        id: "1",
        candidateName: "John Doe",
        position: "Computer Science Tutor",
        date: "2024-01-15",
        time: "10:00 AM",
        status: "scheduled",
        location: "Virtual"
      },
      {
        id: "2",
        candidateName: "Jane Smith",
        position: "Math Tutor",
        date: "2024-01-16",
        time: "2:00 PM",
        status: "completed",
        location: "Room 101"
      }
    ]);
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "scheduled":
        return "bg-blue-100 text-blue-800";
      case "completed":
        return "bg-green-100 text-green-800";
      case "cancelled":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navigation userRole="hiring_manager" />

      <main className="flex-1 py-12 bg-background">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Interview Management</h1>
              <p className="text-muted-foreground mt-2">
                Schedule and manage candidate interviews for your job postings
              </p>
            </div>
            <Button onClick={() => navigate("/jobs/create")}>
              <Plus className="h-4 w-4 mr-2" />
              Schedule Interview
            </Button>
          </div>

      <div className="grid gap-6">
        {interviews.map((interview: any) => (
          <Card key={interview.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    {interview.candidateName}
                  </CardTitle>
                  <CardDescription>{interview.position}</CardDescription>
                </div>
                <Badge className={getStatusColor(interview.status)}>
                  {interview.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{interview.date}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{interview.time}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{interview.location}</span>
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <Button variant="outline" size="sm">
                  View Details
                </Button>
                <Button variant="outline" size="sm">
                  Reschedule
                </Button>
                <Button variant="outline" size="sm">
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        {interviews.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No interviews scheduled</h3>
              <p className="text-muted-foreground text-center mb-4">
                You haven't scheduled any interviews yet. Start by reviewing applications and scheduling interviews.
              </p>
              <Button onClick={() => navigate("/manager/applications")}>
                View Applications
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
        </div>
      </main>
    </div>
  );
};

export default ManagerInterviews;
