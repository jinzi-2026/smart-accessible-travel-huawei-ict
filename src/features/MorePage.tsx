import type { ReactNode } from 'react';
import { copyDictionary as c } from '../app/copyDictionary';
import { PageHeader } from '../components/UI';

export function MorePage({ onBack, children, links }: {
    onBack: () => void; children: ReactNode; links: { label: string; open: () => void }[];
}) {
    return <section className="screen">
        <PageHeader title={c.verdictHomeMore} onBack={onBack}/>
        <ul className="nm-list-card">{links.map(link => <li key={link.label}>
            <button className="nm-list-row" type="button" onClick={link.open}><span className="nm-row-copy"><strong>{link.label}</strong></span></button>
        </li>)}</ul>
        <details className="travel-task-summary">
            <summary>{c.verdictMoreHuawei}</summary>
            <p>{c.verdictMoreHuaweiDetail}</p>
        </details>
        {children}
    </section>;
}
