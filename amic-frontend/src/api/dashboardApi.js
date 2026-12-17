import axiosClient from "./axiosClient";

export async function getDashboard() {
  const response = await axiosClient.get("/api/dashboard");
  return response.data;
}
