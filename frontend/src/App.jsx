import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Parcelles from "./pages/Parcelles";
import Profile from "./pages/Profile";
import Exploitations from "./pages/Exploitations";

function PageTest({ titre }) {
  return (
    <div style={{ padding: "32px" }}>
      <div className="card" style={{ maxWidth: "560px" }}>
        <h1 style={{ fontSize: "24px", marginBottom: "8px" }}>{titre}</h1>
        <p style={{ color: "var(--text-muted)", fontSize: "14px", marginBottom: "16px" }}>
          Route branchée — on code cette page juste après.
        </p>
        <div style={{ display: "flex", gap: "10px" }}>
          <Link to="/" className="btn btn-outline">
            Retour Landing
          </Link>
          <Link to="/dashboard" className="btn btn-cuivre">
            Voir Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/parcelles" element={<Parcelles />} />
          <Route path="/exploitations" element={<Exploitations />} />
          <Route path="/meteo" element={<PageTest titre="Météo" />} />
          <Route path="/historique" element={<PageTest titre="Historique" />} />
          <Route path="/profil" element={<Profile />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
