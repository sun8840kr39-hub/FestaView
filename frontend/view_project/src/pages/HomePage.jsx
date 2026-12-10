import HomeHeader from '../components/HomeHeader'
import HomeHero from '../components/HomeHero'
import HomeAnalysisPreview from '../components/HomeAnalysisPreview'
import HomeFeatures from '../components/HomeFeatures'
import HomeFlow from '../components/HomeFlow'
import HomeWorkspaceCta from '../components/HomeWorkspaceCta'
import homeHeroData from '../data/homeHeroData'
import './HomePage.css'

export default function HomePage() {
  return (
    <>
      <HomeHeader />
    <main className="fv-home-page">
      <div className="fv-home-container">
        <HomeHero data={{ ...homeHeroData, primaryLink: { ...homeHeroData.primaryLink, value: '#analysis-preview' } }} />
        <HomeAnalysisPreview />
        <HomeFeatures />
        <HomeFlow />
        <HomeWorkspaceCta />
        <footer className="fv-home-footer" aria-label="하단 안내">
          <nav aria-label="정책 및 문의">
            <button type="button" disabled title="연결 준비 중">이용약관</button>
            <button type="button" disabled title="연결 준비 중">개인정보처리방침</button>
            <button type="button" disabled title="연결 준비 중">문의 안내</button>
          </nav>
        </footer>
      </div>
    </main>
    </>
  )
}





