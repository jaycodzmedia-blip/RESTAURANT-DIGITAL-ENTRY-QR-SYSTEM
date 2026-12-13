import { Route, Routes } from 'react-router-dom'
import { RequireAuth } from './components/RequireAuth'
import HomeRedirect from './pages/HomeRedirect'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import RestaurantLanding from './pages/public/RestaurantLanding'
import CartPage from './pages/public/CartPage'
import CheckoutPage from './pages/public/CheckoutPage'
import OrderPage from './pages/public/OrderPage'
import RewardPage from './pages/public/RewardPage'
import ClaimRewardPage from './pages/public/ClaimRewardPage'
import ProfilePage from './pages/public/ProfilePage'
import ReferPage from './pages/public/ReferPage'
import DashboardLayout from './pages/dashboard/DashboardLayout'
import Overview from './pages/dashboard/Overview'
import RestaurantProfile from './pages/dashboard/RestaurantProfile'
import QrCodes from './pages/dashboard/QrCodes'
import QrPrint from './pages/dashboard/QrPrint'
import Offers from './pages/dashboard/Offers'
import Orders from './pages/dashboard/Orders'
import Customers from './pages/dashboard/Customers'
import Menu from './pages/dashboard/Menu'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/r/:slug" element={<RestaurantLanding />} />
      <Route path="/r/:slug/t/:code" element={<RestaurantLanding />} />
      <Route path="/r/:slug/cart" element={<CartPage />} />
      <Route path="/r/:slug/checkout" element={<CheckoutPage />} />
      <Route path="/r/:slug/order/:orderNumber" element={<OrderPage />} />
      <Route path="/r/:slug/reward/:token" element={<RewardPage />} />
      <Route path="/r/:slug/reward/:token/claim" element={<ClaimRewardPage />} />
      <Route path="/r/:slug/me" element={<ProfilePage />} />
      <Route path="/r/:slug/refer" element={<ReferPage />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route element={<RequireAuth />}>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<Overview />} />
          <Route path="orders" element={<Orders />} />
          <Route path="profile" element={<RestaurantProfile />} />
          <Route path="qr" element={<QrCodes />} />
          <Route path="qr/print" element={<QrPrint />} />
          <Route path="offers" element={<Offers />} />
          <Route path="menu" element={<Menu />} />
          <Route path="customers" element={<Customers />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
