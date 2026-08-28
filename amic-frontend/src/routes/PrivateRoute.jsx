import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function PrivateRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return null; // ou un petit spinner de chargement le temps que /me réponde
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return children;
}
