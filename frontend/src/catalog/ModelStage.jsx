import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { ProductImage } from './Products';

const orbit = '24deg 70deg auto';

function Model({ url, title, retry, finish }) {
  const host = useRef(), viewer = useRef();
  const [status, setStatus] = useState('loading');
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState(true);
  const [auto, setAuto] = useState(false);
  const ready = status === 'ready';

  useEffect(() => {
    if (!ready || !/^#[0-9a-f]{6}$/i.test(finish)) return;
    const material = viewer.current.model.materials.find(item => item.name === 'Finish');
    material?.pbrMetallicRoughness.setBaseColorFactor(finish);
  }, [ready, finish]);

  useEffect(() => {
    const container = host.current;
    let disposed = false;
    const timer = setTimeout(() => fail('timeout'), 25000);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    function stop() {
      if (viewer.current) viewer.current.autoRotate = false;
      setAuto(false);
      setHint(false);
    }
    function fail(reason) {
      if (disposed) return;
      disposed = true;
      clearTimeout(timer);
      viewer.current?.remove();
      setStatus(reason);
    }
    async function init() {
      if (!window.WebGL2RenderingContext) return fail('unsupported');
      const { ModelViewerElement } = await import('@google/model-viewer');
      if (disposed) return;
      ModelViewerElement.modelCacheSize = 1;
      const el = document.createElement('model-viewer');
      viewer.current = el;
      el.alt = title + ' — illustrative 3D model';
      el.setAttribute('camera-controls', '');
      el.setAttribute('touch-action', 'none');
      el.setAttribute('interaction-prompt', 'none');
      el.setAttribute('camera-orbit', orbit);
      el.setAttribute('shadow-intensity', '.8');
      el.setAttribute('shadow-softness', '.85');
      el.setAttribute('environment-image', 'neutral');
      el.setAttribute('exposure', '1.05');
      el.setAttribute('min-field-of-view', '12deg');
      el.setAttribute('max-field-of-view', '38deg');
      el.setAttribute('auto-rotate-delay', '0');
      el.setAttribute('rotation-per-second', '18deg');
      el.setAttribute('loading', 'eager');
      el.addEventListener('load', () => {
        if (disposed) return;
        clearTimeout(timer);
        setStatus('ready');
      });
      el.addEventListener('error', () => fail('error'));
      el.addEventListener('progress', e => setProgress(Math.round(e.detail.totalProgress * 100)));
      for (const type of ['pointerdown', 'wheel', 'keydown']) el.addEventListener(type, stop);
      container.append(el);
      el.src = url;
    }
    init().catch(() => fail('error'));
    motion.addEventListener('change', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      disposed = true;
      clearTimeout(timer);
      motion.removeEventListener('change', stop);
      document.removeEventListener('visibilitychange', stop);
      viewer.current?.remove();
    };
  }, [url, title]);

  function adjust(fn) {
    const el = viewer.current;
    setHint(false);
    el.autoRotate = false;
    setAuto(false);
    fn(el);
  }
  function reset(el) {
    el.resetTurntableRotation();
    el.cameraTarget = 'auto auto auto';
    el.cameraOrbit = orbit;
    el.fieldOfView = 'auto';
    el.jumpCameraToGoal();
  }
  function rotate(direction) {
    adjust(el => {
      const { theta, phi, radius } = el.getCameraOrbit();
      el.cameraOrbit = (theta + direction * Math.PI / 6) + 'rad ' + phi + 'rad ' + radius + 'm';
    });
  }

  return <>
    <div ref={host} className={'model-host ' + status} />
    {status === 'loading' ? <div className="media-message" role="status">Preparing your 3D view… {progress > 0 && progress + '%'}</div>
      : !ready ? <div className="media-message" role="alert">
        {status === 'unsupported' ? '3D viewing isn’t available on this device.' : 'We couldn’t load the 3D view. You can still explore the product photos.'}
        <button className="btn-secondary" onClick={retry}>Retry</button>
      </div> : <>
        {hint && <span className="model-hint">Drag to rotate · {matchMedia('(pointer: coarse)').matches ? 'Pinch' : 'Scroll'} to zoom</span>}
        <div className="media-tools">
          <button className="round" aria-label="Rotate left" onClick={() => rotate(-1)}><ChevronLeft /></button>
          <button className="round" aria-label="Rotate right" onClick={() => rotate(1)}><ChevronRight /></button>
          <button className="round" aria-label="Zoom out" onClick={() => adjust(el => el.zoom(-3))}><Minus /></button>
          <button className="round" aria-label="Zoom in" onClick={() => adjust(el => el.zoom(3))}><Plus /></button>
          <button className="round" aria-label="Reset view" onClick={() => adjust(reset)}><RotateCcw /></button>
          <button className="round" aria-label={auto ? 'Pause rotation' : 'Auto rotate'} aria-pressed={auto}
            onClick={() => { viewer.current.autoRotate = !auto; setAuto(!auto); setHint(false); }}>
            {auto ? <Pause /> : <Play />}
          </button>
        </div>
      </>}
  </>;
}

function Spin({ frames }) {
  const [index, setIndex] = useState(0);
  const drag = useRef(null);
  const wrap = i => (i % frames.length + frames.length) % frames.length;
  useEffect(() => {
    for (const offset of [-1, 1]) new Image().src = frames[wrap(index + offset)];
  }, [index, frames]);
  return <>
    <div className="spin-stage" onPointerDown={e => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { index, x: e.clientX };
    }} onPointerMove={e => {
      if (drag.current) setIndex(wrap(drag.current.index + Math.round((e.clientX - drag.current.x) / 14)));
    }} onLostPointerCapture={() => { drag.current = null; }}>
      <ProductImage src={frames[index]} alt={'360° view, frame ' + (index + 1)} loading="eager" />
    </div>
    <div className="media-tools">
      <button className="round" aria-label="Previous frame" onClick={() => setIndex(wrap(index - 1))}><ChevronLeft /></button>
      <output>{index + 1} / {frames.length}</output>
      <button className="round" aria-label="Next frame" onClick={() => setIndex(wrap(index + 1))}><ChevronRight /></button>
      <button className="round" aria-label="Reset view" onClick={() => setIndex(0)}><RotateCcw /></button>
    </div>
  </>;
}

export function ModelStage({ model, frames, poster, title, close, finish, children }) {
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  return <section className={'model-stage' + (expanded ? ' expanded' : '')}>
    {model ? <>
      <ProductImage src={poster} alt={title} loading="eager" />
      <Model finish={finish} key={attempt} url={attempt ? model + '?retry=' + attempt : model} title={title} retry={() => setAttempt(x => x+1)} />
    </> : <Spin frames={frames} />}
    {model && children}
    <div className="model-header">
      <button className="btn-secondary" onClick={close}>View photos</button>
      {model && <small>Illustrative 3D</small>}
      <button className="round" aria-label={expanded ? 'Restore size' : 'Fullscreen'} onClick={() => setExpanded(!expanded)}>
        {expanded ? <Minimize2 /> : <Maximize2 />}
      </button>
    </div>
  </section>;
}
