import axios from "axios";

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000",
  withCredentials: true, // ← ajouté : indispensable pour envoyer/recevoir le cookie httpOnly
});

// Plus besoin d'ajouter le token manuellement : le navigateur envoie
// automatiquement le cookie "amic_token" à chaque requête vers le backend.

// Si la session est expirée/invalide, le backend renvoie 401 -> on redirige
axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (window.location.pathname !== "/") {
        window.location.href = "/";
      }
    }
    return Promise.reject(error);
  },
);

export default axiosClient;
