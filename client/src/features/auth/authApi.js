// src/features/api/authApi.js
import axios from "axios";
import { API_URL } from "@/lib/config";

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

api.interceptors.response.use((res) => res.data);

export default api;
