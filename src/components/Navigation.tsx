import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GraduationCap, Menu, X, User, Briefcase, Bell } from "lucide-react";
import { useState } from "react";

interface NavigationProps {
  userRole?: "student" | "admin" | "hiring_manager" | null;
}

export const Navigation = ({ userRole }: NavigationProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-heading">
            <GraduationCap className="h-8 w-8 text-primary" />
            <span className="text-xl font-bold text-foreground">TUT E-Hiring</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            {!userRole ? (
              <>
                <Link to="/" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Home
                </Link>
                <Link to="/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Browse Jobs
                </Link>
                <Link to="/auth" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Login
                </Link>
                <Button asChild>
                  <Link to="/auth">Get Started</Link>
                </Button>
              </>
            ) : (
              <>
                <Link to={userRole === "student" ? "/student/dashboard" : "/admin/dashboard"} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Dashboard
                </Link>
                {userRole === "student" && (
                  <>
                    <Link to="/student/applications" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      My Applications
                    </Link>
                    <Link to="/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Browse Jobs
                    </Link>
                  </>
                )}
                {(userRole === "admin" || userRole === "hiring_manager") && (
                  <>
                    <Link to="/jobs/create" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Create Job
                    </Link>
                    <Link to="/admin/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Manage Jobs
                    </Link>
                    {userRole === "hiring_manager" && (
                      <>
                        <Link to="/manager/applications" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                          Applications
                        </Link>
                        <Link to="/manager/interviews" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                          Interviews
                        </Link>
                      </>
                    )}
                  </>
                )}
                <button className="relative p-2 text-muted-foreground hover:text-foreground transition-colors">
                  <Bell className="h-5 w-5" />
                  <span className="absolute top-1 right-1 h-2 w-2 bg-accent rounded-full"></span>
                </button>
                <Link to="/profile" className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  <User className="h-5 w-5" />
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2 text-foreground"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-border animate-fade-in">
            {!userRole ? (
              <div className="flex flex-col gap-4">
                <Link to="/" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Home
                </Link>
                <Link to="/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Browse Jobs
                </Link>
                <Link to="/auth" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Login
                </Link>
                <Button asChild className="w-full">
                  <Link to="/auth">Get Started</Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <Link to={
                  userRole === "student" ? "/student/dashboard" :
                  userRole === "admin" ? "/admin/dashboard" :
                  "/hiring-manager/dashboard"
                } className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Dashboard
                </Link>
                {userRole === "student" && (
                  <>
                    <Link to="/student/applications" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      My Applications
                    </Link>
                    <Link to="/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Browse Jobs
                    </Link>
                  </>
                )}
                {(userRole === "admin" || userRole === "hiring_manager") && (
                  <>
                    <Link to="/jobs/create" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Create Job
                    </Link>
                    <Link to="/admin/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Manage Jobs
                    </Link>
                    <Link to="/manager/applications" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                      Applications
                    </Link>
                    {userRole === "hiring_manager" && (
                      <>
                        <Link to="/manager/interviews" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                          Interviews
                        </Link>
                        <Link to="/manager/applications" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                          My Applications
                        </Link>
                      </>
                    )}
                  </>
                )}
                <Link to="/profile" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
                  Profile
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
};
