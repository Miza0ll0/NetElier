import { Boxes, Lightbulb, RotateCcw, Terminal } from 'lucide-react';
import Workbench from '../components/Workbench';
import {
  SANDBOX_ADDRESSES,
  SANDBOX_VIEWBOX,
  sandboxInitial,
} from '../data/labs';

function SandboxSidebar({ reset }: { reset: () => void }) {
  const handleReset = () => {
    if (window.confirm('Réinitialiser le bac à sable ? Toutes vos modifications seront perdues.')) {
      reset();
    }
  };

  return (
    <div className="mission-content sandbox-sidebar">
      <div className="mission-topline">
        <span className="eyebrow">Simulateur libre</span>
        <button type="button" className="reset-button" onClick={handleReset}>
          <RotateCcw size={13} />
          Réinitialiser
        </button>
      </div>

      <h1 className="mission-title">Bac à sable réseau</h1>
      <p className="mission-brief">
        Un réseau d'entreprise fonctionnel tient dans cet onglet : trois postes, un commutateur,
        deux routeurs et une liaison WAN. Rien à valider ici — modifiez, testez, cassez, réparez.
      </p>

      <div className="sandbox-ok">
        <span className="sandbox-ok-icon">
          <Boxes size={17} />
        </span>
        <div>
          <strong>Tout fonctionne au départ.</strong>
          <span>
            PC-A, PC-B et PC-C se joignent dans les deux sens. Testez-le avec le bouton Ping de la
            topologie.
          </span>
        </div>
      </div>

      <details className="mission-accordion" open>
        <summary>
          Plan d'adressage
          <span>{SANDBOX_ADDRESSES.length}</span>
        </summary>
        <div className="address-list">
          {SANDBOX_ADDRESSES.map((address, index) => (
            <div className="address-item" key={`${address.device}-${address.iface}-${index}`}>
              <div className="address-main">
                <strong>{address.device}</strong>
                <span className="mono-chip">{address.iface}</span>
              </div>
              <div className="address-sub">
                <span className="mono">{address.ip}</span>
                {address.vlan && <span className="address-vlan">{address.vlan}</span>}
              </div>
            </div>
          ))}
        </div>
      </details>

      <section className="mission-section">
        <div className="section-heading-row">
          <h2>
            <Lightbulb size={15} />
            Idées pour expérimenter
          </h2>
        </div>
        <ul className="experiment-list">
          <li>
            <strong>Perdez la réponse.</strong>
            <span>
              Sur R2 : <code>no ip route 192.168.10.0 255.255.255.0</code>, puis testez un ping de
              PC-A vers PC-C. La requête passe, le retour se perd.
            </span>
          </li>
          <li>
            <strong>Isolez PC-B.</strong>
            <span>
              Sur SW1 : créez le VLAN 20, puis dans Fa0/2 tapez{' '}
              <code>switchport access vlan 20</code>. PC-B garde son IP mais ne joint plus PC-A.
            </span>
          </li>
          <li>
            <strong>Coupez le LAN B.</strong>
            <span>
              Sur R1 : <code>no ip route 192.168.20.0 255.255.255.0</code>, puis vérifiez avec{' '}
              <code>show ip route</code>. Le ping PC-A → PC-C échoue dès le premier routeur.
            </span>
          </li>
        </ul>
      </section>

      <section className="mission-section">
        <div className="section-heading-row">
          <h2>
            <Terminal size={15} />
            Commandes utiles
          </h2>
        </div>
        <div className="cmd-cheatsheet">
          <code>show vlan brief</code>
          <code>show ip route</code>
          <code>show interfaces status</code>
          <code>show ip interface brief</code>
          <code>show running-config</code>
          <code>help</code>
        </div>
        <p className="sandbox-note">
          Chaque équipement garde sa propre session : cliquez sur un nœud ou sur un onglet du
          terminal pour changer de console.
        </p>
      </section>
    </div>
  );
}

export default function Sandbox() {
  return (
    <div className="lab-page sandbox-page">
      <Workbench
        initialState={sandboxInitial}
        viewBox={SANDBOX_VIEWBOX}
        defaultDeviceId="SW1"
        storageKey="sandbox"
        sidebar={({ reset }) => <SandboxSidebar reset={reset} />}
      />
    </div>
  );
}
