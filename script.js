/* ═══════════════════════════════════════════════════════════
AtleticApp — script.js
Vue 3 App Logic • Node.js backend su localhost:3000
═══════════════════════════════════════════════════════════ */

// script.js - Vue 3 App — AtleticApp
// ═══════════════════════════════════════════════════════════
// CODICE ORIGINALE INVARIATO + CRUD Update (modal, FAB, filtro)
// ═══════════════════════════════════════════════════════════

const { createApp, ref, computed, onMounted, onUnmounted } = Vue;

createApp({
setup() {

// ─────────────────────────────────────────────────────
// STATO REATTIVO ORIGINALE (invariato al 100%)
// ─────────────────────────────────────────────────────
const database = ref({
squadre: [],
giocatori: [],
avvisi: [],
});
const squadraSelezionataId = ref(null);

// ─────────────────────────────────────────────────────
// NUOVI REF — UI Navigation & Match Live (da update precedente)
// ─────────────────────────────────────────────────────
const tabAttiva = ref('home');
const squadraDropdownAperto = ref(false);
const partitaLive = ref(null);
const ultimoRisultato = ref(null);
const countdown = ref({ giorni: '00', ore: '00', minuti: '00', secondi: '00' });
let countdownInterval = null;

// ─────────────────────────────────────────────────────
// NUOVI REF — CRUD (questo update)
// ─────────────────────────────────────────────────────

// Filtro certificati critici nella tab Rosa
const filtroCertificatiAttivo = ref(false);

// Modal modifica giocatore esistente
const modalAperto = ref(false);
const giocatoreInModifica = ref(null); // copia profonda — non sporca i dati originali

// Modal nuovo giocatore
const modalNuovoAperto = ref(false);
const nuovoGiocatore = ref(null);

// ─────────────────────────────────────────────────────
// COMPUTED ORIGINALI (invariati)
// ─────────────────────────────────────────────────────
const squadraSelezionataNome = computed(() => {
if (!squadraSelezionataId.value || !database.value.squadre.length) return 'Nessuna';
const sq = database.value.squadre.find(s => s.id === squadraSelezionataId.value);
return sq ? sq.nome : 'Sconosciuta';
});

// ── giocatoriFiltrati: ora supporta anche il filtro certificati ──
const giocatoriFiltrati = computed(() => {
if (!squadraSelezionataId.value) return [];
let lista = database.value.giocatori.filter(g => g.id_squadra === squadraSelezionataId.value);

if (filtroCertificatiAttivo.value) {
const oggi = new Date();
oggi.setHours(0, 0, 0, 0);
const tra30Gg = new Date(oggi);
tra30Gg.setDate(oggi.getDate() + 30);
lista = lista.filter(g => {
if (!g.data_scadenza_certificato) return true;
const scad = new Date(g.data_scadenza_certificato);
return scad < tra30Gg;
});
}

return lista;
});

const avvisiFiltrati = computed(() => {
if (!squadraSelezionataId.value) return [];
return database.value.avvisi.filter(a =>
a.id_squadra_target === null || a.id_squadra_target === squadraSelezionataId.value
);
});

const certificatiCritici = computed(() => {
const oggi = new Date();
oggi.setHours(0, 0, 0, 0);
const tra30Gg = new Date(oggi);
tra30Gg.setDate(oggi.getDate() + 30);
return database.value.giocatori.filter(g => {
if (!g.data_scadenza_certificato) return false;
const scadenza = new Date(g.data_scadenza_certificato);
return scadenza < tra30Gg;
}).length;
});

// ─────────────────────────────────────────────────────
// NUOVI COMPUTED
// ─────────────────────────────────────────────────────
const giocatoriDisponibili = computed(() =>
giocatoriFiltrati.value.filter(g => g.stato === 'disponibile').length
);

const prossimaPartita = computed(() => {
if (!squadraSelezionataId.value || !database.value.partite) return null;
const ora = new Date();
const future = database.value.partite
.filter(p => p.id_squadra === squadraSelezionataId.value && new Date(p.data_ora) > ora)
.sort((a, b) => new Date(a.data_ora) - new Date(b.data_ora));
return future[0] || null;
});

const topScorers = computed(() =>
[...giocatoriFiltrati.value]
.sort((a, b) => b.gol_totali - a.gol_totali)
.slice(0, 3)
.filter(g => g.gol_totali > 0)
);

// ─────────────────────────────────────────────────────
// METODI ORIGINALI (invariati)
// ─────────────────────────────────────────────────────
function selezionaSquadra(id) {
squadraSelezionataId.value = id;
filtroCertificatiAttivo.value = false; // reset filtro al cambio squadra
}

function statoBadge(stato) {
const mappe = {
'disponibile': 'bg-success',
'infortunato': 'bg-danger',
'recupero': 'bg-warning text-dark'
};
return mappe[stato] || 'bg-secondary';
}

function classeScadenza(dataString) {
if (!dataString) return 'bg-secondary';
const oggi = new Date();
oggi.setHours(0, 0, 0, 0);
const scadenza = new Date(dataString);
const diffGg = Math.floor((scadenza - oggi) / (1000 * 60 * 60 * 24));
if (diffGg < 0) return 'bg-danger';
if (diffGg <= 30) return 'bg-warning text-dark';
return 'bg-success';
}

async function salvaModifiche() {
try {
const response = await fetch('/api/save', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(database.value)
});
if (!response.ok) throw new Error('Errore nel salvataggio');
console.log('✅ Database salvato con successo');
} catch (error) {
console.error('❌ Salvataggio fallito:', error);
alert('Errore durante il salvataggio. Controlla che il server sia attivo.');
}
}

// ─────────────────────────────────────────────────────
// METODI PRECEDENTE UPDATE (invariati)
// ─────────────────────────────────────────────────────
function toggleInfortunio(giocatore) {
giocatore.stato = giocatore.stato === 'disponibile' ? 'infortunato' : 'disponibile';
salvaModifiche();
}

function iniziaPartita(partita) {
partitaLive.value = {
avversario: partita.avversario,
tipo: partita.tipo,
golNoi: 0,
golLoro: 0,
inizioTimestamp: Date.now()
};
ultimoRisultato.value = null;
}

function aggiungiGol(chi) {
if (!partitaLive.value) return;
if (chi === 'noi') partitaLive.value.golNoi++;
else partitaLive.value.golLoro++;
}

async function terminaPartita() {
if (!partitaLive.value) return;
const risultatoStringa = `${partitaLive.value.golNoi}-${partitaLive.value.golLoro}`;

if (database.value.partite && squadraSelezionataId.value) {
const idx = database.value.partite.findIndex(p =>
p.id_squadra === squadraSelezionataId.value &&
p.avversario === partitaLive.value.avversario
);
if (idx !== -1) {
database.value.partite[idx].risultato = risultatoStringa;
} else {
const newId = Math.max(0, ...database.value.partite.map(p => p.id)) + 1;
database.value.partite.push({
id: newId,
id_squadra: squadraSelezionataId.value,
avversario: partitaLive.value.avversario,
data_ora: new Date().toISOString(),
risultato: risultatoStringa,
marcatori: [],
tipo: partitaLive.value.tipo || 'casa'
});
}
await salvaModifiche();
}

ultimoRisultato.value = {
avversario: partitaLive.value.avversario,
tipo: partitaLive.value.tipo,
risultato: risultatoStringa,
timestamp: Date.now()
};
partitaLive.value = null;
setTimeout(() => { ultimoRisultato.value = null; }, 2 * 60 * 60 * 1000);
}

function aggiornaCountdown() {
if (!prossimaPartita.value) {
countdown.value = { giorni: '00', ore: '00', minuti: '00', secondi: '00' };
return;
}
const ora = new Date();
const target = new Date(prossimaPartita.value.data_ora);
let diff = Math.max(0, target - ora);
const g = Math.floor(diff / (1000 * 60 * 60 * 24)); diff -= g * 86400000;
const h = Math.floor(diff / (1000 * 60 * 60)); diff -= h * 3600000;
const m = Math.floor(diff / (1000 * 60)); diff -= m * 60000;
const s = Math.floor(diff / 1000);
countdown.value = {
giorni: String(g).padStart(2, '0'),
ore: String(h).padStart(2, '0'),
minuti: String(m).padStart(2, '0'),
secondi: String(s).padStart(2, '0')
};
}

// ─────────────────────────────────────────────────────
// NUOVI METODI — CRUD
// ─────────────────────────────────────────────────────

// ── Smart navigation: alert certificati → Rosa filtrata ──
function vaiACertificatiCritici() {
filtroCertificatiAttivo.value = true;
tabAttiva.value = 'rosa';
}

// ── Apri modal modifica (copia profonda per non sporcare i dati) ──
function apriModal(giocatore) {
giocatoreInModifica.value = JSON.parse(JSON.stringify(giocatore));
// Assicura campi opzionali esistenti
if (!giocatoreInModifica.value.ruolo) giocatoreInModifica.value.ruolo = '';
if (!giocatoreInModifica.value.note_mediche) giocatoreInModifica.value.note_mediche = '';
if (!giocatoreInModifica.value.data_rientro_prevista) giocatoreInModifica.value.data_rientro_prevista = '';
modalAperto.value = true;
}

function chiudiModal() {
modalAperto.value = false;
giocatoreInModifica.value = null;
}

// ── Salva modifiche al giocatore ──
async function salvaGiocatore() {
if (!giocatoreInModifica.value) return;

// Validazione base
if (!giocatoreInModifica.value.nome.trim() || !giocatoreInModifica.value.cognome.trim()) {
alert('Nome e Cognome sono obbligatori.');
return;
}

// Trova il giocatore originale nell'array e sostituiscilo
const idx = database.value.giocatori.findIndex(g => g.id === giocatoreInModifica.value.id);
if (idx !== -1) {
database.value.giocatori[idx] = { ...giocatoreInModifica.value };
}

await salvaModifiche();
chiudiModal();
}

// ── Elimina giocatore ──
async function eliminaGiocatore() {
if (!giocatoreInModifica.value) return;
const nome = `${giocatoreInModifica.value.nome} ${giocatoreInModifica.value.cognome}`;
if (!confirm(`Eliminare definitivamente ${nome}? L'operazione non è reversibile.`)) return;

database.value.giocatori = database.value.giocatori.filter(
g => g.id !== giocatoreInModifica.value.id
);
await salvaModifiche();
chiudiModal();
}

// ── Apri modal nuovo giocatore ──
function apriModalNuovo() {
// Calcola il nuovo ID: max ID esistente + 1
const maxId = database.value.giocatori.length > 0
? Math.max(...database.value.giocatori.map(g => g.id))
: 0;

nuovoGiocatore.value = {
id: maxId + 1,
nome: '',
cognome: '',
ruolo: '',
id_squadra: squadraSelezionataId.value,
foto_url: '',
data_scadenza_certificato: '',
stato: 'disponibile',
note_mediche: '',
data_rientro_prevista: '',
taglia_maglia: 'M',
taglia_pantaloni: 'M',
gol_totali: 0,
assist_totali: 0,
presenze_totali: 0
};
modalNuovoAperto.value = true;
}

function chiudiModalNuovo() {
modalNuovoAperto.value = false;
nuovoGiocatore.value = null;
}

// ── Salva nuovo giocatore ──
async function salvaNuovoGiocatore() {
if (!nuovoGiocatore.value) return;

// Validazione
if (!nuovoGiocatore.value.nome.trim() || !nuovoGiocatore.value.cognome.trim()) {
alert('Nome e Cognome sono obbligatori.');
return;
}

// Aggiunge al database in memoria
database.value.giocatori.push({ ...nuovoGiocatore.value });

await salvaModifiche();
chiudiModalNuovo();
}

// ─────────────────────────────────────────────────────
// UTILITY FORMATO DATE
// ─────────────────────────────────────────────────────
function formatData(dateStr) {
if (!dateStr) return '';
return new Date(dateStr).toLocaleDateString('it-IT', {
weekday: 'short', day: 'numeric', month: 'short',
hour: '2-digit', minute: '2-digit'
});
}

function formatDataBreve(dateStr) {
if (!dateStr) return 'N/D';
return new Date(dateStr).toLocaleDateString('it-IT', {
day: 'numeric', month: 'short', year: '2-digit'
});
}

function classeScadenzaPill(dataString) {
if (!dataString) return 'warning';
const oggi = new Date();
oggi.setHours(0, 0, 0, 0);
const scadenza = new Date(dataString);
const diffGg = Math.floor((scadenza - oggi) / (1000 * 60 * 60 * 24));
if (diffGg < 0) return 'expired';
if (diffGg <= 30) return 'warning';
return 'ok';
}

function esitoPartita(partita) {
if (!partita?.risultato) return '';
const [n, l] = partita.risultato.split('-').map(Number);
if (n > l) return 'result-outcome outcome-vittoria';
if (n < l) return 'result-outcome outcome-sconfitta';
return 'result-outcome outcome-pareggio';
}

function esitoTesto(partita) {
if (!partita?.risultato) return '';
const [n, l] = partita.risultato.split('-').map(Number);
if (n > l) return 'VITTORIA';
if (n < l) return 'SCONFITTA';
return 'PAREGGIO';
}

function esitoIcona(partita) {
if (!partita?.risultato) return '';
const [n, l] = partita.risultato.split('-').map(Number);
if (n > l) return 'bi bi-trophy-fill';
if (n < l) return 'bi bi-x-circle-fill';
return 'bi bi-dash-circle-fill';
}

// ─────────────────────────────────────────────────────
// LIFECYCLE
// ─────────────────────────────────────────────────────
onMounted(async () => {
try {
const response = await fetch('/api/data');
if (!response.ok) throw new Error('Errore nel caricamento dati');
const data = await response.json();
database.value = data;
if (data.squadre?.length > 0) {
squadraSelezionataId.value = data.squadre[0].id;
}
} catch (error) {
console.error('❌ Impossibile caricare i dati:', error);
alert('Errore di connessione al server. Assicurati che node server.js sia in esecuzione su localhost:3000');
}

aggiornaCountdown();
countdownInterval = setInterval(aggiornaCountdown, 1000);
});

onUnmounted(() => {
if (countdownInterval) clearInterval(countdownInterval);
});

// ─────────────────────────────────────────────────────
// ESPOSIZIONE AL TEMPLATE
// ─────────────────────────────────────────────────────
return {
// ── Originali ──
database,
squadraSelezionataId,
squadraSelezionataNome,
giocatoriFiltrati,
avvisiFiltrati,
certificatiCritici,
selezionaSquadra,
statoBadge,
classeScadenza,
salvaModifiche,
// ── Update precedente ──
tabAttiva,
squadraDropdownAperto,
partitaLive,
ultimoRisultato,
countdown,
giocatoriDisponibili,
prossimaPartita,
topScorers,
toggleInfortunio,
iniziaPartita,
aggiungiGol,
terminaPartita,
// ── Questo update (CRUD) ──
filtroCertificatiAttivo,
modalAperto,
giocatoreInModifica,
modalNuovoAperto,
nuovoGiocatore,
vaiACertificatiCritici,
apriModal,
chiudiModal,
salvaGiocatore,
eliminaGiocatore,
apriModalNuovo,
chiudiModalNuovo,
salvaNuovoGiocatore,
// ── Utility ──
formatData,
formatDataBreve,
classeScadenzaPill,
esitoPartita,
esitoTesto,
esitoIcona,
};
}

}).mount('#app');