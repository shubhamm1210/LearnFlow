import axios from "axios";

const configuredBase =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "https://learnflow-47o0.onrender.com" : "http://localhost:5000");
const baseURL = configuredBase.replace(/\/+$/, "").endsWith("/api")
  ? configuredBase.replace(/\/+$/, "")
  : `${configuredBase.replace(/\/+$/, "")}/api`;

const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token && config.url !== "/preview") {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (configRequiresLogin(error.config?.url)) window.location.replace("/login");
    }
    return Promise.reject(error);
  },
);

function configRequiresLogin(url) {
  return url?.startsWith("/course");
}

export default api;
