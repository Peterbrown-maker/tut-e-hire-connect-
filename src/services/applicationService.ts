import apiClient from '@/lib/api';

export interface CreateApplicationData {
  jobId: string;
  qualifications: string;
  cvPath: string;
}

export interface Application {
  applicationId: string;
  jobId: string;
  studentId: string;
  qualifications: string;
  cvPath: string;
  status: 'pending' | 'shortlisted' | 'rejected' | 'interview_scheduled';
  aiScore?: number;
  submittedDate: string;
  updatedAt: string;
  job?: {
    title: string;
    department: string;
  };
  student?: {
    firstName: string;
    lastName: string;
    studentNumber: string;
  };
}

export class ApplicationService {
  static async createApplication(applicationData: CreateApplicationData | FormData): Promise<{ application: Application }> {
    const response = await apiClient.post('/applications', applicationData, {
      headers: applicationData instanceof FormData ? {
        'Content-Type': 'multipart/form-data',
      } : undefined,
    });
    return response.data.data;
  }

  static async getApplications(): Promise<{ applications: Application[] }> {
    const response = await apiClient.get('/applications');
    return response.data.data;
  }

  static async getApplication(applicationId: string): Promise<{ application: Application }> {
    const response = await apiClient.get(`/applications/${applicationId}`);
    return response.data.data;
  }

  static async updateApplication(applicationId: string, updateData: Partial<CreateApplicationData>): Promise<{ application: Application }> {
    const response = await apiClient.patch(`/applications/${applicationId}`, updateData);
    return response.data.data;
  }

  static async deleteApplication(applicationId: string): Promise<void> {
    await apiClient.delete(`/applications/${applicationId}`);
  }
}
