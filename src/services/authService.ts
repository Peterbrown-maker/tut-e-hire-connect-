import apiClient, { ApiResponse, LoginCredentials, RegisterData, AuthResponse, User } from '@/lib/api';

export class AuthService {
  static async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await apiClient.post('/auth/login', credentials);
    return response.data.data;
  }

  static async register(userData: RegisterData): Promise<AuthResponse> {
    const response = await apiClient.post('/auth/register', userData);
    return response.data.data;
  }

  static async refreshToken(): Promise<{ accessToken: string; refreshToken: string }> {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await apiClient.post('/auth/refresh', {
      refreshToken,
    });
    return response.data.data;
  }

  static async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  }

  static async getProfile(): Promise<{ user: User }> {
    const response = await apiClient.get('/users/profile');
    return response.data.data;
  }

  static async updateProfile(userData: Partial<User>): Promise<{ user: User }> {
    const response = await apiClient.patch('/users/profile', userData);
    return response.data.data;
  }

  // Utility methods for token management
  static setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
  }

  static clearTokens(): void {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  }

  static getAccessToken(): string | null {
    return localStorage.getItem('accessToken');
  }

  static getRefreshToken(): string | null {
    return localStorage.getItem('refreshToken');
  }

  static isAuthenticated(): boolean {
    return !!this.getAccessToken();
  }

  static async getCurrentUser(): Promise<User | null> {
    if (!this.isAuthenticated()) {
      return null;
    }

    try {
      const response = await this.getProfile();
      return response.user;
    } catch (error) {
      // If token is invalid, clear it
      this.clearTokens();
      return null;
    }
  }
}
