import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { GraduationCap, Target, Zap, Shield, ArrowRight, Users, Briefcase, TrendingUp } from "lucide-react";

const Landing = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Navigation />
      
      {/* Hero Section */}
      <section className="gradient-hero relative overflow-hidden py-20 md:py-32">
        <div className="absolute inset-0 bg-grid-white/[0.05] bg-[size:32px_32px]"></div>
        <div className="container relative mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center animate-fade-in">
            <h1 className="font-heading text-4xl md:text-6xl font-bold text-primary-foreground mb-6">
              Your Path to Campus Employment Starts Here
            </h1>
            <p className="text-lg md:text-xl text-primary-foreground/90 mb-8">
              TUT E-Hiring connects talented students with tutoring and assistant opportunities across campus. 
              AI-powered matching, transparent processes, and streamlined applications.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button asChild size="lg" variant="secondary" className="text-lg">
                <Link to="/auth">
                  Get Started <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="text-lg border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/10">
                <Link to="/jobs">Browse Opportunities</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 bg-secondary">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center animate-slide-up">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-4">
                <Users className="h-6 w-6" />
              </div>
              <div className="font-heading text-3xl font-bold text-foreground mb-2">1,000+</div>
              <div className="text-muted-foreground">Active Students</div>
            </div>
            <div className="text-center animate-slide-up" style={{ animationDelay: '0.1s' }}>
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-accent/10 text-accent mb-4">
                <Briefcase className="h-6 w-6" />
              </div>
              <div className="font-heading text-3xl font-bold text-foreground mb-2">250+</div>
              <div className="text-muted-foreground">Open Positions</div>
            </div>
            <div className="text-center animate-slide-up" style={{ animationDelay: '0.2s' }}>
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-success/10 text-success mb-4">
                <TrendingUp className="h-6 w-6" />
              </div>
              <div className="font-heading text-3xl font-bold text-foreground mb-2">95%</div>
              <div className="text-muted-foreground">Success Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mb-4">
              Why Choose TUT E-Hiring?
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Experience a modern, efficient, and fair recruitment process powered by cutting-edge technology.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-8 rounded-xl shadow-card bg-card hover:shadow-hover transition-all duration-300">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-6">
                <Zap className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground mb-3">
                AI-Powered Matching
              </h3>
              <p className="text-muted-foreground">
                Our intelligent system matches your skills and qualifications with the perfect opportunities, 
                ensuring the best fit for both students and departments.
              </p>
            </div>

            <div className="p-8 rounded-xl shadow-card bg-card hover:shadow-hover transition-all duration-300">
              <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mb-6">
                <Target className="h-6 w-6 text-accent" />
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground mb-3">
                Streamlined Process
              </h3>
              <p className="text-muted-foreground">
                Apply to multiple positions with a single profile. Track your applications in real-time 
                and receive instant notifications about your status.
              </p>
            </div>

            <div className="p-8 rounded-xl shadow-card bg-card hover:shadow-hover transition-all duration-300">
              <div className="w-12 h-12 rounded-lg bg-success/10 flex items-center justify-center mb-6">
                <Shield className="h-6 w-6 text-success" />
              </div>
              <h3 className="font-heading text-xl font-semibold text-foreground mb-3">
                Fair & Transparent
              </h3>
              <p className="text-muted-foreground">
                Every decision is auditable and explainable. Our AI-powered ranking ensures fairness 
                while maintaining complete transparency throughout the process.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-secondary">
        <div className="container mx-auto px-4 text-center">
          <div className="max-w-2xl mx-auto">
            <GraduationCap className="h-16 w-16 text-primary mx-auto mb-6" />
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mb-4">
              Ready to Start Your Journey?
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              Join hundreds of TUT students who have found rewarding campus employment opportunities 
              through our platform.
            </p>
            <Button asChild size="lg" className="text-lg">
              <Link to="/auth">
                Create Your Account <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Landing;
