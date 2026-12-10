import { Link } from 'react-router-dom';
import { TOOLS } from '../modules';
import { PageHead } from '../ui/ui';

export default function Tools() {
  const groups = [...new Set(TOOLS.map((t) => t.group))];
  return (
    <div className="page">
      <PageHead title="Ferramentas" back="/" sub="Todos os módulos do GC LIFE OS." />
      {groups.map((g) => (
        <section key={g} className="section">
          <div className="section-h"><h3 className="muted">{g}</h3></div>
          <div className="tool-grid">
            {TOOLS.filter((t) => t.group === g).map((t) => (
              <Link key={t.path} to={t.path} className="tool">
                <span className="ico ico-accent"><t.icon size={17} /></span>
                <span><span className="t" style={{ display: 'block' }}>{t.label}</span><span className="s">{t.desc}</span></span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
