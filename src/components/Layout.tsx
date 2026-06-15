import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import AlertBanner from './AlertBanner';

export default function Layout() {
  return (
    <div className="flex min-h-screen bg-brew-bg">
      <Sidebar />
      <main className="flex-1 ml-60 min-h-screen">
        <AlertBanner />
        <div className="p-6 animate-fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
