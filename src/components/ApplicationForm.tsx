import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FileText, Upload, X, Loader2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ApplicationService } from "@/services/applicationService";
import { Job } from "@/lib/api";

interface ApplicationFormProps {
  job: Job;
  trigger: React.ReactNode;
}

export const ApplicationForm = ({ job, trigger }: ApplicationFormProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    qualifications: "",
    cv: null as File | null,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.qualifications.trim()) {
      newErrors.qualifications = "Qualifications are required";
    }

    if (!formData.cv) {
      newErrors.cv = "CV file is required";
    } else {
      // Check file type
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
      if (!allowedTypes.includes(formData.cv.type)) {
        newErrors.cv = "Only PDF and Word documents are allowed";
      }

      // Check file size (5MB limit)
      if (formData.cv.size > 5 * 1024 * 1024) {
        newErrors.cv = "File size must be less than 5MB";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFormData(prev => ({ ...prev, cv: file }));
    if (errors.cv) {
      setErrors(prev => ({ ...prev, cv: "" }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const applicationData = new FormData();
      applicationData.append('jobId', job.jobId);
      applicationData.append('qualifications', formData.qualifications);
      if (formData.cv) {
        applicationData.append('cv', formData.cv);
      }

      await ApplicationService.createApplication(applicationData);

      toast({
        title: "Application submitted successfully!",
        description: "Your application has been received and is being reviewed.",
      });

      setOpen(false);
      navigate('/student/applications');
    } catch (error: any) {
      toast({
        title: "Application failed",
        description: error.response?.data?.message || "Failed to submit application. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const removeFile = () => {
    setFormData(prev => ({ ...prev, cv: null }));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Apply for {job.title}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Qualifications */}
          <div className="space-y-2">
            <Label htmlFor="qualifications">
              Qualifications & Experience <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="qualifications"
              placeholder="Describe your relevant qualifications, experience, and why you're interested in this position..."
              value={formData.qualifications}
              onChange={(e) => {
                setFormData(prev => ({ ...prev, qualifications: e.target.value }));
                if (errors.qualifications) {
                  setErrors(prev => ({ ...prev, qualifications: "" }));
                }
              }}
              className={errors.qualifications ? "border-destructive" : ""}
              rows={4}
            />
            {errors.qualifications && (
              <p className="text-sm text-destructive">{errors.qualifications}</p>
            )}
          </div>

          {/* CV Upload */}
          <div className="space-y-2">
            <Label htmlFor="cv">
              CV/Resume <span className="text-destructive">*</span>
            </Label>

            {!formData.cv ? (
              <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 text-center">
                <Upload className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Upload your CV</p>
                  <p className="text-xs text-muted-foreground">
                    PDF or Word documents up to 5MB
                  </p>
                </div>
                <Input
                  id="cv"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleFileChange}
                  className="mt-4"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between p-3 border rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-medium">{formData.cv.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(formData.cv.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={removeFile}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            {errors.cv && (
              <p className="text-sm text-destructive">{errors.cv}</p>
            )}
          </div>

          {/* Job Info Alert */}
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Application Deadline:</strong> {new Date(job.deadline).toLocaleDateString()}
              <br />
              Make sure your qualifications match the job requirements for better consideration.
            </AlertDescription>
          </Alert>

          {/* Submit Button */}
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <FileText className="mr-2 h-4 w-4" />
                  Submit Application
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
