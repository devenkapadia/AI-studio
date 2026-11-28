import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Shell from './components/Shell';
import Dashboard from './features/Dashboard';
import SeriesPage from './features/SeriesPage';
import ProjectList from './features/ProjectList';
import ProjectPage from './features/ProjectPage';
import ResearchLibrary from './features/ResearchLibrary';
import AssetLibrary from './features/AssetLibrary';
import SettingsPage from './features/SettingsPage';
import Studio from './features/Studio';
import RecordingMode from './features/RecordingMode';
import { useStore } from './store/useStore';

export default function App() {
  const init = useStore((s) => s.init);
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    void init();
  }, [init]);

  return (
    <Routes>
      <Route path="/project/:pid/reel/:rid/record" element={ready ? <RecordingMode /> : <div className="p-10 text-mute">Loading…</div>} />
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="series/:id" element={<SeriesPage />} />
        <Route path="projects" element={<ProjectList mode="all" />} />
        <Route path="drafts" element={<ProjectList mode="drafts" />} />
        <Route path="published" element={<ProjectList mode="published" />} />
        <Route path="research" element={<ResearchLibrary />} />
        <Route path="assets" element={<AssetLibrary />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="project/:pid" element={<ProjectPage />} />
        <Route path="project/:pid/reel/:rid/studio" element={<Studio />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
