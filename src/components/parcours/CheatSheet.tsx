import { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import { cheatSheetGroups } from '../../data/parcours';

type FilterId = 'all' | (typeof cheatSheetGroups)[number]['id'];

export default function CheatSheet() {
  const [filter, setFilter] = useState<FilterId>('all');
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return cheatSheetGroups
      .filter((group) => filter === 'all' || group.id === filter)
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (!normalizedQuery) return true;
          return (
            item.command.toLowerCase().includes(normalizedQuery) ||
            item.description.toLowerCase().includes(normalizedQuery) ||
            (item.example ?? '').toLowerCase().includes(normalizedQuery)
          );
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [filter, normalizedQuery]);

  const totalResults = filteredGroups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <section className="pc-cheatsheet">
      <div className="pc-cheatsheet-head">
        <div>
          <span className="pc-eyebrow">Aide-mémoire</span>
          <h2>Toutes les commandes à portée de main.</h2>
          <p>
            Filtrez par domaine ou cherchez une commande. Les exemples correspondent aux missions
            de la plateforme.
          </p>
        </div>
        <label className="pc-search">
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher : chmod, vlan, Get-ADUser…"
            aria-label="Rechercher une commande"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      </div>

      <div className="pc-filter-bar" role="tablist" aria-label="Filtrer l’aide-mémoire">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'all'}
          className={`pc-filter-chip ${filter === 'all' ? 'is-active' : ''}`}
          onClick={() => setFilter('all')}
        >
          Tous
          <span>{cheatSheetGroups.reduce((sum, group) => sum + group.items.length, 0)}</span>
        </button>
        {cheatSheetGroups.map((group) => (
          <button
            key={group.id}
            type="button"
            role="tab"
            aria-selected={filter === group.id}
            className={`pc-filter-chip ${filter === group.id ? 'is-active' : ''}`}
            onClick={() => setFilter(group.id)}
          >
            {group.label}
            <span>{group.items.length}</span>
          </button>
        ))}
      </div>

      {totalResults === 0 ? (
        <div className="pc-cheatsheet-empty">
          <BookOpen size={18} />
          <p>Aucune commande ne correspond à votre recherche.</p>
        </div>
      ) : (
        <div className="pc-cheatsheet-groups">
          {filteredGroups.map((group) => (
            <article key={group.id} className="pc-cheat-group">
              <header>
                <div>
                  <h3>{group.label}</h3>
                  <p>{group.hint}</p>
                </div>
                <span>{group.items.length} commandes</span>
              </header>
              <div className="pc-cheat-list">
                {group.items.map((item, index) => (
                  <div key={`${item.command}-${index}`} className="pc-cheat-item">
                    <div className="pc-cheat-cmd">
                      <code>{item.command}</code>
                    </div>
                    <p>{item.description}</p>
                    {item.example && (
                      <small>
                        Exemple : <code>{item.example}</code>
                      </small>
                    )}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
