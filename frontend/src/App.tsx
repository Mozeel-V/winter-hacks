import {HashRouter, Navigate, Route, Routes} from 'react-router-dom';
import {PublicLayout} from './layouts/PublicLayout';
import {OpsLayout} from './layouts/OpsLayout';
import {RequireRole} from './auth/RequireRole';
import {Home} from './pages/Home';
import {ShelterDirectory} from './pages/ShelterDirectory';
import {WeatherPage} from './pages/WeatherPage';
import {Showcase} from './pages/Showcase';
import {Dashboard} from './pages/Dashboard';
import {OperationsCentre} from './pages/OperationsCentre';
import {Requests} from './pages/Requests';
import {Shelters} from './pages/Shelters';
import {Shifts} from './pages/Shifts';
import {Planner} from './pages/Planner';
import {Missions} from './pages/Missions';
import {VolunteerHome} from './pages/VolunteerHome';
import {OperatorHome} from './pages/OperatorHome';
import {Audit} from './pages/Audit';
import {DemoControls} from './pages/DemoControls';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="directory" element={<ShelterDirectory />} />
          <Route path="weather" element={<WeatherPage />} />
          <Route path="showcase" element={<Showcase />} />
          <Route
            element={
              <RequireRole roles={['COORDINATOR']}>
                <OpsLayout />
              </RequireRole>
            }
          >
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="operations" element={<OperationsCentre />} />
            <Route path="requests" element={<Requests />} />
            <Route path="intakes" element={<Shelters />} />
            <Route path="shifts" element={<Shifts />} />
            <Route path="planner" element={<Planner />} />
            <Route path="missions" element={<Missions />} />
            <Route path="audit" element={<Audit />} />
            <Route path="guide" element={<DemoControls />} />
          </Route>
          <Route
            path="volunteer"
            element={
              <RequireRole roles={['VOLUNTEER']}>
                <VolunteerHome />
              </RequireRole>
            }
          />
          <Route
            path="operator"
            element={
              <RequireRole roles={['OPERATOR']}>
                <OperatorHome />
              </RequireRole>
            }
          />
          <Route path="*" element={<Navigate to="/" />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
