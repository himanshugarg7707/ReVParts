import { Component, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { Toaster } from "sonner";
import { Provider } from "./store";
import { AdminLayout, Dashboard } from "./admin";
import { Inventory, PartPage, VehiclePage, Vehicles } from "./records";
import { AdminOrders, AdminSettings, QRLabels, StaffPage } from "./operations";
import {
  AuthPage,
  Cart,
  Checkout,
  CustomerLayout,
  CustomerOrders,
  Home,
  Marketplace,
  ProductPage,
  Profile,
} from "./customer";
import { Empty, ErrorState } from "./ui";
import "./styles.css";
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
class AppBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <ErrorState
        message="The application could not render this page."
        retry={() => location.reload()}
      />
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <AppBoundary>
    <BrowserRouter>
      <ScrollToTop />
      <Provider>
        <Routes>
          <Route path="/admin/login" element={<AuthPage admin />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="vehicles" element={<Vehicles />} />
            <Route path="vehicles/new" element={<VehiclePage create />} />
            <Route path="vehicles/:vehicleId" element={<VehiclePage />} />
            <Route path="inventory" element={<Inventory key="inventory" />} />
            <Route path="inventory/new" element={<PartPage create />} />
            <Route path="inventory/:partId" element={<PartPage />} />
            <Route
              path="recovery"
              element={<Inventory key="recovery" recovery />}
            />
            <Route path="qr-labels" element={<QRLabels />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route
              path="analytics"
              element={<Dashboard key="analytics" analytics />}
            />
            <Route path="staff" element={<StaffPage />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
          <Route path="/login" element={<AuthPage key="login" />} />
          <Route
            path="/register"
            element={<AuthPage key="register" signUp />}
          />
          <Route element={<CustomerLayout />}>
            <Route index element={<Home />} />
            <Route path="marketplace" element={<Marketplace />} />
            <Route
              path="marketplace/category/:category"
              element={<Marketplace />}
            />
            <Route path="parts/:partId" element={<ProductPage />} />
            <Route path="scan/:qrToken" element={<ProductPage scan />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="orders" element={<CustomerOrders />} />
            <Route path="orders/:orderId" element={<CustomerOrders />} />
            <Route path="profile" element={<Profile />} />
            <Route
              path="*"
              element={
                <Empty
                  title="Page unavailable"
                  description="Use the navigation to find your workspace or marketplace."
                />
              }
            />
          </Route>
        </Routes>
        <Toaster richColors closeButton position="bottom-right" />
      </Provider>
    </BrowserRouter>
  </AppBoundary>,
);
