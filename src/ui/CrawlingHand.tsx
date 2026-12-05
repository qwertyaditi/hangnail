/**
 * CrawlingHand (task 13.2): a small 2D stand-in for the hand's `crawl` clip,
 * used by the 404 and empty-cart states where there is no live 3D hand to drive
 * (the 404 may render before/without the Canvas, the empty cart sits in a DOM
 * panel). It is a pale severed hand that drags itself along on its fingertips.
 *
 * Kept deliberately simple and non-gory (project rule): a palm with a stitched
 * wrist and four tapping fingers. The crawl animation is disabled under reduced
 * motion by the caller passing `animate={false}`.
 */

const SKIN = '#b9bcbf';
const SKIN_DARK = '#8e9195';
const STITCH = '#2b1f1a';

export interface CrawlingHandProps {
  /** Pixel size of the hand graphic. */
  size?: number;
  /** Whether the crawl animation plays (off under reduced motion). */
  animate?: boolean;
}

export default function CrawlingHand({ size = 96, animate = true }: CrawlingHandProps): JSX.Element {
  return (
    <div
      aria-hidden
      className={animate ? 'hangnail-crawl hangnail-crawl--active' : 'hangnail-crawl'}
      style={{ width: size, height: size * 0.8, position: 'relative' }}
    >
      <style>{css}</style>
      {/* palm + stitched wrist */}
      <div className="hangnail-crawl__palm" />
      {/* four fingers reaching forward, tapping in sequence */}
      <div className="hangnail-crawl__fingers">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="hangnail-crawl__finger"
            style={{ animationDelay: `${i * 0.1}s` }}
          />
        ))}
      </div>
    </div>
  );
}

const css = `
  .hangnail-crawl { display: inline-block; }
  .hangnail-crawl--active { animation: hangnail-crawl-drag 2.2s infinite ease-in-out; }
  @keyframes hangnail-crawl-drag {
    0%, 100% { transform: translateX(0); }
    50% { transform: translateX(10px); }
  }
  .hangnail-crawl__palm {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 55%;
    height: 60%;
    border-radius: 40% 30% 20% 40%;
    background: radial-gradient(circle at 40% 35%, ${SKIN} 0%, ${SKIN_DARK} 100%);
    box-shadow: inset 0 0 0 2px rgba(0,0,0,0.12);
    border-left: 3px dashed ${STITCH};
  }
  .hangnail-crawl__fingers {
    position: absolute;
    right: 0;
    bottom: 10%;
    display: flex;
    gap: 3px;
    align-items: flex-end;
  }
  .hangnail-crawl__finger {
    width: 9px;
    height: 34px;
    border-radius: 6px 6px 3px 3px;
    background: linear-gradient(${SKIN}, ${SKIN_DARK});
    transform-origin: bottom center;
  }
  .hangnail-crawl--active .hangnail-crawl__finger {
    animation: hangnail-crawl-tap 0.7s infinite ease-in-out;
  }
  @keyframes hangnail-crawl-tap {
    0%, 100% { transform: translateY(0) rotate(0); }
    45% { transform: translateY(-7px) rotate(-8deg); }
  }
`;
