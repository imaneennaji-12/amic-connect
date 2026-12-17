import axiosClient from "./axiosClient";

export async function listEventRegistrations(eventId) {
  const response = await axiosClient.get(
    `/api/events/${eventId}/registrations`,
  );
  return response.data;
}

export async function updateRegistration(eventId, registrationId, payload) {
  const response = await axiosClient.patch(
    `/api/events/${eventId}/registrations/${registrationId}`,
    payload,
  );
  return response.data;
}
export async function publicRegister(token, payload) {
  const response = await axiosClient.post(
    `/api/public/events/token/${token}/register`,
    payload,
  );
  return response.data;
}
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
export async function listTrainingRegistrations(trainingId) {
  const response = await axiosClient.get(
    `/api/trainings/${trainingId}/registrations`,
  );
  return response.data;
}

export async function updateTrainingRegistration(
  trainingId,
  registrationId,
  payload,
) {
  const response = await axiosClient.patch(
    `/api/trainings/${trainingId}/registrations/${registrationId}`,
    payload,
  );
  return response.data;
}
export async function listWebinarRegistrations(webinarId) {
  const response = await axiosClient.get(
    `/api/webinars/${webinarId}/registrations`,
  );
  return response.data;
}

export async function updateWebinarRegistration(
  webinarId,
  registrationId,
  payload,
) {
  const response = await axiosClient.patch(
    `/api/webinars/${webinarId}/registrations/${registrationId}`,
    payload,
  );
  return response.data;
}
