import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export const getDashboard = () => api.get('/dashboard').then((r) => r.data);

export const getLabs = (marker) => api.get('/labs', { params: marker ? { marker } : {} }).then((r) => r.data);
export const getLabMarkers = () => api.get('/labs/markers').then((r) => r.data);
export const createLab = (data) => api.post('/labs', data).then((r) => r.data);
export const updateLab = (id, data) => api.put(`/labs/${id}`, data).then((r) => r.data);
export const deleteLab = (id) => api.delete(`/labs/${id}`);

export const getMetrics = (start, end) => api.get('/metrics', { params: { start, end } }).then((r) => r.data);

export const getFlags = () => api.get('/flags').then((r) => r.data);
export const createFlag = (data) => api.post('/flags', data).then((r) => r.data);
export const deleteFlag = (id) => api.delete(`/flags/${id}`);

export const getMarkerSettings = () => api.get('/marker-settings').then((r) => r.data);
export const updateMarkerSettings = (key, data) => api.put(`/marker-settings/${key}`, data).then((r) => r.data);
export const createMarkerSettings = (data) => api.post('/marker-settings', data).then((r) => r.data);

export const importAppleHealth = (file, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return api
    .post('/import/apple-health', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress,
    })
    .then((r) => r.data);
};

export default api;
