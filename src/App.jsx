import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';
import ChallengePage from './pages/ChallengePage';
import CongratsPage from './pages/CongratsPage';
import WelcomePage from './pages/WelcomePage';
import ResetPasswordPage from './pages/ResetPasswordPage';

function RootRedirect() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/welcome" replace /> : <Navigate to="/auth" replace />;
}

// Data router (needed for useBlocker). Route elements render inside RouterProvider,
// which main.jsx mounts under AuthProvider, so useAuth keeps working.
const router = createBrowserRouter([
  { path: '/', element: <RootRedirect /> },
  { path: '/auth', element: <AuthPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      { path: '/welcome', element: <WelcomePage /> },
      { path: '/challenges/:id', element: <ChallengePage /> },
      { path: '/complete', element: <CongratsPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
