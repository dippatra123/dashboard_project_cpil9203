import './App.css';
import { Routes, Route, Navigate } from 'react-router-dom'; // <-- add Navigate here
import Sidebar from './Component/Sidebar';
import productionEntry from './Pages/ProductionEntry'
import Login from './Component/Login';
import { useSelector, useDispatch } from 'react-redux';
import { useEffect } from 'react';
import { authCheck } from './redux/authSlice';
import ProductionEntry from './Pages/ProductionEntry';

function App() {
  const dispatch = useDispatch();


  const { authenticated, status } = useSelector((state) => state.auth);
  const loading = status === 'loading';

  useEffect(() => {
    dispatch(authCheck());
  }, [dispatch]);

  if (loading) return <div className="text-center mt-5">Checking authentication...</div>;
  if (!authenticated) return <Login />;

  return (
    <div className="App-container">
      <Sidebar />
      <main className="main-contain">
        <Routes>
          <Route path="/" element={<ProductionEntry />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;

