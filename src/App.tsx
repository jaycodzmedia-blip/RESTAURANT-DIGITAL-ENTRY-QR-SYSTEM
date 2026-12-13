import { Route, Routes } from 'react-router-dom'
import { RequireAuth } from './components/RequireAuth'
import HomeRedirect from './pages/HomeRedirect'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import RestaurantLanding from './pages/public/RestaurantLanding'
import DashboardLayout from './pages/dashboard/DashboardLayout'
import Overview from './pages/dashboard/Overview'
import RestaurantProfile from './pages/dashboard/RestaurantProfile'
import QrCodes from './pages/dashboard/QrCodes'
import QrPrint from './pages/dashboard/QrPrint'
import Offers from './pages/dashboard/Offers'
import Customers from './pages/dashboard/Customers'
import Menu from './pages/dashboard/Menu'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/r/:slug" element={<RestaurantLanding />} />
      <Route path="/r/:slug/t/:code" element={<RestaurantLanding />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route element={<RequireAuth />}>
        <Route path="/dashboard" element={<DashboardLayout />}>
          <Route index element={<Overview />} />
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
