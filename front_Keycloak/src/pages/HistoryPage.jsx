import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useKeycloak } from '@react-keycloak/web';
import AppLayout from '../components/AppLayout';
import { useHistory, useTrajetById } from '../hooks/useRouteQuery';
import useAppStore from '../store/useAppStore';
import useAxiosPrivate from '../api/useAxiosPrivate';
import { FiClock, FiEye, FiMap, FiChevronLeft, FiChevronRight, FiTrash2 } from 'react-icons/fi';
import Spinner from '../components/Spinner';

// ── Constants ─────────────────────────────────────────────────────────────────
const STATUS_STYLE = {
  OPTIMAL:    { bg: '#2a9d8f20', text: '#2a9d8f',  border: '#2a9d8f' },
  FEASIBLE:   { bg: '#f4a26120', text: '#f4a261',  border: '#f4a261' },
  INFEASIBLE: { bg: '#e6394620', text: '#e63946',  border: '#e63946' },
  ERROR:      { bg: '#30363d',   text: '#8b949e',  border: '#8b949e' },
};
const VEHICLE_META = {
  camion:      { icon: '🚚', color: '#e63946' },
  '4x4':       { icon: '🚙', color: '#f4a261' },
  helicoptere: { icon: '🚁', color: '#2a9d8f' },
};

// ── Sub-components ────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE.ERROR;
  return (
    <span style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}`, borderRadius: 4, fontSize: 10, padding: '2px 7px', fontWeight: 700, letterSpacing: 0.5 }}>
      {status}
    </span>
  );
}

function VehicleTag({ type }) {
  const m = VEHICLE_META[type] ?? VEHICLE_META.camion;
  return (
    <span style={{
      background: `${m.color}22`, color: m.color, border: `1px solid ${m.color}55`,
      borderRadius: 4, fontSize: 10, padding: '1px 5px', marginRight: 3,
    }}>
      {m.icon}
    </span>
  );
}

function TrajetModal({ trajetId, onClose, onViewOnMap }) {
  const { data: trajet, isLoading } = useTrajetById(trajetId);

  const totalTardiness = trajet?.routes?.reduce((s, r) => s + (r.tardiness_penalty ?? 0), 0) ?? 0;

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000000bb', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 12, width: '92%', maxWidth: 640, maxHeight: '85vh', overflow: 'auto', padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ color: '#e6edf3', fontWeight: 700, fontSize: 16, margin: 0 }}>Détail du trajet</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#8b949e', cursor: 'pointer', fontSize: 22, lineHeight: 1 }}>×</button>
        </div>

        {isLoading ? (
          <Spinner label="Chargement…" padY={20} />
        ) : trajet ? (
          <div>
            {/* Summary grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
              {[
                ['Statut solver', <StatusBadge status={trajet.solver_status} />],
                ['Distance totale', `${trajet.total_distance_km} km`],
                ['Score objectif Z', trajet.objective_score?.toFixed(2)],
                ['Retard total', totalTardiness > 0 ? <span style={{ color: '#e63946' }}>{totalTardiness.toFixed(2)}</span> : '—'],
                ['Véhicules utilisés', trajet.routes?.length ?? 0],
                ['Temps calcul', trajet.computation_time_ms ? `${trajet.computation_time_ms} ms` : '—'],
                ['Déclenché par', trajet.triggeredByUsername ?? '—'],
                ['Date', new Date(trajet.createdAt).toLocaleString('fr-FR')],
              ].map(([k, v]) => (
                <div key={k} style={{ background: '#0d1117', borderRadius: 6, padding: '8px 12px' }}>
                  <div style={{ color: '#8b949e', fontSize: 10, textTransform: 'uppercase', marginBottom: 3 }}>{k}</div>
                  <div style={{ color: '#e6edf3', fontSize: 13, fontWeight: 600 }}>{v}</div>
                </div>
              ))}
            </div>

            {/* Weights */}
            <div style={{ background: '#0d1117', borderRadius: 6, padding: '8px 12px', marginBottom: 16 }}>
              <div style={{ color: '#8b949e', fontSize: 10, marginBottom: 4 }}>POIDS OBJECTIF</div>
              <span style={{ color: '#2a9d8f', fontSize: 12 }}>W1 (distance) = {trajet.weights?.w1}</span>
              <span style={{ color: '#8b949e', fontSize: 12, margin: '0 10px' }}>·</span>
              <span style={{ color: '#e63946', fontSize: 12 }}>W2 (urgence) = {trajet.weights?.w2}</span>
            </div>

            {/* Route details */}
            <div style={{ color: '#8b949e', fontSize: 10, fontWeight: 700, letterSpacing: 1, marginBottom: 8 }}>
              ITINÉRAIRES PAR VÉHICULE
            </div>
            {trajet.routes?.map((r) => {
              const m = VEHICLE_META[r.vehicle_type] ?? VEHICLE_META.camion;
              return (
                <div key={r.vehicle_id} style={{
                  background: '#0d1117', borderRadius: 8, padding: '10px 12px', marginBottom: 8,
                  borderLeft: `3px solid ${m.color}`,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ color: m.color, fontWeight: 700, fontSize: 13 }}>{m.icon} {r.vehicle_id}</span>
                    <span style={{ background: `${m.color}22`, color: m.color, border: `1px solid ${m.color}55`, borderRadius: 4, fontSize: 10, padding: '1px 6px' }}>
                      {r.vehicle_type}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                    {[
                      ['Distance', `${r.distance_km} km`],
                      ['Durée', `${Math.round(r.duration_min)} min`],
                      ['Demande', `${r.total_demand.toLocaleString()} kg`],
                      ['Retard', r.tardiness_penalty > 0 ? <span style={{ color: '#e63946' }}>{r.tardiness_penalty}</span> : '0'],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <div style={{ color: '#8b949e', fontSize: 9, textTransform: 'uppercase' }}>{k}</div>
                        <div style={{ color: '#e6edf3', fontSize: 12, fontWeight: 600 }}>{v}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ color: '#8b949e', fontSize: 10, marginTop: 6 }}>
                    {r.stops?.length - 2 ?? 0} arrêt(s) · Dépôt&nbsp;: {r.depot}
                  </div>
                </div>
              );
            })}

            <button onClick={() => { onViewOnMap(trajet); onClose(); }}
              style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6, background: '#e63946', color: '#fff', border: 'none', borderRadius: 6, padding: '9px 18px', cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>
              <FiMap size={15} /> Voir sur la carte
            </button>
          </div>
        ) : (
          <div style={{ color: '#8b949e', padding: 20, textAlign: 'center' }}>Trajet introuvable.</div>
        )}
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function HistoryPage() {
  const navigate = useNavigate();
  const { keycloak } = useKeycloak();
  const api = useAxiosPrivate();
  const { setActiveRoute } = useAppStore();
  const [page, setPage]           = useState(1);
  const [status, setStatus]       = useState('');
  const [dateFrom, setDateFrom]   = useState('');
  const [dateTo, setDateTo]       = useState('');
  const [modalId, setModalId]     = useState(null);
  const [deleteId, setDeleteId]   = useState(null);   // id being confirmed
  const [deleting, setDeleting]   = useState(false);
  const [deleted, setDeleted]     = useState(new Set()); // optimistic removal

  const isAdmin = keycloak?.hasRealmRole('admin');

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/api/history/${deleteId}`);
      setDeleted((prev) => new Set([...prev, deleteId]));
    } finally {
      setDeleting(false);
      setDeleteId(null);
    }
  };

  const { data, isLoading } = useHistory({
    page, limit: 20,
    ...(status   && { status }),
    ...(dateFrom && { date_from: dateFrom }),
    ...(dateTo   && { date_to: dateTo }),
  });

  const trajets    = (data?.data ?? []).filter((t) => !deleted.has(t._id));
  const totalPages = data?.totalPages ?? 1;

  const inp = { background: '#0d1117', border: '1px solid #30363d', borderRadius: 6, color: '#e6edf3', padding: '6px 10px', fontSize: 12 };
  const th  = { color: '#8b949e', fontSize: 10, fontWeight: 700, padding: '8px 12px', textAlign: 'left', borderBottom: '1px solid #30363d', textTransform: 'uppercase', letterSpacing: 0.5, whiteSpace: 'nowrap' };
  const td  = { color: '#e6edf3', fontSize: 12, padding: '10px 12px', borderBottom: '1px solid #21262d' };

  return (
    <AppLayout>
      <div>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <FiClock size={20} style={{ color: '#e63946' }} />
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#e6edf3', margin: 0 }}>Historique des Optimisations</h2>
            <p style={{ color: '#8b949e', fontSize: 12, margin: 0 }}>{data?.total ?? 0} trajets enregistrés</p>
          </div>
        </div>

        {/* Filters */}
        <div style={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8, padding: '12px 16px', marginBottom: 14, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <div style={{ color: '#8b949e', fontSize: 10, fontWeight: 700, letterSpacing: 0.5, marginBottom: 4 }}>STATUT</div>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} style={inp}>
              <option value="">Tous</option>
              {['OPTIMAL','FEASIBLE','INFEASIBLE','ERROR'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <div style={{ color: '#8b949e', fontSize: 10, fontWeight: 700, letterSpacing: 0.5, marginBottom: 4 }}>DU</div>
            <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} style={inp} />
          </div>
          <div>
            <div style={{ color: '#8b949e', fontSize: 10, fontWeight: 700, letterSpacing: 0.5, marginBottom: 4 }}>AU</div>
            <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} style={inp} />
          </div>
          <button onClick={() => { setStatus(''); setDateFrom(''); setDateTo(''); setPage(1); }}
            style={{ ...inp, cursor: 'pointer', color: '#8b949e' }}>Réinitialiser</button>
        </div>

        {/* Table */}
        <div style={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 10, overflow: 'hidden' }}>
          {isLoading ? (
            <Spinner label="Chargement…" padY={40} />
          ) : trajets.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: '#8b949e' }}>Aucun trajet trouvé.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ background: '#0d1117' }}>
                <tr>
                  {['Date','Véhicules','Distance','Durée moy.','Score Z','Retard','Statut','Actions'].map((h) => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {trajets.map((t) => {
                  const tardiness = t.routes?.reduce((s, r) => s + (r.tardiness_penalty ?? 0), 0) ?? 0;
                  return (
                    <tr key={t._id}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#1f2937'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                      <td style={td}>{new Date(t.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td style={td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          {t.routes?.map((r, i) => (
                            <VehicleTag key={i} type={r.vehicle_type} />
                          ))}
                          <span style={{ color: '#8b949e', fontSize: 11, marginLeft: 3 }}>{t.routes?.length ?? 0}</span>
                        </div>
                      </td>
                      <td style={{ ...td, fontWeight: 700, color: '#2a9d8f' }}>{t.total_distance_km} km</td>
                      <td style={td}>
                        {t.routes?.length
                          ? `${Math.round(t.routes.reduce((s, r) => s + r.duration_min, 0) / t.routes.length)} min`
                          : '—'}
                      </td>
                      <td style={td}>{t.objective_score?.toFixed(1)}</td>
                      <td style={td}>
                        {tardiness > 0
                          ? <span style={{ color: '#e63946', fontWeight: 600 }}>{tardiness.toFixed(1)}</span>
                          : <span style={{ color: '#2a9d8f' }}>0</span>}
                      </td>
                      <td style={td}><StatusBadge status={t.solver_status} /></td>
                      <td style={td}>
                        <div style={{ display: 'flex', gap: 5 }}>
                          <button onClick={() => setModalId(t._id)} title="Détails"
                            style={{ background: 'none', border: '1px solid #30363d', borderRadius: 4, padding: '3px 7px', cursor: 'pointer', color: '#8b949e' }}>
                            <FiEye size={12} />
                          </button>
                          <button onClick={() => { setActiveRoute(t); navigate('/map'); }} title="Voir sur la carte"
                            style={{ background: 'none', border: '1px solid #30363d', borderRadius: 4, padding: '3px 7px', cursor: 'pointer', color: '#2a9d8f' }}>
                            <FiMap size={12} />
                          </button>
                          {isAdmin && (
                            <button onClick={() => setDeleteId(t._id)} title="Supprimer"
                              style={{ background: 'none', border: '1px solid #e6394640', borderRadius: 4, padding: '3px 7px', cursor: 'pointer', color: '#e63946' }}
                              onMouseEnter={(e) => { e.currentTarget.style.background = '#e6394620'; e.currentTarget.style.borderColor = '#e63946'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = '#e6394640'; }}>
                              <FiTrash2 size={12} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 }}>
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
            style={{ background: 'none', border: '1px solid #30363d', borderRadius: 4, padding: '4px 10px', cursor: page === 1 ? 'not-allowed' : 'pointer', color: page === 1 ? '#30363d' : '#8b949e' }}>
            <FiChevronLeft />
          </button>
          <span style={{ color: '#8b949e', fontSize: 12 }}>Page {page} / {totalPages}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            style={{ background: 'none', border: '1px solid #30363d', borderRadius: 4, padding: '4px 10px', cursor: page === totalPages ? 'not-allowed' : 'pointer', color: page === totalPages ? '#30363d' : '#8b949e' }}>
            <FiChevronRight />
          </button>
        </div>
      </div>

      {modalId && (
        <TrajetModal
          trajetId={modalId}
          onClose={() => setModalId(null)}
          onViewOnMap={(t) => { setActiveRoute(t); navigate('/map'); }}
        />
      )}

      {deleteId && (
        <div style={{ position: 'fixed', inset: 0, background: '#000000bb', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={(e) => { if (e.target === e.currentTarget && !deleting) setDeleteId(null); }}>
          <div style={{ background: '#161b22', border: '1px solid #e6394640', borderRadius: 12, width: 380, padding: 28 }}>
            <h3 style={{ color: '#e6edf3', margin: '0 0 10px', fontSize: 16 }}>Supprimer ce trajet ?</h3>
            <p style={{ color: '#8b949e', fontSize: 13, margin: '0 0 22px' }}>
              Cette action est irréversible. Le trajet sera définitivement supprimé de la base de données.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button disabled={deleting} onClick={() => setDeleteId(null)}
                style={{ background: 'transparent', border: '1px solid #30363d', color: '#8b949e', borderRadius: 6, padding: '8px 16px', cursor: 'pointer', fontSize: 13 }}>
                Annuler
              </button>
              <button disabled={deleting} onClick={handleDelete}
                style={{ background: deleting ? '#30363d' : '#e63946', border: 'none', color: '#fff', borderRadius: 6, padding: '8px 20px', cursor: deleting ? 'default' : 'pointer', fontSize: 13, fontWeight: 600 }}>
                {deleting ? 'Suppression…' : 'Supprimer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
