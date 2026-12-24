import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Folder,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ParcoursMission } from '../../data/parcours/types';

interface AdSimulatorProps {
  mission: ParcoursMission;
  onDoneChecks: (ids: string[]) => void;
  onReset: () => void;
}

type AdForm = 'ou' | 'user' | 'group' | 'member' | 'gpo';

interface AdUser {
  name: string;
  ou: string;
}

interface AdGroup {
  name: string;
  ou: string;
  members: string[];
}

interface AdGpo {
  name: string;
  linkedTo: string;
  setting: string;
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

export default function AdSimulator({ mission, onDoneChecks, onReset }: AdSimulatorProps) {
  const config = mission.ad;
  const [ous, setOus] = useState<string[]>([]);
  const [users, setUsers] = useState<AdUser[]>([]);
  const [groups, setGroups] = useState<AdGroup[]>([]);
  const [gpos, setGpos] = useState<AdGpo[]>([]);
  const [activeForm, setActiveForm] = useState<AdForm>('ou');
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const [ouName, setOuName] = useState('');
  const [userName, setUserName] = useState('');
  const [userOu, setUserOu] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupOu, setGroupOu] = useState('');
  const [memberGroup, setMemberGroup] = useState('');
  const [memberUser, setMemberUser] = useState('');
  const [gpoName, setGpoName] = useState('');
  const [gpoOu, setGpoOu] = useState('');
  const [gpoSetting, setGpoSetting] = useState('');

  const sentRef = useRef('');

  const doneIds = useMemo(() => {
    if (!config) return [];
    const ids: string[] = [];
    config.ous.forEach((req) => {
      if (ous.some((item) => norm(item) === norm(req.name))) ids.push(req.id);
    });
    config.users.forEach((req) => {
      if (users.some((item) => norm(item.name) === norm(req.name) && norm(item.ou) === norm(req.ou ?? ''))) {
        ids.push(req.id);
      }
    });
    config.groups.forEach((req) => {
      const group = groups.find(
        (item) => norm(item.name) === norm(req.name) && norm(item.ou) === norm(req.ou ?? ''),
      );
      if (!group) return;
      const allMembers = (req.members ?? []).every((member) =>
        group.members.some((item) => norm(item) === norm(member)),
      );
      if (allMembers) ids.push(req.id);
    });
    config.gpos.forEach((req) => {
      if (
        gpos.some(
          (item) =>
            norm(item.name) === norm(req.name) &&
            norm(item.linkedTo) === norm(req.linkedTo ?? '') &&
            norm(item.setting) === norm(req.setting ?? ''),
        )
      ) {
        ids.push(req.id);
      }
    });
    return ids;
  }, [config, gpos, groups, ous, users]);

  useEffect(() => {
    const key = doneIds.join('|');
    if (key === sentRef.current) return;
    sentRef.current = key;
    onDoneChecks(doneIds);
  }, [doneIds, onDoneChecks]);

  if (!config) {
    return <div className="pc-tool-card">Simulateur Active Directory indisponible.</div>;
  }

  const gpoNames = [...new Set(config.gpos.map((item) => item.name))];
  const gpoSettings = [...new Set(config.gpos.flatMap((item) => item.settingOptions ?? []))];

  const goForm = (form: AdForm) => {
    setActiveForm(form);
    setMessage(null);
  };

  const submitOu = (event: FormEvent) => {
    event.preventDefault();
    const value = ouName.trim();
    if (!value) {
      setMessage({ tone: 'error', text: 'Donnez un nom à l’unité d’organisation.' });
      return;
    }
    if (ous.some((item) => norm(item) === norm(value))) {
      setMessage({ tone: 'error', text: `L’OU ${value} existe déjà dans le domaine.` });
      return;
    }
    setOus((previous) => [...previous, value]);
    setOuName('');
    setMessage({ tone: 'ok', text: `OU ${value} créée dans ${config.domain}.` });
  };

  const submitUser = (event: FormEvent) => {
    event.preventDefault();
    const name = userName.trim();
    const ou = userOu || ous[0] || '';
    if (!name || !ou) {
      setMessage({ tone: 'error', text: 'Indiquez le nom du compte et son OU.' });
      return;
    }
    if (users.some((item) => norm(item.name) === norm(name))) {
      setMessage({ tone: 'error', text: `Le compte ${name} existe déjà.` });
      return;
    }
    setUsers((previous) => [...previous, { name, ou }]);
    setUserName('');
    setMessage({ tone: 'ok', text: `Utilisateur ${name} créé dans l’OU ${ou}.` });
  };

  const submitGroup = (event: FormEvent) => {
    event.preventDefault();
    const name = groupName.trim();
    const ou = groupOu || ous[0] || '';
    if (!name || !ou) {
      setMessage({ tone: 'error', text: 'Indiquez le nom du groupe et son OU.' });
      return;
    }
    if (groups.some((item) => norm(item.name) === norm(name))) {
      setMessage({ tone: 'error', text: `Le groupe ${name} existe déjà.` });
      return;
    }
    setGroups((previous) => [...previous, { name, ou, members: [] }]);
    setGroupName('');
    setMessage({ tone: 'ok', text: `Groupe de sécurité ${name} créé dans l’OU ${ou}.` });
  };

  const submitMember = (event: FormEvent) => {
    event.preventDefault();
    const groupNameValue = memberGroup || groups[0]?.name || '';
    const userNameValue = memberUser || users[0]?.name || '';
    if (!groupNameValue || !userNameValue) {
      setMessage({ tone: 'error', text: 'Créez d’abord un groupe et un utilisateur.' });
      return;
    }
    const target = groups.find((item) => item.name === groupNameValue);
    if (!target) {
      setMessage({ tone: 'error', text: 'Groupe introuvable.' });
      return;
    }
    if (target.members.some((item) => norm(item) === norm(userNameValue))) {
      setMessage({ tone: 'error', text: `${userNameValue} est déjà membre de ${groupNameValue}.` });
      return;
    }
    setGroups((previous) =>
      previous.map((item) =>
        item.name === groupNameValue ? { ...item, members: [...item.members, userNameValue] } : item,
      ),
    );
    setMessage({ tone: 'ok', text: `${userNameValue} ajouté au groupe ${groupNameValue}.` });
  };

  const submitGpo = (event: FormEvent) => {
    event.preventDefault();
    const name = gpoName.trim();
    const ou = gpoOu || ous[0] || '';
    const setting = gpoSetting.trim();
    if (!name || !ou || !setting) {
      setMessage({ tone: 'error', text: 'Choisissez la GPO, l’OU cible et la règle de sécurité.' });
      return;
    }
    if (gpos.some((item) => norm(item.name) === norm(name) && norm(item.linkedTo) === norm(ou))) {
      setMessage({ tone: 'error', text: `La GPO ${name} est déjà liée à l’OU ${ou}.` });
      return;
    }
    setGpos((previous) => [...previous, { name, linkedTo: ou, setting }]);
    setGpoName('');
    setGpoSetting('');
    setMessage({ tone: 'ok', text: `GPO ${name} liée à l’OU ${ou}.` });
  };

  const tabs: { id: AdForm; label: string }[] = [
    { id: 'ou', label: 'Nouvelle OU' },
    { id: 'user', label: 'Utilisateur' },
    { id: 'group', label: 'Groupe' },
    { id: 'member', label: 'Membre' },
    { id: 'gpo', label: 'Lier une GPO' },
  ];

  return (
    <section className="pc-tool-card pc-ad" aria-label="Simulateur Active Directory">
      <header className="pc-tool-head">
        <div className="pc-tool-title">
          <span className="pc-tool-icon">
            <Folder size={16} />
          </span>
          <div>
            <strong>Active Directory Users and Computers</strong>
            <small>Domaine {config.domain}</small>
          </div>
        </div>
        <div className="pc-tool-actions">
          <span className="pc-local-badge">
            <i />
            console simulée
          </span>
          <button type="button" className="pc-reset-btn" onClick={onReset}>
            <RotateCcw size={13} />
            Réinitialiser
          </button>
        </div>
      </header>

      <div className="pc-ad-grid">
        <aside className="pc-ad-tree" aria-label="Arborescence du domaine">
          <div className="pc-ad-domain">
            <span className="pc-ad-domain-icon">
              <ShieldCheck size={15} />
            </span>
            <strong>{config.domain}</strong>
          </div>

          {ous.length === 0 && (
            <p className="pc-ad-empty">
              Aucune unité d’organisation. Créez une OU pour ranger les comptes, groupes et GPO.
            </p>
          )}

          <ul className="pc-ad-ou-list">
            {ous.map((ou) => {
              const ouUsers = users.filter((item) => item.ou === ou);
              const ouGroups = groups.filter((item) => item.ou === ou);
              return (
                <li key={ou} className="pc-ad-ou">
                  <div className="pc-ad-ou-head">
                    <Folder size={14} />
                    <span>{ou}</span>
                    <em>
                      {ouUsers.length} utilisateur{ouUsers.length > 1 ? 's' : ''} · {ouGroups.length} groupe
                      {ouGroups.length > 1 ? 's' : ''}
                    </em>
                  </div>
                  <div className="pc-ad-ou-children">
                    {ouUsers.map((user) => (
                      <div key={user.name} className="pc-ad-object pc-ad-object-user">
                        <Users size={12} />
                        <span>{user.name}</span>
                      </div>
                    ))}
                    {ouGroups.map((group) => (
                      <div key={group.name} className="pc-ad-object pc-ad-object-group">
                        <KeyRound size={12} />
                        <span>
                          {group.name}
                          <em>{group.members.length > 0 ? group.members.join(', ') : 'aucun membre'}</em>
                        </span>
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="pc-ad-gpo-block">
            <span className="pc-ad-subtitle">Stratégies de groupe liées</span>
            {gpos.length === 0 ? (
              <p className="pc-ad-empty">Aucune GPO liée pour le moment.</p>
            ) : (
              <ul>
                {gpos.map((gpo) => (
                  <li key={`${gpo.name}-${gpo.linkedTo}`}>
                    <strong>{gpo.name}</strong>
                    <span>→ {gpo.linkedTo}</span>
                    <small>{gpo.setting}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <div className="pc-ad-actions">
          <div className="pc-ad-tabs" role="tablist" aria-label="Actions Active Directory">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeForm === tab.id}
                className={`pc-ad-tab ${activeForm === tab.id ? 'is-active' : ''}`}
                onClick={() => goForm(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="pc-ad-form-wrap">
            {activeForm === 'ou' && (
              <form className="pc-form" onSubmit={submitOu}>
                <h3>Créer une unité d’organisation</h3>
                <p>Une OU range les objets d’un service et cible les GPO.</p>
                <label className="pc-field">
                  <span>Nom de l’OU</span>
                  <input
                    value={ouName}
                    onChange={(event) => setOuName(event.target.value)}
                    placeholder="Ex. Comptabilite"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <button type="submit" className="pc-btn pc-btn-primary">
                  <Folder size={14} />
                  Créer l’OU
                </button>
              </form>
            )}

            {activeForm === 'user' && (
              <form className="pc-form" onSubmit={submitUser}>
                <h3>Créer un utilisateur</h3>
                <p>Le compte sera rangé dans l’OU choisie.</p>
                {ous.length === 0 && <p className="pc-form-warn">Créez d’abord une OU.</p>}
                <label className="pc-field">
                  <span>Nom du compte (SamAccountName)</span>
                  <input
                    value={userName}
                    onChange={(event) => setUserName(event.target.value)}
                    placeholder="Ex. claire.martin"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <label className="pc-field">
                  <span>Unité d’organisation</span>
                  <select value={userOu || ous[0] || ''} onChange={(event) => setUserOu(event.target.value)}>
                    {ous.map((ou) => (
                      <option key={ou} value={ou}>
                        {ou}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="pc-btn pc-btn-primary" disabled={ous.length === 0}>
                  <UserPlus size={14} />
                  Créer le compte
                </button>
              </form>
            )}

            {activeForm === 'group' && (
              <form className="pc-form" onSubmit={submitGroup}>
                <h3>Créer un groupe de sécurité</h3>
                <p>Un groupe rassemble les comptes qui partagent les mêmes droits.</p>
                {ous.length === 0 && <p className="pc-form-warn">Créez d’abord une OU.</p>}
                <label className="pc-field">
                  <span>Nom du groupe</span>
                  <input
                    value={groupName}
                    onChange={(event) => setGroupName(event.target.value)}
                    placeholder="Ex. GG_Compta"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <label className="pc-field">
                  <span>Unité d’organisation</span>
                  <select value={groupOu || ous[0] || ''} onChange={(event) => setGroupOu(event.target.value)}>
                    {ous.map((ou) => (
                      <option key={ou} value={ou}>
                        {ou}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="pc-btn pc-btn-primary" disabled={ous.length === 0}>
                  <Users size={14} />
                  Créer le groupe
                </button>
              </form>
            )}

            {activeForm === 'member' && (
              <form className="pc-form" onSubmit={submitMember}>
                <h3>Ajouter un membre</h3>
                <p>Le compte membre hérite des droits du groupe de sécurité.</p>
                {groups.length === 0 || users.length === 0 ? (
                  <p className="pc-form-warn">Créez au moins un groupe et un utilisateur.</p>
                ) : null}
                <label className="pc-field">
                  <span>Groupe</span>
                  <select value={memberGroup || groups[0]?.name || ''} onChange={(event) => setMemberGroup(event.target.value)}>
                    {groups.map((group) => (
                      <option key={group.name} value={group.name}>
                        {group.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="pc-field">
                  <span>Utilisateur</span>
                  <select value={memberUser || users[0]?.name || ''} onChange={(event) => setMemberUser(event.target.value)}>
                    {users.map((user) => (
                      <option key={user.name} value={user.name}>
                        {user.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="pc-btn pc-btn-primary"
                  disabled={groups.length === 0 || users.length === 0}
                >
                  <KeyRound size={14} />
                  Ajouter au groupe
                </button>
              </form>
            )}

            {activeForm === 'gpo' && (
              <form className="pc-form" onSubmit={submitGpo}>
                <h3>Lier une stratégie de groupe</h3>
                <p>La GPO s’applique aux utilisateurs et ordinateurs de l’OU cible.</p>
                <label className="pc-field">
                  <span>GPO</span>
                  <select value={gpoName} onChange={(event) => setGpoName(event.target.value)}>
                    <option value="">— Choisir une GPO —</option>
                    {gpoNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="pc-field">
                  <span>OU cible</span>
                  <select value={gpoOu || ous[0] || ''} onChange={(event) => setGpoOu(event.target.value)}>
                    {ous.map((ou) => (
                      <option key={ou} value={ou}>
                        {ou}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="pc-field">
                  <span>Règle de sécurité</span>
                  <select value={gpoSetting} onChange={(event) => setGpoSetting(event.target.value)}>
                    <option value="">— Choisir une règle —</option>
                    {gpoSettings.map((setting) => (
                      <option key={setting} value={setting}>
                        {setting}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="pc-btn pc-btn-primary"
                  disabled={ous.length === 0}
                >
                  <ShieldCheck size={14} />
                  Lier la GPO
                </button>
              </form>
            )}

            {message && (
              <div className={`pc-ad-message ${message.tone === 'ok' ? 'is-ok' : 'is-error'}`} role="status">
                {message.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
