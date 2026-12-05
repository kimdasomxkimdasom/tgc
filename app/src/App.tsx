import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import ProgramListPage from './pages/ProgramListPage'
import ProgramDetailPage from './pages/ProgramDetailPage'
import Timetable from './pages/Timetable'
import PartnerListPage from './pages/PartnerListPage'
import PartnerDetailPage from './pages/PartnerDetailPage'
import SiteMap from './pages/SiteMap'
import More from './pages/More'
import NoticeListPage from './pages/NoticeListPage'
import NoticeDetailPage from './pages/NoticeDetailPage'
import FaqPage from './pages/FaqPage'

// 3D 라이브러리(three.js)가 커서 온라인 캠프에 들어갈 때만 내려받음
const Camp = lazy(() => import('./pages/Camp'))

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="program" element={<Navigate to="/program/lineup" replace />} />
        <Route path="program/:category" element={<ProgramListPage />} />
        <Route path="program/:category/:id" element={<ProgramDetailPage />} />
        <Route path="timetable" element={<Timetable />} />
        <Route path="partners" element={<Navigate to="/partners/fnb" replace />} />
        <Route path="partners/:category" element={<PartnerListPage />} />
        <Route path="partners/:category/:id" element={<PartnerDetailPage />} />
        {/* 예전 주소 */}
        <Route path="lineup" element={<Navigate to="/program/lineup" replace />} />
        <Route path="food" element={<Navigate to="/partners/fnb" replace />} />
        <Route path="map" element={<SiteMap />} />
        <Route
          path="camp"
          element={
            <Suspense fallback={<p className="grid h-dvh place-items-center bg-ink text-sm text-paper/70">해변으로 가는 중…</p>}>
              <Camp />
            </Suspense>
          }
        />
        <Route path="more" element={<More />} />
        {/* /more 아래에 두어서 하단 탭의 '더보기'가 계속 선택된 상태로 보이게 */}
        <Route path="more/notice" element={<NoticeListPage />} />
        <Route path="more/notice/:id" element={<NoticeDetailPage />} />
        <Route path="more/faq" element={<FaqPage />} />
      </Route>
    </Routes>
  )
}
