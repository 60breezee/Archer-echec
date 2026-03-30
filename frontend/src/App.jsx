import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import HomeScreen from "./screens/HomeScreen";
import ModesScreen from "./screens/ModesScreen";
import GameScreen from "./screens/GameScreen";
import ProfileScreen from "./screens/ProfileScreen";
import ResultScreen from "./screens/ResultScreen";

function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomeScreen />} />
        <Route path="/play" element={<ModesScreen />} />
        <Route path="/game/:gameId" element={<GameScreen />} />
        <Route path="/profile" element={<ProfileScreen />} />
        <Route path="/result/:gameId" element={<ResultScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default App;
