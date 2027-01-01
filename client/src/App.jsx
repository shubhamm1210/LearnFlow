import {useEffect, useState} from "react";
import api from "./api/axios";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Course from "./pages/Course";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";

function ProtectedRoute({ children }) {
  return localStorage.getItem("token") ? children : <Navigate to="/login" replace />;
}

function PublicRoute({ children }) {
  const [ready,setReady] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api.get("/status", {signal:controller.signal, timeout:60000})
      .then(({data})=>setReady(data.accounts))
      .catch(()=>{ if (!controller.signal.aborted) setReady(false); });
    return () => controller.abort();
  }, []);
  if (localStorage.getItem("token")) return <Navigate to="/dashboard" replace />;
  if (!ready) return <main className="center-page">
    <h1>{ready === null ? "Checking account sync…" : "Account sync is offline"}</h1>
    <p>Your device library works independently.</p>
    <a className="primary-btn" href="/library">Open my library →</a>
    {ready === false && <button className="ghost-btn" onClick={()=>location.reload()}>Retry</button>}
  </main>;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/library" element={<Dashboard key="device" device />} />
        <Route path="/study/:id" element={<Course key="device" device />} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/course/:id" element={<ProtectedRoute><Course /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
