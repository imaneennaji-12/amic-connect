import axiosClient from "./axiosClient";
import { createActivityFormData } from "../utils/coverImage";

export async function createWebinar(webinarData, imageFile) {
  const response = await axiosClient.post(
    "/api/webinars/",
    createActivityFormData(webinarData, imageFile),
  );
  return response.data;
}

export async function listWebinars({ status, search } = {}) {
  const response = await axiosClient.get("/api/webinars/", {
    params: {
      status,
      search,
    },
  });

  return response.data;
}

export async function getWebinar(webinarId) {
  const response = await axiosClient.get(`/api/webinars/${webinarId}`);
  return response.data;
}

export async function updateWebinar(webinarId, webinarData) {
  const response = await axiosClient.put(
    `/api/webinars/${webinarId}`,
    webinarData,
  );
  return response.data;
}

export async function deleteWebinar(webinarId) {
  await axiosClient.delete(`/api/webinars/${webinarId}`);
}

export async function updateWebinarStatus(webinarId, newStatus) {
  const response = await axiosClient.patch(
    `/api/webinars/${webinarId}/status`,
    {
      status: newStatus,
    },
  );

  return response.data;
}

export async function getPublicWebinar(token) {
  const response = await axiosClient.get(`/api/webinars/public/${token}`);

  return response.data;
}

export async function publicRegisterWebinar(token, payload) {
  const response = await axiosClient.post(
    `/api/public/webinars/token/${token}/register`,
    payload,
  );

  return response.data;
}
export async function downloadWebinarParticipantsExcel(
  webinarId,
  webinarTitle = "webinaire",
) {
  const response = await axiosClient.get(
    `/api/registrations/webinar/${webinarId}/export.xlsx`,
    { responseType: "blob" },
  );

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `participants-${webinarTitle}.xlsx`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
export async function downloadWebinarFiche(
  webinarId,
  webinarTitle = "webinaire",
) {
  const response = await axiosClient.get(
    `/api/webinars/${webinarId}/fiche.pdf`,
    {
      responseType: "blob",
    },
  );

  const blob = new Blob([response.data], {
    type: "application/pdf",
  });

  const url = window.URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.setAttribute(
    "download",
    `fiche-webinaire-${webinarId}-${webinarTitle}.pdf`,
  );

  document.body.appendChild(link);

  link.click();

  link.remove();

  window.URL.revokeObjectURL(url);
}
export async function uploadSpeakerPhoto(speakerId, file) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axiosClient.post(
    `/api/webinars/speakers/${speakerId}/photo`,
    formData,
  );
  return response.data;
}

export async function uploadWebinarImage(webinarId, file) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axiosClient.post(`/api/webinars/${webinarId}/image`, formData);
  return response.data;
}
