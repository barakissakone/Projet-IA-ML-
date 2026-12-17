import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { AboutPage } from './pages/AboutPage'
import { CreditsPage } from './pages/CreditsPage'
import { EstimationPage } from './pages/EstimationPage'
import { HomePage } from './pages/HomePage'
import { MarketPage } from './pages/MarketPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PerformancePage } from './pages/PerformancePage'
import { useEstimation } from './useEstimation'

export function App() {
  const estimation = useEstimation()

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout onZoneSelect={(zone) => estimation.update({ zone })} />}>
          <Route index element={<HomePage {...estimation} />} />
          <Route path="estimation" element={<EstimationPage {...estimation} />} />
          <Route path="marche" element={<MarketPage />} />
          <Route path="performances" element={<PerformancePage />} />
          <Route path="a-propos" element={<AboutPage />} />
          <Route path="credits" element={<CreditsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
