import apiClient, { ApiResponse, Job } from '@/lib/api';

export interface JobFilters {
  page?: number;
  limit?: number;
  department?: string;
  status?: 'active' | 'closed';
  search?: string;
  sortBy?: 'createdat' | 'deadline' | 'title';
  sortOrder?: 'asc' | 'desc';
}

export interface JobSearchFilters {
  q?: string;
  department?: string;
  experience?: string;
  location?: string;
  page?: number;
  limit?: number;
}

export interface JobAnalytics {
  totalApplications: number;
  pendingApplications: number;
  shortlistedApplications: number;
  rejectedApplications: number;
  interviewScheduledApplications: number;
  averageAIScore: number;
  minAIScore: number;
  maxAIScore: number;
  applicationTrends: Array<{
    date: string;
    count: number;
  }>;
}

export interface CreateJobData {
  title: string;
  description: string;
  requirements: string[];
  department: string;
  deadline: string;
}

export interface UpdateJobData {
  title?: string;
  description?: string;
  requirements?: string[];
  department?: string;
  deadline?: string;
  status?: 'active' | 'closed';
}

export interface PaginatedJobsResponse {
  jobs: Job[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalJobs: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export class JobService {
  static async getJobs(filters: JobFilters = {}): Promise<PaginatedJobsResponse> {
    const response = await apiClient.get('/jobs', filters);
    return response.data.data;
  }

  static async getJob(jobId: string): Promise<{ job: Job }> {
    const response = await apiClient.get(`/jobs/${jobId}`);
    return response.data.data;
  }

  static async createJob(jobData: CreateJobData): Promise<{ job: Job }> {
    const response = await apiClient.post('/jobs', jobData);
    return response.data.data;
  }

  static async updateJob(jobId: string, jobData: UpdateJobData): Promise<{ job: Job }> {
    const response = await apiClient.patch(`/jobs/${jobId}`, jobData);
    return response.data.data;
  }

  static async deleteJob(jobId: string): Promise<void> {
    await apiClient.delete(`/jobs/${jobId}`);
  }

  static async searchJobs(filters: JobSearchFilters = {}): Promise<PaginatedJobsResponse> {
    const response = await apiClient.get('/jobs/search', filters);
    return response.data.data;
  }

  static async getJobAnalytics(jobId: string): Promise<{ analytics: JobAnalytics }> {
    const response = await apiClient.get(`/jobs/${jobId}/analytics`);
    return response.data.data;
  }
}
