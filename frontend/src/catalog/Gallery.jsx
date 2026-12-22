import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowLeft, Box, ChevronLeft, ChevronRight, Maximize2, Minus, Plus, RotateCcw, ScanSearch } from 'lucide-react';
import { Modal, Skeleton } from '../components/ui';
import { ProductImage } from './Products';
import { ModelStage } from './ModelStage';

const models = import.meta.glob('../assets/models/*.glb', { eager: true, query: '?url&no-inline', import: 'default' });
const clamp = (n, max, min = 0) => Math.min(max, Math.max(min, n));

function trusted(src) {
  if (typeof src !== 'string' || !src) return false;
  try {
    const url = new URL(src, location.origin);
    return !url.username && !url.password && (url.origin === location.origin ||
      ['https://cdn.dummyjson.com', 'https://fakestoreapi.com'].includes(url.origin));
  } catch { return false; }
}

// Both the lens and the detail panel use CSS pixels, including at browser zoom.
function painted(img) {
  const box = img.getBoundingClientRect();
  const ratio = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const w = img.naturalWidth * ratio, h = img.naturalHeight * ratio;
  return { w, h, x: box.left + (box.width - w) / 2, y: box.top + (box.height - h) / 2 };
}

function useDetail(src, zoom, active) {
  const [detail, setDetail] = useState(null);
  useEffect(() => {
    if (!active || !trusted(zoom) || zoom === src) return;
    let live = true;
    const asset = new Image();
    asset.src = zoom;
    asset.decode().then(() => { if (live) setDetail(asset); }).catch(() => {});
    return () => { live = false; };
  }, [active, src, zoom]);
  return detail;
}

function InspectPhoto({ src, zoom, alt, open, move, active }) {
  const surface = useRef(), photo = useRef(), lens = useRef(), panel = useRef();
  const [status, setStatus] = useState('loading');
  const [intent, setIntent] = useState(false);
  const requested = useRef(false);
  const detail = useDetail(src, zoom, intent);
  const start = useRef(null);

  useLayoutEffect(() => {
    if (!active || status !== 'ready') return;
    const target = surface.current, img = photo.current, rect = lens.current, view = panel.current;
    let point, frame, geometry;
    function hide() {
      cancelAnimationFrame(frame);
      frame = geometry = point = null;
      rect.classList.remove('is-visible');
      view.classList.remove('is-visible');
    }
    function measure() {
      const { w, h, x, y } = painted(img);
      const box = target.getBoundingClientRect();
      const left = box.right + 20;
      const top = Math.max(12, (document.querySelector('#top')?.getBoundingClientRect().bottom ?? 0) + 10);
      // The HD render and display image share a camera. Use one scale for both axes.
      const room = Math.min(700, document.documentElement.clientWidth - left - 18);
      const limit = trusted(zoom) ? Math.min(5, 1920 * 1.2 / w) : clamp(img.naturalWidth / w, 3, 1.6);
      // Expand the selected region by 17.5% on both axes without resizing the panel.
      const scale = clamp(room / (w * .30), limit, Math.min(3, limit)) / 1.175;
      const width = Math.min(room, w * scale);
      const height = Math.min(600, innerHeight - top - 12, h * scale, Math.max(400, box.height));
      if (width < 310 || height < 280) return null;
      Object.assign(view.style, { left: left + 'px', top: clamp(box.top, innerHeight - height - 12, top) + 'px',
        width: width + 'px', height: height + 'px' });
      Object.assign(view.firstChild.style, { width: w * scale + 'px', height: h * scale + 'px' });
      const lw = width / scale, lh = height / scale;
      Object.assign(rect.style, { width: lw + 'px', height: lh + 'px' });
      return { w, h, x, y, lw, lh, box, scale };
    }
    function draw() {
      frame = null;
      geometry ??= measure();
      if (!geometry) return hide();
      const { w, h, x, y, lw, lh, box, scale } = geometry;
      const u = point.clientX - x, v = point.clientY - y;
      if (u < 0 || v < 0 || u > w || v > h) return hide();
      if (!requested.current) { requested.current = true; setIntent(true); }
      const dx = clamp(u - lw / 2, w - lw), dy = clamp(v - lh / 2, h - lh);
      rect.style.transform = 'translate3d(' + (x - box.left + dx) + 'px,' + (y - box.top + dy) + 'px,0)';
      view.firstChild.style.transform = 'translate3d(' + -dx * scale + 'px,' + -dy * scale + 'px,0)';
      if (!rect.classList.contains('is-visible')) {
        rect.classList.add('is-visible');
        view.classList.add('is-visible');
      }
    }
    function track(e) {
      if (e.pointerType !== 'mouse' || e.buttons) return;
      point = e;
      frame ??= requestAnimationFrame(draw);
    }
    function resize() {
      geometry = null;
      if (point) frame ??= requestAnimationFrame(draw);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(target);
    observer.observe(img);
    target.addEventListener('pointerenter', track);
    target.addEventListener('pointermove', track);
    target.addEventListener('pointerleave', hide);
    target.addEventListener('pointercancel', hide);
    target.addEventListener('pointerdown', hide);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', resize);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      observer.disconnect();
      target.removeEventListener('pointerenter', track);
      target.removeEventListener('pointermove', track);
      target.removeEventListener('pointerleave', hide);
      target.removeEventListener('pointercancel', hide);
      target.removeEventListener('pointerdown', hide);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', hide);
    };
  }, [active, status, zoom]);

  // Upgrade the already visible preview without changing its crop mid-gesture.
  useEffect(() => {
    const preview = panel.current?.firstChild;
    const img = photo.current;
    if (detail && preview && img && detail.naturalWidth > img.naturalWidth &&
      Math.abs(detail.naturalWidth / detail.naturalHeight - img.naturalWidth / img.naturalHeight) < .01) {
      preview.src = detail.src;
    }
  }, [detail]);

  if (!src || status === 'error') return <span>Image unavailable</span>;
  return <>
    <button className="inspect-photo" aria-label="Open fullscreen photo" ref={surface}
      onPointerDown={e => { start.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; }}
      onPointerCancel={() => { start.current = null; }}
      onPointerUp={e => {
        if (!start.current) return;
        const dx = e.clientX - start.current.x, dy = e.clientY - start.current.y;
        start.current.swiped = Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4);
        if (start.current.swiped) move(dx > 0 ? -1 : 1);
        else if (e.pointerType === 'touch' && Math.hypot(dx, dy) < 10) {
          e.currentTarget.focus({ preventScroll: true });
          open(e);
        }
      }}
      onClick={e => { if (!e.detail || !start.current?.swiped) open(e); }}>
      {status === 'loading' && <Skeleton height="100%" />}
      <img ref={photo} src={src} alt={alt} draggable="false" onLoad={() => setStatus('ready')}
        onError={() => setStatus('error')} />
      <span className="inspect-lens" ref={lens} />
    </button>
    {createPortal(<div className="inspect-preview" ref={panel} aria-hidden="true">
      <img src={src} alt="" />
    </div>, document.body)}
  </>;
}

function FullPhoto({ src, alt, zoom, move, tap }) {
  const area = useRef(), img = useRef(), controls = useRef({});
  const detail = useDetail(src, zoom, true);
  const [level, setLevel] = useState(1);
  const [maximum, setMaximum] = useState(1);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    if (failed) return;
    const stage = area.current, photo = img.current;
    const points = new Map();
    let z = 1, x = 0, y = 0, w, h, limit, box, origin, lastTap = tap, multi, pendingTap;
    function position(dx, dy) {
      x = clamp(dx, Math.max(0, (w * z - box.width) / 2), -Math.max(0, (w * z - box.width) / 2));
      y = clamp(dy, Math.max(0, (h * z - box.height) / 2), -Math.max(0, (h * z - box.height) / 2));
      photo.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + z + ')';
    }
    function change(value, cx = 0, cy = 0) {
      if (!w) return;
      const next = clamp(value, limit, 1), ratio = next / z;
      z = next;
      position(cx + (x - cx) * ratio, cy + (y - cy) * ratio);
      setLevel(z);
    }
    function measure() {
      if (!photo.naturalWidth) return;
      box = stage.getBoundingClientRect();
      const ratio = Math.min(box.width / photo.naturalWidth, box.height / photo.naturalHeight);
      w = photo.naturalWidth * ratio;
      h = photo.naturalHeight * ratio;
      limit = clamp(1 / ratio, 5, 1.6);
      setMaximum(limit);
      change(pendingTap ? 2.5 : z);
      pendingTap = false;
    }
    const distance = ([a,b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    function down(e) {
      if (e.button !== 0) return;
      stage.setPointerCapture(e.pointerId);
      if (!points.size) { origin = e; multi = false; }
      points.set(e.pointerId, e);
      if (points.size > 1) multi = true;
    }
    function drag(e) {
      const old = points.get(e.pointerId);
      if (!old || !w) return;
      const prev = [...points.values()];
      points.set(e.pointerId, e);
      if (points.size === 2) {
        const [a,b] = points.values();
        change(z * distance([a,b]) / Math.max(1, distance(prev)),
          (a.clientX + b.clientX - box.width) / 2 - box.left,
          (a.clientY + b.clientY - box.height) / 2 - box.top);
      }
      if (z > 1) position(x + (e.clientX - old.clientX) / points.size, y + (e.clientY - old.clientY) / points.size);
    }
    function up(e) {
      if (!points.delete(e.pointerId) || multi || e.type === 'pointercancel') return;
      const dx = e.clientX - origin.clientX, dy = e.clientY - origin.clientY;
      if (z === 1 && Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.4)) return move(dx > 0 ? -1 : 1);
      if (distance([e,origin]) > 10) return;
      if (lastTap && e.timeStamp - lastTap.timeStamp < 360 && distance([lastTap,e]) < 42) {
        if (!w) pendingTap = true;
        else change(z > 1 ? 1 : Math.min(limit, 2.5), e.clientX - box.left - box.width/2, e.clientY - box.top - box.height/2);
        lastTap = null;
      } else lastTap = e;
    }
    controls.current = {
      zoom: step => change(step ? z * 1.4 ** step : 1),
      pan: (dx, dy) => {
        if (z > 1) position(x - dx * 60, y - dy * 60);
        else if (dx) move(dx);
      },
    };
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    photo.addEventListener('load', measure);
    measure();
    stage.onpointerdown = down;
    stage.onpointermove = drag;
    stage.onpointerup = stage.onpointercancel = up;
    return () => {
      observer.disconnect();
      photo.removeEventListener('load', measure);
      stage.onpointerdown = stage.onpointermove = stage.onpointerup = stage.onpointercancel = null;
    };
  }, [failed, move, tap]);

  useEffect(() => {
    if (failed) return;
    function keys(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { zoom, pan } = controls.current;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') pan(e.key === 'ArrowLeft' ? -1 : 1, 0);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') pan(0, e.key === 'ArrowUp' ? -1 : 1);
      else if (['+', '=', '-', '0'].includes(e.key)) zoom(e.key === '-' ? -1 : e.key === '0' ? 0 : 1);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, [failed]);

  if (failed) return <span>Image unavailable</span>;
  return <>
    <div className="photo-pan" ref={area}>
      <img ref={img} src={detail?.src || src} alt={alt} draggable="false" onError={() => setFailed(true)} />
    </div>
    <div className="media-tools">
      <button className="round" aria-label="Zoom out" disabled={level === 1} onClick={() => controls.current.zoom(-1)}><Minus /></button>
      <output>{Math.round(level * 100)}%</output>
      <button className="round" aria-label="Zoom in" disabled={level >= maximum} onClick={() => controls.current.zoom(1)}><Plus /></button>
      <button className="round" aria-label="Reset zoom" onClick={() => controls.current.zoom(0)}><RotateCcw /></button>
    </div>
  </>;
}

export function Gallery({ variant, title, slug, backTo = '/catalog', backState, mobileTopActions = null, children }) {
  const images = variant.images ?? [];
  const [index, setIndex] = useState(0);
  const gallery = useRef();
  const swipeTrack = useRef();
  const mobileThumbRefs = useRef([]);
  const swipeFrame = useRef(null);
  const syncingSwipe = useRef(false);
  const trigger = useRef();
  const [full, setFull] = useState(null);
  const [mode, setMode] = useState('photos');

  useLayoutEffect(() => {
    setIndex(0);
    if (swipeTrack.current) swipeTrack.current.scrollLeft = 0;
  }, [variant.sku]);

  useEffect(() => () => cancelAnimationFrame(swipeFrame.current), []);

  useEffect(() => {
    const activeThumb = mobileThumbRefs.current[index];
    if (activeThumb?.scrollIntoView) {
      activeThumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [index]);

  const frames = variant.spinFrames;
  const spin = Array.isArray(frames) && frames.length >= 8 && frames.every(trusted) && new Set(frames).size === frames.length;
  const key = variant.modelKey ?? slug;
  const model = models['../assets/models/' + key + '.glb'];
  const move = useCallback(step => {
    if (images.length) setIndex(i => (i + step + images.length) % images.length);
  }, [images.length]);
  const props = { src: images[index], alt: title + ', view ' + (index + 1), zoom: variant.zoomImages?.[index], move };
  const arrows = images.length > 1 && <>
    <button className="round previous" aria-label="Previous image" onClick={() => move(-1)}><ChevronLeft /></button>
    <button className="round next" aria-label="Next image" onClick={() => move(1)}><ChevronRight /></button>
  </>;
  const thumbs = images.length > 1 && <div className="thumbnails" onKeyDown={e => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (index + step + images.length) % images.length;
    setIndex(next);
    e.currentTarget.children[next].focus();
  }}>
    {images.map((src, i) => <button key={i} aria-label={'View image ' + (i+1)} aria-pressed={index === i}
      onClick={() => setIndex(i)}><ProductImage src={src.startsWith('/media/') ? src.replace('.webp', '-t.webp') : src} /></button>)}
  </div>;
  function open(e) {
    trigger.current = e.currentTarget;
    setFull({ timeStamp: e.timeStamp, clientX: e.clientX, clientY: e.clientY });
  }
  function onSwipeScroll() {
    const track = swipeTrack.current;
    if (!track || syncingSwipe.current) return;
    cancelAnimationFrame(swipeFrame.current);
    swipeFrame.current = requestAnimationFrame(() => {
      const width = track.clientWidth;
      if (!width) return;
      const next = Math.max(0, Math.min(images.length - 1, Math.round(track.scrollLeft / width)));
      setIndex(cur => (cur === next ? cur : next));
    });
  }
  function selectSlide(next) {
    if (!images.length) return;
    const bounded = (next + images.length) % images.length;
    setIndex(bounded);
    const track = swipeTrack.current;
    if (track && track.clientWidth) {
      syncingSwipe.current = true;
      track.scrollTo({ left: bounded * track.clientWidth, behavior: 'smooth' });
      setTimeout(() => { syncingSwipe.current = false; }, 280);
    }
  }
  useLayoutEffect(() => {
    if (full || !trigger.current) return;
    // Changing photos replaces the keyed inspection surface behind the dialog.
    const target = trigger.current.isConnected ? trigger.current : gallery.current.querySelector('.inspect-photo, .zoom');
    target?.focus({ preventScroll: true });
    trigger.current = null;
  }, [full]);
  return <section ref={gallery} className="gallery" aria-label="Product gallery">
    <div className="gallery-mobile-topbar">
      <Link className="gallery-mobile-back" to={backTo} state={backState} aria-label="Back to catalog">
        <ArrowLeft size={16} /> <span>Back</span>
      </Link>
      {mobileTopActions && <div className="gallery-mobile-actions">{mobileTopActions}</div>}
    </div>

    <div className="gallery-stage">
      <div className="gallery-desktop-stage">
        <InspectPhoto key={variant.sku + index} {...props} open={open} active={!full && mode === 'photos'} />
        {arrows}
        {images.length > 1 && <span className="angle-count angle-count-desktop">{index + 1} / {images.length}</span>}
      </div>

      <div ref={swipeTrack} className="gallery-swipe-track" onScroll={onSwipeScroll} aria-label="Swipe product images">
        {images.length > 0 ? images.map((src, i) => (
          <button key={variant.sku + '-' + i} type="button" className="gallery-swipe-slide"
            aria-label={`${title}, image ${i + 1} of ${images.length}. Tap to enlarge`}
            onClick={e => { setIndex(i); open(e); }}>
            <ProductImage src={src} alt={`${title}, view ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} />
          </button>
        )) : (
          <div className="gallery-swipe-slide"><span>Image unavailable</span></div>
        )}
      </div>

      {images.length > 1 && (
        <>
          <button type="button" className="gallery-swipe-chevron prev" aria-label="Previous image"
            onClick={() => selectSlide(index - 1)}><ChevronLeft size={16} /></button>
          <button type="button" className="gallery-swipe-chevron next" aria-label="Next image"
            onClick={() => selectSlide(index + 1)}><ChevronRight size={16} /></button>
          <span className="gallery-mobile-counter" aria-live="polite">{index + 1} / {images.length}</span>
        </>
      )}
    </div>

    <div className="gallery-mobile-strip">
      <div className="gallery-mobile-thumbs" role="tablist" aria-label="Product photos">
        {images.map((src, i) => (
          <button key={variant.sku + '-thumb-' + i} type="button" role="tab"
            ref={el => { mobileThumbRefs.current[i] = el; }}
            aria-selected={index === i}
            aria-pressed={index === i}
            aria-label={`View photo ${i + 1}`}
            onClick={() => selectSlide(i)}>
            <ProductImage src={src.startsWith('/media/') ? src.replace('.webp', '-t.webp') : src} alt="" />
          </button>
        ))}
      </div>
      {(model || props.src) && (
        <div className="gallery-mobile-utils">
          {model && (
            <button type="button" className="gallery-mobile-3d-btn" aria-pressed={mode === 'model'}
              onClick={() => setMode('model')} aria-label="View in 3D">
              <Box size={15} /><span>3D</span>
            </button>
          )}
          {props.src && (
            <button type="button" className="gallery-mobile-expand-btn" aria-label="Enlarge image" onClick={open}>
              <Maximize2 size={15} />
            </button>
          )}
        </div>
      )}
    </div>

    {thumbs}
    <div className="media-actions">
      {model && <button className="btn-secondary" aria-pressed={mode === 'model'} onClick={() => setMode('model')}><Box size={19} />View in 3D</button>}
      {props.src && <button className="round zoom" aria-label="Enlarge image" title="Fullscreen" onClick={open}><Maximize2 /></button>}
      {spin && <button className="btn-secondary" onClick={() => setMode('spin')}>360° View</button>}
      {props.src && <span><ScanSearch size={16} /><span className="hover-note">Hover to zoom · </span>Open for detail</span>}
    </div>
    {full && <Modal title={title} onClose={() => setFull(null)}>
      <div className="photo-inspection">
        <FullPhoto key={index} {...props} tap={full} />
        {arrows}
        <div className="photo-strip">{thumbs}<span aria-live="polite">{index + 1} / {images.length}</span></div>
      </div>
    </Modal>}
    {mode !== 'photos' && <Modal title={title} onClose={() => setMode('photos')}>
      <ModelStage model={mode === 'model' ? model : null} frames={frames} poster={props.src} title={title} finish={variant.finishHex}
        close={() => setMode('photos')}>{children}</ModelStage>
    </Modal>}
  </section>;
}

