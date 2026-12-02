import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { BookingProvider } from './lib/booking-context'
import { useRevealOnScroll } from './hooks/useReveal'
import Header from './components/Header'
import Hero from './components/Hero'
import About from './components/About'
import Barbers from './components/Barbers'
import Gallery from './components/Gallery'
import Booking from './components/Booking'
import Location from './components/Location'
import Footer from './components/Footer'
import WhatsAppFloat from './components/WhatsAppFloat'

const AdminApp = lazy(() => import('./admin/AdminApp'))

function Site() {
  useRevealOnScroll()
  return (
    <BookingProvider>
      <Header />
      <main>
        <Hero />
        <About />
        <Barbers />
        <Gallery />
        <Booking />
        <Location />
      </main>
      <Footer />
      <WhatsAppFloat />
    </BookingProvider>
  )
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<div className="grid min-h-screen place-items-center text-white/40">Carregando…</div>}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="*" element={<Site />} />
    </Routes>
  )
}
