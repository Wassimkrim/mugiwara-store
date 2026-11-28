import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { CartProvider } from './context/CartContext';
import SplashLogo from './components/SplashLogo';
import CartDrawer from './components/CartDrawer';
import OrderModal from './components/OrderModal';
import HomePage from './pages/HomePage';
import ProductDetailPage from './pages/ProductDetailPage';
import CategoryPage from './pages/CategoryPage';
import SectionsPage from './pages/SectionsPage';
import CustomOrderPage from './pages/CustomOrderPage';
import About from './pages/About';
import Contact from './pages/Contact';
import AdminLayout from './admin/AdminLayout';

function StorefrontRoutes() {
  const { settings } = useStore();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  if (settings.maintenance_mode && !isAdminRoute) {
    return (
      <div
        dir="rtl"
        className="min-h-screen flex flex-col items-center justify-center bg-[#C8EAF9] p-6 text-center"
      >
        <img
          src={settings.logo_url || '/assets/aistudio/LOGO_1_22a15a12.webp'}
          alt={settings.store_name}
          className="h-24 w-24 object-contain mb-4"
        />
        <h1 dir="ltr" className="font-latin text-2xl text-[#00AEEF]">
          {settings.store_name || 'MUGIWARA STORE'}
        </h1>
        <p className="font-arabic text-lg text-[#1B5870] mt-2">
          {settings.maintenance_message || 'المتجر في وضع الصيانة حالياً، سنعود قريباً!'}
        </p>
      </div>
    );
  }

  return (
    <>
      {!isAdminRoute && <SplashLogo />}
      <Routes>
        <Route path="/" element={<SectionsPage />} />
        <Route path="/sections" element={<SectionsPage />} />
        <Route path="/mugs" element={<HomePage />} />
        <Route path="/section/mugs" element={<HomePage />} />
        <Route path="/category/:slug" element={<CategoryPage />} />
        <Route path="/section/poster" element={<CategoryPage sectionMode="poster" />} />
        <Route path="/section/puzzle" element={<CategoryPage sectionMode="puzzle" />} />
        <Route path="/product/:id" element={<ProductDetailPage />} />
        <Route path="/custom-order" element={<CustomOrderPage />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/admin/*" element={<AdminLayout />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!isAdminRoute && (
        <>
          <CartDrawer />
          <OrderModal />
        </>
      )}
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <CartProvider>
          <BrowserRouter>
            <StorefrontRoutes />
          </BrowserRouter>
        </CartProvider>
      </StoreProvider>
    </MotionConfig>
  );
}
