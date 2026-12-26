import { BrowserRouter, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Parcelles from "./pages/Parcelles";
import Profile from "./pages/Profile";
import Exploitations from "./pages/Exploitations";
import Meteo from "./pages/Meteo";
import Historique from "./pages/Historique";
import Alertes from "./pages/Alertes";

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
          <Route path="/alertes" element={<Alertes />} />
          <Route path="/exploitations" element={<Exploitations />} />
          <Route path="/meteo" element={<Meteo />} />
          <Route path="/historique" element={<Historique />} />
          <Route path="/profil" element={<Profile />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
