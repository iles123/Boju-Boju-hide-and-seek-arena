import { useCallback, useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { playSfx } from "./lib/sound";
import { useGameStore } from "./game/store";
import { NavBar } from "./components/NavBar";
import { MusicToggle } from "./components/MusicToggle";
import { SfxToggle } from "./components/SfxToggle";
import { SplashScreen } from "./components/SplashScreen";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { AdminRoute } from "./components/AdminRoute";
import LandingPage from "./pages/LandingPage";
import SignInPage from "./pages/SignInPage";
import SignUpPage from "./pages/SignUpPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import AdminPage from "./pages/AdminPage";
import ProfilePage from "./pages/ProfilePage";
import LobbyPage from "./pages/LobbyPage";
import RoomPage from "./pages/RoomPage";
import PlayGreyboxPage from "./pages/PlayGreyboxPage";

function App() {
  const [booting, setBooting] = useState(true);
  const finishSplash = useCallback(() => setBooting(false), []);

  useEffect(() => {
    if (!booting) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [booting]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if ((event.target as HTMLElement | null)?.closest?.("button")) playSfx("click");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    let previous = useGameStore.getState().locked;
    return useGameStore.subscribe((state) => {
      if (state.locked === previous) return;
      previous = state.locked;
      playSfx(previous ? "lock" : "unlock");
    });
  }, []);

  if (booting) return <SplashScreen onDone={finishSplash} />;

  return (
    <>
      <div className="mobile-audio-dock"><MusicToggle /><SfxToggle /></div>
      <NavBar />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/play" element={<PlayGreyboxPage />} />
        <Route
          path="/lobby"
          element={
            <ProtectedRoute>
              <LobbyPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/rooms/:roomId"
          element={
            <ProtectedRoute>
              <RoomPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          }
        />
      </Routes>
    </>
  );
}

export default App;
