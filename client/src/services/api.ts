import axios from 'axios';
import type { Application, AuthResponse, DashboardStats, User } from '../types';

export const API_URL = import.meta.env.VITE_API_URL || 'https://jobtrackr-production-4f00.up.railway.app/api';
export const getAuthProviderUrl = (provider: 'google') => `${API_URL}/auth/${provider}`;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Oturum suresi dolmus ya da gecersiz token: sayfalar bos/0 gostermek yerine kullaniciyi girise yonlendir.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url: string = error.config?.url || '';
    const isAuthCall = url.startsWith('/auth/');
    if (error.response?.status === 401 && !isAuthCall && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.setItem('sessionExpired', '1');
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (email: string, password: string) =>
    api.post<{ data: AuthResponse }>('/auth/register', { email, password }),
  login: (email: string, password: string) =>
    api.post<{ data: AuthResponse }>('/auth/login', { email, password }),
};

export const applicationsApi = {
  getAll: (params?: Record<string, any>) =>
    api.get<{ data: Application[] }>('/applications', { params }),
  getById: (id: string) =>
    api.get<{ data: Application }>(`/applications/${id}`),
  create: (data: Partial<Application>) =>
    api.post<{ data: Application }>('/applications', data),
  update: (id: string, data: Partial<Application>) =>
    api.put<{ data: Application }>(`/applications/${id}`, data),
  delete: (id: string) =>
    api.delete(`/applications/${id}`),
  updateStatus: (id: string, status: string) =>
    api.patch<{ data: Application }>(`/applications/${id}/status`, { status }),
};

export const dashboardApi = {
  getStats: () =>
    api.get<{ data: DashboardStats }>('/dashboard/stats'),
  getActivity: (days = 365) =>
    api.get<{ data: Application[] }>('/dashboard/activity', { params: { days } }),
};

export const adminApi = {
  getUsers: () =>
    api.get<{ data: User[] }>('/admin/users'),
  getStats: () =>
    api.get<{ data: any }>('/admin/stats'),
  getAuditLog: () =>
    api.get<{ data: any[] }>('/admin/audit'),
};

export const cvApi = {
  upload: (file: File, onUploadProgress?: (progressEvent: any) => void) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<{ data: any }>('/cv/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress,
    });
  },
  getById: (id: string) =>
    api.get<{ data: any }>(`/cv/${id}`),
  getUserCVs: () =>
    api.get<{ data: any[] }>('/cv/user/list'),
  delete: (id: string) =>
    api.delete(`/cv/${id}`),
};

export const cvAnalysisApi = {
  analyze: (data: { cvFileId: string; jobDescription: string; jobUrl?: string }) =>
    api.post<{ data: any }>('/cv-analysis', data),
  getById: (id: string) =>
    api.get<{ data: any }>(`/cv-analysis/${id}`),
  getUserAnalyses: () =>
    api.get<{ data: any[] }>('/cv-analysis/user/list'),
  delete: (id: string) =>
    api.delete(`/cv-analysis/${id}`),
  getJobStatus: (jobId: string) =>
    api.get<{ data: any }>(`/cv-analysis/job/${jobId}`),
  getUserStats: () =>
    api.get<{ data: any }>('/cv-analysis/user/stats'),
};

export const applicationAnalysisApi = {
  analyzeApplication: (applicationId: string, cvFileId: string, language: string = 'tr') =>
    api.post<{ data: any }>(`/ai/analyze-application/${applicationId}`, { cvFileId, language }),
  getAnalysis: (applicationId: string) =>
    api.get<{ data: any }>(`/ai/application-analysis/${applicationId}`),
  getMyAnalyses: (limit?: number) =>
    api.get<{ data: any[] }>('/ai/my-analyses', { params: { limit } }),
  getStats: () =>
    api.get<{ data: any }>('/ai/analysis-stats'),
};

export default api;
