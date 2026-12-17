import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import PrivateRoute from "./routes/PrivateRoute";
import DashboardLayout from "./components/DashboardLayout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import WebinarCreate from "./pages/activities/WebinarCreate";
import Activities from "./pages/activities/Activities";
import EventCreate from "./pages/activities/EventCreate";
import EventDetail from "./pages/activities/EventDetail";
import PublicRegistration from "./pages/public/PublicRegistration"; // ← ajouté
import TrainingCreate from "./pages/activities/TrainingCreate";
import TrainingDetail from "./pages/activities/TrainingDetail";
import PublicTrainingRegistration from "./pages/public/PublicTrainingRegistration";
import WebinarDetail from "./pages/activities/WebinarDetail";
import PublicWebinarRegistration from "./pages/public/PublicWebinarRegistration";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Login />} />

          {/* Route publique : aucune authentification requise */}
          <Route
            path="/inscription/evenement/:token"
            element={<PublicRegistration />}
          />
          <Route
            path="/inscription/formation/:token"
            element={<PublicTrainingRegistration />}
          />
          <Route
            path="/inscription/webinaire/:token"
            element={<PublicWebinarRegistration />}
          />

          <Route element={<PrivateRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/activities" element={<Activities />} />
              <Route path="/activities/events" element={<Activities />} />
              <Route path="/activities/trainings" element={<Activities />} />

              <Route path="/activities/webinars" element={<Activities />} />
              <Route path="/activities/events/new" element={<EventCreate />} />
              <Route path="/activities/events/:id" element={<EventDetail />} />
              <Route
                path="/activities/events/:id/edit"
                element={<EventCreate />}
              />
              <Route
                path="/activities/trainings/new"
                element={<TrainingCreate />}
              />
              <Route
                path="/activities/trainings/:id"
                element={<TrainingDetail />}
              />
              <Route
                path="/activities/trainings/new"
                element={<TrainingCreate />}
              />
              <Route
                path="/activities/trainings/:id/edit"
                element={<TrainingCreate />}
              />
              <Route
                path="/activities/webinars/new"
                element={<WebinarCreate />}
              />
              <Route
                path="/activities/webinars/:id"
                element={<WebinarDetail />}
              />
              <Route
                path="/activities/webinars/:id/edit"
                element={<WebinarCreate />}
              />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
