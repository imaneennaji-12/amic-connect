import axiosClient from "./axiosClient";
import { createActivityFormData } from "../utils/coverImage";

export async function createTraining(trainingData, imageFile) {
  const response = await axiosClient.post(
    "/api/trainings/",
    createActivityFormData(trainingData, imageFile),
  );

  return response.data;
}

export async function listTrainings({ status, search } = {}) {
  const response = await axiosClient.get("/api/trainings/", {
    params: { status, search },
  });

  return response.data;
}

export async function getTraining(trainingId) {
  const response = await axiosClient.get(`/api/trainings/${trainingId}`);

  return response.data;
}

export async function deleteTraining(trainingId) {
  await axiosClient.delete(`/api/trainings/${trainingId}`);
}

export async function updateTrainingStatus(trainingId, newStatus) {
  const response = await axiosClient.patch(
    `/api/trainings/${trainingId}/status`,
    {
      status: newStatus,
    },
  );

  return response.data;
}

/* =========================================================
   PUBLIC — FORMATION
========================================================= */

export async function getPublicTraining(token) {
  const response = await axiosClient.get(`/api/trainings/public/${token}`);

  return response.data;
}

export async function publicRegisterTraining(token, payload) {
  const response = await axiosClient.post(
    `/api/public/trainings/token/${token}/register`,
    payload,
  );

  return response.data;
}
export async function downloadTrainingParticipantsExcel(
  trainingId,
  trainingTitle = "formation",
) {
  const response = await axiosClient.get(
    `/api/registrations/training/${trainingId}/export.xlsx`,
    { responseType: "blob" },
  );

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `participants-${trainingTitle}.xlsx`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
export async function downloadTrainingFiche(
  trainingId,
  trainingTitle = "formation",
) {
  const response = await axiosClient.get(
    `/api/trainings/${trainingId}/fiche.pdf`,
    {
      responseType: "blob",
    },
  );

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `fiche-${trainingTitle}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
export async function updateTraining(trainingId, trainingData) {
  const response = await axiosClient.put(
    `/api/trainings/${trainingId}`,
    trainingData,
  );
  return response.data;
}
export async function uploadTrainingImage(trainingId, file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await axiosClient.post(
    `/api/trainings/${trainingId}/image`,
    formData,
  );

  return response.data;
}
