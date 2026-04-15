import { Routes, Route } from 'react-router-dom';

import { ProtectedRoute }    from './components/ProtectedRoute';
import { RoleProtectedRoute } from './components/ProtectedRoute';

import { Public }       from './pages/public/public';
import { Home }         from './pages/home/Home';
import MapPage          from './pages/MapPage';
import SolverPage       from './pages/SolverPage';
import HistoryPage      from './pages/HistoryPage';
import Dashboard        from './pages/Dashboard';
import Unauthorized     from './pages/Unauthorized';
import UsersPage        from './pages/UsersPage';
import ChauffeurPage    from './pages/ChauffeurPage';
import MissionsPage     from './pages/MissionsPage';
import VehiclesPage     from './pages/VehiclesPage';

function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Public />} />
      <Route path="/unauthorized" element={<Unauthorized />} />

      {/* Protected — any authenticated user */}
      <Route path="/home" element={
        <ProtectedRoute><Home /></ProtectedRoute>
      } />

      {/* Protected — admin + analyst */}
      <Route path="/map" element={
        <ProtectedRoute><RoleProtectedRoute roles={['admin','analyst']}><MapPage /></RoleProtectedRoute></ProtectedRoute>
      } />
      <Route path="/history" element={
        <ProtectedRoute><RoleProtectedRoute roles={['admin','analyst']}><HistoryPage /></RoleProtectedRoute></ProtectedRoute>
      } />
      <Route path="/dashboard" element={
        <ProtectedRoute><RoleProtectedRoute roles={['admin','analyst']}><Dashboard /></RoleProtectedRoute></ProtectedRoute>
      } />

      {/* Protected — admin only */}
      <Route path="/solve" element={
        <ProtectedRoute><RoleProtectedRoute roles={['admin']}><SolverPage /></RoleProtectedRoute></ProtectedRoute>
      } />
      <Route path="/users" element={
        <ProtectedRoute><RoleProtectedRoute roles={['admin']}><UsersPage /></RoleProtectedRoute></ProtectedRoute>
      } />
      <Route path="/mission" element={
        <ProtectedRoute><RoleProtectedRoute roles={['chauffeur','admin','analyst']}><ChauffeurPage /></RoleProtectedRoute></ProtectedRoute>
      } />
      <Route path="/missions" element={
        <ProtectedRoute><RoleProtectedRoute roles={['admin']}><MissionsPage /></RoleProtectedRoute></ProtectedRoute>
      } />
      <Route path="/vehicles" element={
        <ProtectedRoute><RoleProtectedRoute roles={['admin']}><VehiclesPage /></RoleProtectedRoute></ProtectedRoute>
      } />
    </Routes>
  );
}

export default App;
