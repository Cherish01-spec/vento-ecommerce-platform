import { Link } from 'react-router-dom';
import { ArrowRight, Boxes, MapPin, ShieldCheck, Wallet } from 'vento-frontend/icons';
import { Box, Braces, CodeXml, Database, GitBranch, Globe, Layers, PanelsTopLeft, Route, SquareTerminal } from 'lucide-react';
import emblem from '../assets/vento-icon.svg';
import { CopyButton } from '../components/ui';
import { creator } from '../config/creator';
import './Creator.css';

const { displayName, roleEyebrow, roleTitle, handle, links } = creator;
const symbols = [Database, Route, ShieldCheck, Box, Wallet, Braces];

function Barcode() {
  return (
    <svg className="pass-code" viewBox="0 0 118 26" aria-hidden="true">
      <path stroke="currentColor" strokeDasharray="2 2 1 3 4 2 2 4 1 2 1 2 3 3 1 1 2 2 4 3 1 2 2 3 1 2"
        d="M0 13H118" style={{ strokeWidth: 26 }} />
    </svg>
  );
}

function ChromaWave() {
  return (
    <div className="pass-ribbon" aria-hidden="true">
      <svg viewBox="0 0 800 440" preserveAspectRatio="none">
        <defs>
          <linearGradient id="creator-spectrum">
            <stop stopColor="var(--vento-pink)" stopOpacity="0" />
            <stop offset=".12" stopColor="var(--vento-pink)" />
            <stop offset=".29" stopColor="#9e83fc" />
            <stop offset=".79" stopColor="var(--vento-cyan)" />
            <stop offset=".97" stopColor="var(--vento-lime)" />
            <stop offset="1" stopColor="var(--vento-lime)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#creator-spectrum)" strokeWidth="1.2">
          {Array.from({ length: 32 }, (_, i) => (
            <path key={i} d={`M0 ${310 - i * 4} C134 ${430 - 10 * i} 86 ${-185 + i * 12} 386 ${132 + i * 6}
              S663 ${500 - i * 10} 800 ${48 + i * 5}`} />
          ))}
        </g>
      </svg>
    </div>
  );
}

function FounderPass() {
  return (
    <div className="pass-stage">
      <ChromaWave />
      <div className="creator-pass">
        <div className="pass-top">
          <div className="pass-emblem"><img src={emblem} width="44" height="44" alt="" /></div>
          <Barcode />
        </div>
        <div className="pass-identity">
          <div>
            <strong>{displayName}</strong>
            <span className="pass-handle">{handle}</span>
            <p>{roleTitle}</p>
          </div>
          <div className="pass-portrait">
            <img src={creator.portrait} alt={`${displayName}, Creator of Vento`} width="112" height="112" decoding="async" />
          </div>
        </div>
        <div className="pass-foot">
          <span className="pass-license"><CodeXml size={17} aria-hidden="true" />{creator.passBadge}</span>
          <span className="pass-grooves" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

function Introduction() {
  return (
    <section className="creator-stage" aria-labelledby="creator-title">
      <div className="creator-intro">
        <div className="creator-eyebrow">{roleEyebrow}</div>
        <h1 id="creator-title">Crafted by <br />{displayName}<span>.</span></h1>
        <p className="creator-bio">{creator.bio}</p>
        <div className="creator-actions">
          <a className="action" href={links.github} target="_blank" rel="noopener noreferrer">
            Explore GitHub <ArrowRight size={17} />
          </a>
          <a className="btn-secondary" href={links.portfolio || links.repo} target="_blank" rel="noopener noreferrer">
            {links.portfolio
              ? <><Globe size={16} aria-hidden="true" /> View Portfolio</>
              : <><GitBranch size={16} aria-hidden="true" /> View Source</>}
          </a>
        </div>
        <div className="creator-location"><MapPin size={16} /> {creator.location}</div>
      </div>
      <FounderPass />
    </section>
  );
}

function Blueprint() {
  return (
    <section className="creator-panel creator-blueprint">
      <h2><PanelsTopLeft /> {creator.blueprintTitle}</h2>
      <dl>
        {creator.blueprintItems.map(({ value, label }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>{creator.blueprintFooter}</p>
    </section>
  );
}

export default function Creator() {
  return (
    <main className="creator-page">
      <div className="wrap creator-frame">
        <Introduction />
        <div className="creator-panels">
          <Blueprint />
          <section className="creator-panel">
            <h2><Layers /> Core Architecture</h2>
            <ul className="creator-features">
              {creator.capabilities.map((feature, i) => {
                const Icon = symbols[i] ?? Boxes;
                return <li key={feature}><Icon size={15} />{feature}</li>;
              })}
            </ul>
          </section>
          <section className="creator-panel">
            <h2><SquareTerminal /> Clone Repository</h2>
            <div className="creator-command">
              <code>{links.cloneCommand}</code>
              <CopyButton value={links.cloneCommand} ariaLabel="Copy repository clone command" />
            </div>
          </section>
        </div>
        <Link to="/" className="btn-secondary creator-return">Back to Store <ArrowRight size={17} /></Link>
      </div>
    </main>
  );
}
