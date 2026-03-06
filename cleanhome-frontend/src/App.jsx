import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AppLayout, { SidebarProvider } from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ClientDashboard from './pages/ClientDashboard';
import CleanerDashboard from './pages/CleanerDashboard';
import Reservations from './pages/Reservations';
import Profile from './pages/Profile';
import EditProfile from './pages/EditProfile';
import CreateCandidature from './pages/CreateCandidature';
import Users from './pages/Users';
import Offres from './pages/Offres';
import Notifications from './pages/Notifications';
import CreateReservation from './pages/CreateReservation';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="flex flex-col min-h-screen">
          <SidebarProvider>
          <Navbar />
          <AppLayout>
            <main className="flex-grow">
              <Routes>
                {/* Routes publiques */}
                <Route path="/" element={<Home />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />

                {/* Routes protégées - Client */}
                <Route
                  path="/client-dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['client']}>
                      <ClientDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reserver"
                  element={
                    <ProtectedRoute allowedRoles={['client']}>
                      <CreateReservation />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/create-candidature"
                  element={
                    <ProtectedRoute allowedRoles={['client']}>
                      <CreateCandidature />
                    </ProtectedRoute>
                  }
                />

                {/* Routes protégées - Nettoyeur */}
                <Route
                  path="/cleaner-dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['nettoyeur']}>
                      <CleanerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/offres"
                  element={
                    <ProtectedRoute allowedRoles={['nettoyeur']}>
                      <Offres />
                    </ProtectedRoute>
                  }
                />

                {/* Routes protégées - Tous */}
                <Route
                  path="/reservations"
                  element={
                    <ProtectedRoute>
                      <Reservations />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/users"
                  element={
                    <ProtectedRoute>
                      <Users />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/profile/edit"
                  element={
                    <ProtectedRoute>
                      <EditProfile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <Notifications />
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </main>
            <Footer />
          </AppLayout>
          </SidebarProvider>
          <ToastContainer position="top-right" autoClose={3000} />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;