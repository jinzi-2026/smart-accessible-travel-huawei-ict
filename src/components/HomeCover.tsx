import { sceneryCover } from '../app/sceneryCover'

export function HomeCover() {
  return <div className="home-cover" aria-hidden="true">
    <picture className="home-cover-scene">
      <source srcSet={sceneryCover.webp} type="image/webp" />
      <img src={sceneryCover.jpeg} alt="" decoding="async" />
    </picture>
  </div>
}
