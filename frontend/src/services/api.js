import axios from "axios";

const backendUrl = process.env.REACT_APP_BACKEND_URL
  ? process.env.REACT_APP_BACKEND_URL.trim()
  : "";

const api = axios.create({
  baseURL: backendUrl || undefined,
  withCredentials: true,
});

export const openApi = axios.create({
  baseURL: backendUrl || undefined,
});

const rejectIfNoBackend = (config) => {
  if (!backendUrl) {
    return Promise.reject(
      new Error("REACT_APP_BACKEND_URL is not configured.")
    );
  }
  return config;
};

api.interceptors.request.use(rejectIfNoBackend);
openApi.interceptors.request.use(rejectIfNoBackend);

export default api;
