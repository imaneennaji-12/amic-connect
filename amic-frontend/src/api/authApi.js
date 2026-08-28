import axiosClient from "./axiosClient";

export async function login(email, password) {
  const response = await axiosClient.post("/api/auth/login", {
    email,
    password,
  });
  return response.data; // directement l'admin (AdminOut)
}

export async function getCurrentAdmin() {
  const response = await axiosClient.get("/api/auth/me");
  return response.data;
}

export async function logout() {
  await axiosClient.post("/api/auth/logout");
}
