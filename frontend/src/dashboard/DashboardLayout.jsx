import { NavLink, Outlet } from 'react-router-dom';
import {
  ArrowLeft, BarChart3, Boxes, PackageCheck, Tags, TicketPercent, Users,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { roles } from '../auth/roles';

export function DashboardLayout() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="wrap dash-shell">
      <aside className="dash-sidebar" aria-label="Operations navigation">
        <div className="dash-role-head">
          <div className="eyebrow">{roles[user.role]?.label} console</div>
          <strong>{user.name}</strong>
          <small>{user.email}</small>
        </div>

        <nav className="dash-nav" aria-label="Dashboard sections">
          <div className="dash-group">
            <span className="dash-group-label">Operations</span>
            <NavLink to="/dashboard/inventory">
              <Boxes size={18} /> Inventory
            </NavLink>
            <NavLink to="/dashboard/orders">
              <PackageCheck size={18} /> Fulfillment
            </NavLink>
          </div>

          {isAdmin && (
            <div className="dash-group">
              <span className="dash-group-label">Administration</span>
              <NavLink to="/dashboard/analytics">
                <BarChart3 size={18} /> Analytics
              </NavLink>
              <NavLink to="/dashboard/products">
                <Tags size={18} /> Catalog &amp; SKUs
              </NavLink>
              <NavLink to="/dashboard/coupons">
                <TicketPercent size={18} /> Coupons
              </NavLink>
              <NavLink to="/dashboard/users">
                <Users size={18} /> Users
              </NavLink>
            </div>
          )}

          <div className="dash-group dash-footer-links">
            <NavLink to="/account">My Account</NavLink>
            <NavLink to="/catalog"><ArrowLeft size={16} /> Storefront</NavLink>
          </div>
        </nav>
      </aside>

      <main className="dash-main">
        <Outlet />
      </main>
    </div>
  );
}
