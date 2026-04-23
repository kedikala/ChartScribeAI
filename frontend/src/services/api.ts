import axios from 'axios';
import { appConfig } from '../config';

const API_URL = appConfig.apiUrl;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !originalRequest?.url?.includes('/auth/')
    ) {
      originalRequest._retry = true;

      try {
        await axios.post(`${API_URL}/auth/refresh`, {}, { withCredentials: true });
        return api(originalRequest);
      } catch (refreshError) {
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const authApi = {
  getLaunchUrl: () => api.get('/auth/launch'),
  handleCallback: (code: string, state: string | null) =>
    api.post('/auth/callback', { code, state }),
  verifyToken: () => api.get('/auth/verify'),
  refreshToken: () => api.post('/auth/refresh'),
  logout: () => api.post('/auth/logout'),
};

export const patientApi = {
  searchPatients: (params: any) => api.get('/patients/search', { params }),
  getPatientById: (id: string) => api.get(`/patients/${id}`),
  getPatientConditions: (id: string) => api.get(`/patients/${id}/conditions`),
  getPatientMedications: (id: string) => api.get(`/patients/${id}/medications`),
  getPatientObservations: (id: string, params?: any) =>
    api.get(`/patients/${id}/observations`, { params }),
  getPatientSummary: (id: string) => api.get(`/patients/${id}/summary`),
};

export const aiApi = {
  suggestQuestions: (patientId: string, patientData?: any) => {
    if (patientData) {
      return api.post(`/ai/suggest-questions/${patientId}`, { patientData });
    }

    return api.get(`/ai/suggest-questions/${patientId}`);
  },
  agentChat: (payload: { message: string; patientId?: string; sessionId: string }) =>
    api.post('/ai/agent-chat', payload),
};

export const voiceApi = {
  generateSOAP: (patientId: string, audioBlob: Blob) => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');

    return api.post<{
      success: boolean;
      transcript: string;
      soapNotes: any;
    }>(`/voice/soap/${patientId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
};

export default api;
