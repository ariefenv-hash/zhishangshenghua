/** 首页 — React 管宿主, buildHomeCat 管 SVG 内部构件 */
import { useEffect, useRef } from 'react';
import { buildHomeCat } from '../game/homeCat';

interface Props {
  active: boolean;
  totalStars: number;
  onChallenge: () => void;
  onFree: () => void;
}

export function HomeScreen({ active, totalStars, onChallenge, onFree }: Props) {
  const catRef = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = catRef.current;
    if (!svg) return;
    svg.replaceChildren();
    buildHomeCat(svg);
  }, []);

  return (
    <section className={'screen' + (active ? ' active' : '')} id="screen-home" data-screen="home">
      <div className="home-inner paper-card">
        <span className="tape red tilt-l" />
        <span className="tape tilt-r" />
        <span className="seal-stamp"><span>纸上几何</span></span>
        <p className="home-kicker">一 剪 一 拼 · 纸 上 生 花</p>
        <h1 className="home-title">纸上几何</h1>
        <p className="home-sub">七巧板创意拼图</p>
        <div className="home-cat" id="homeCat" aria-hidden="true">
          <svg ref={catRef} />
        </div>
        <div className="home-stars" id="homeStars">★ {totalStars}</div>
        <div className="home-btns">
          <button className="paper-btn primary" id="btnChallenge" onClick={onChallenge}>挑战模式</button>
          <button className="paper-btn" id="btnFree" onClick={onFree}>自由创作</button>
        </div>
        <p className="home-foot">拖动纸片 · 轻点旋转 · 靠近剪影自动吸附</p>
      </div>
    </section>
  );
}
