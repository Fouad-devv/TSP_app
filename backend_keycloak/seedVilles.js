/**
 * Seed MongoDB — Logistique humanitaire Maroc (couverture nationale complète)
 * Dépôts  : 12 — un par région (capitale régionale / hub logistique principal)
 * Zones   : ~170 villes, communes et localités importantes à travers le Maroc
 * Total   : ~182 localités couvrant les 12 régions
 *
 * Run: node seedVilles.js
 */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import Ville from './models/Ville.js';

// ── Constantes humanitaires ────────────────────────────────────────────────────
// Besoins hebdomadaires en kg par personne (normes UNHCR / WFP)
const AID_RATES = {
  food:          2.1,   // panier alimentaire WFP (kg/pers/semaine)
  medical:       0.3,   // médicaments + matériel de soin
  shelter:       5.0,   // bâches, couvertures, matériaux (fourniture unique)
  search_rescue: 0.5,   // équipements et eau pour équipes de secours
  general:       1.0,   // fournitures générales mixtes
};

// Facteur multiplicateur selon le niveau de destruction
const DEST_FACTOR = [0.2, 0.4, 0.6, 0.9, 1.2, 1.5];

/**
 * Calcule les besoins en aide pour tous les types à partir de la population
 * et du niveau de destruction.
 * - demands : besoins hebdomadaires détaillés (kg) — affichage UI
 * - demand  : demande de routage = besoins journaliers critiques (10% pop × facteur)
 */
function calcDemands(pop, dlvl) {
  const f = DEST_FACTOR[Math.min(dlvl, 5)] ?? 0.2;
  const demands = {};
  let totalWeekly = 0;
  for (const [type, rate] of Object.entries(AID_RATES)) {
    demands[type] = Math.round(pop * rate * f);
    totalWeekly  += demands[type];
  }
  // Demande de routage = quantité livrée par passage de convoi (5% de la pop en kg)
  // min 500 kg pour garantir que chaque ville est non-triviale pour le routeur
  const demand = Math.max(500, Math.round(pop * f * 0.05));
  // Type d'aide dominant (le plus urgent selon niveau de destruction)
  const aidType = dlvl >= 4 ? 'search_rescue' : dlvl >= 3 ? 'medical' : 'food';
  return { demand, demands, aidType };
}

// ── Helpers ────────────────────────────────────────────────────────────────────
/**
 * Crée un dépôt logistique (capitale régionale — hub Protection Civile)
 */
const depot = (nom, region, lng, lat, pop = 0) => ({
  nom, region,
  location: { type: 'Point', coordinates: [lng, lat] },
  demand: 0, demands: { food: 0, medical: 0, shelter: 0, search_rescue: 0, general: 0 },
  priority: 10, accessibility: 1.0,
  aidType: 'general', destructionLevel: 0,
  population: pop, isDepot: true,
  timeWindow: { open: 0, close: 1440 },
});

/**
 * Crée une zone cible — tous les types d'aide calculés automatiquement
 * @param {string}  nom
 * @param {string}  region
 * @param {number}  lng        GeoJSON longitude
 * @param {number}  lat        GeoJSON latitude
 * @param {number}  priority   Priorité 1–10
 * @param {number}  acc        Accessibilité 0–1
 * @param {number}  dlvl       Niveau de destruction 0–5
 * @param {number}  pop        Population estimée
 * @param {boolean} heli       Hélicoptère requis
 * @param {number}  twOpen     Fenêtre ouverture (minutes depuis minuit)
 * @param {number}  twClose    Fenêtre fermeture (minutes)
 */
const zone = (nom, region, lng, lat, priority, acc, dlvl, pop,
              heli = false, twOpen = 0, twClose = 600) => {
  const { demand, demands, aidType } = calcDemands(pop, dlvl);
  return {
    nom, region,
    location: { type: 'Point', coordinates: [lng, lat] },
    demand, demands, priority, accessibility: acc,
    aidType, destructionLevel: dlvl,
    population: pop, isDepot: false,
    requiresHelicopter: heli,
    timeWindow: { open: twOpen, close: twClose },
  };
};

// ══════════════════════════════════════════════════════════════════════════════
//  DONNÉES — 12 RÉGIONS DU MAROC
// ══════════════════════════════════════════════════════════════════════════════

const villes = [

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 1 — TANGER-TÉTOUAN-AL HOCEÏMA
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Tanger',       'Tanger-Tétouan-Al Hoceïma', -5.8340, 35.7595, 947952),
  // Zones
  zone('Fnideq',         'Tanger-Tétouan-Al Hoceïma', -5.3500, 35.8500, 5, 0.9,  1,  68000),
  zone('Ksar Sghir',     'Tanger-Tétouan-Al Hoceïma', -5.5667, 35.8333, 5, 0.85,  1,  18000),
  zone('Tétouan',        'Tanger-Tétouan-Al Hoceïma', -5.3684, 35.5785, 6, 0.9,     1, 380787),
  zone('Al Hoceïma',     'Tanger-Tétouan-Al Hoceïma', -3.9372, 35.2517, 6, 0.7,  2,  56716),
  zone('Chefchaouen',    'Tanger-Tétouan-Al Hoceïma', -5.2697, 35.1714, 6, 0.65,     2,  44957),
  zone('Larache',        'Tanger-Tétouan-Al Hoceïma', -6.1550, 35.1932, 6, 0.85,     1, 125008),
  zone('Ouazzane',       'Tanger-Tétouan-Al Hoceïma', -5.5775, 34.7972, 5, 0.8,  1,  57000),
  zone('Ksar El Kebir',  'Tanger-Tétouan-Al Hoceïma', -5.9047, 35.0006, 7, 0.85,     2, 155000),
  zone('Asilah',         'Tanger-Tétouan-Al Hoceïma', -6.0353, 35.4651, 5, 0.85,  1,  31000),
  zone('M\'diq',         'Tanger-Tétouan-Al Hoceïma', -5.3167, 35.6833, 5, 0.9, 1, 36000),
  zone('Martil',         'Tanger-Tétouan-Al Hoceïma', -5.2667, 35.6167, 5, 0.9,     1,  37000),
  zone('Imzouren',       'Tanger-Tétouan-Al Hoceïma', -3.8472, 35.1467, 8, 0.5,  3,  33000),
  zone('Targuist',       'Tanger-Tétouan-Al Hoceïma', -4.3400, 34.9367, 8, 0.45,     3,  16000, false, 0, 480),
  zone('Bni Bouayach',   'Tanger-Tétouan-Al Hoceïma', -3.8833, 35.1167, 7, 0.5,  2,  22000),
  zone('Bab Berred',     'Tanger-Tétouan-Al Hoceïma', -5.1000, 35.0333, 7, 0.4,     3,   8000, false, 0, 480),
  zone('Derdara',        'Tanger-Tétouan-Al Hoceïma', -3.7500, 34.9833, 6, 0.45,  2,  12000),
  zone('Zoumi',          'Tanger-Tétouan-Al Hoceïma', -5.3500, 34.7167, 6, 0.6,     2,  15000),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 2 — L'ORIENTAL
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Oujda',       "L'Oriental", -1.9114, 34.6867, 494252),
  // Zones
  zone('Berkane', "L'Oriental", -2.3200, 34.9200, 6, 0.85, 1, 113948),
  zone('Driouch', "L'Oriental", -3.3960, 34.9810, 5, 0.7, 2, 32000),
  zone('Figuig', "L'Oriental", -1.2286, 32.1086, 7, 0.5, 2, 12645, false, 0, 480),
  zone('Guercif', "L'Oriental", -3.3577, 34.2286, 5, 0.8, 1, 53000),
  zone('Jerada', "L'Oriental", -2.1635, 34.3098, 5, 0.8, 1, 43000),
  zone('Nador', "L'Oriental", -2.9331, 35.1689, 6, 0.85, 1, 161726),
  zone('Taourirt', "L'Oriental", -2.8936, 34.4063, 5, 0.85, 1, 88697),
  zone('Saïdia', "L'Oriental", -2.2333, 35.0833, 5, 0.9, 1, 12000),
  zone('Ahfir', "L'Oriental", -2.0975, 34.9556, 5, 0.85, 1, 40000),
  zone('Aïn Beni Mathar', "L'Oriental", -2.0267, 34.0122, 6, 0.7, 2, 18000),
  zone('Bouarfa', "L'Oriental", -1.9667, 32.5333, 8, 0.6, 3, 20000, false, 0, 480),
  zone('Debdou', "L'Oriental", -3.0294, 34.0267, 7, 0.55, 2, 12000, false, 0, 480),
  zone('Midar', "L'Oriental", -3.5330, 34.9442, 6, 0.6, 2, 15000),
  zone('Zaïo', "L'Oriental", -2.7331, 34.9450, 6, 0.75, 2, 22000),
  zone('Tendrara', "L'Oriental", -2.0200, 33.0544, 8, 0.45, 3, 7000, false, 60, 480),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 3 — FÈS-MEKNÈS
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Fès',           'Fès-Meknès', -5.0078, 34.0181, 1112072),
  // Zones
  zone('Meknès',         'Fès-Meknès', -5.5473, 33.8935, 6, 0.9, 1,  632079),
  zone('Boulemane',      'Fès-Meknès', -4.7333, 33.3667, 6, 0.65,    2,   24000),
  zone('El Hajeb',       'Fès-Meknès', -5.3721, 33.6912, 5, 0.8, 1,   45000),
  zone('Ifrane',         'Fès-Meknès', -5.1125, 33.5228, 5, 0.7, 1,   14659),
  zone('Moulay Yacoub',  'Fès-Meknès', -5.1833, 33.9667, 5, 0.75, 1,   18000),
  zone('Sefrou',         'Fès-Meknès', -4.8331, 33.8307, 5, 0.85,    1,   76000),
  zone('Taounate',       'Fès-Meknès', -4.6394, 34.5386, 6, 0.7,    2,   35000),
  zone('Taza',           'Fès-Meknès', -3.9998, 34.2100, 6, 0.8,    1,  148406),
  zone('Azrou',          'Fès-Meknès', -5.2227, 33.4372, 7, 0.6,    2,   49218),
  zone('Ain Taoujdate',  'Fès-Meknès', -5.2259, 33.9433, 5, 0.85, 1,   30000),
  zone('Moulay Idriss',  'Fès-Meknès', -5.5278, 34.0583, 5, 0.7, 1,   12000),
  zone('Missour',        'Fès-Meknès', -3.9878, 33.0444, 8, 0.5,    3,   23000, false, 0, 480),
  zone('Outat El Haj',   'Fès-Meknès', -3.7064, 33.3595, 7, 0.5, 3,   14000, false, 0, 480),
  zone('Imouzzer Kandar','Fès-Meknès', -5.0083, 33.7333, 6, 0.65,    2,   18000),
  zone('El Menzel',      'Fès-Meknès', -4.5464, 34.2317, 6, 0.6, 2,   12000, false, 60, 480),
  zone('Ribate El Kheir','Fès-Meknès', -4.4167, 33.8333, 7, 0.5,    2,    9000, false, 0, 480),
  zone('Almis Marmoucha','Fès-Meknès', -4.3000, 33.5500, 7, 0.4, 3,    6000, false, 0, 360),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 4 — RABAT-SALÉ-KÉNITRA
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Rabat',         'Rabat-Salé-Kénitra', -6.8416, 34.0209,  577827),
  // Zones
  zone('Salé',           'Rabat-Salé-Kénitra', -6.7981, 34.0378, 6, 0.9, 1,  903485),
  zone('Témara',         'Rabat-Salé-Kénitra', -6.9171, 33.9301, 6, 0.9, 1,  671115),
  zone('Kénitra',        'Rabat-Salé-Kénitra', -6.5802, 34.2610, 6, 0.9,    1,  431282),
  zone('Khémisset',      'Rabat-Salé-Kénitra', -6.0612, 33.8241, 5, 0.85, 1,  131942),
  zone('Sidi Kacem',     'Rabat-Salé-Kénitra', -5.7086, 34.2200, 5, 0.8, 1,   73000),
  zone('Sidi Slimane',   'Rabat-Salé-Kénitra', -5.9244, 34.2700, 5, 0.8,    1,   64000),
  zone('Tiflet',              'Rabat-Salé-Kénitra', -6.3067, 33.8947, 6, 0.85,    1,  67000),
  zone('Sidi Yahia El Gharb', 'Rabat-Salé-Kénitra', -6.3294, 34.3094, 5, 0.8, 1,  28000),
  zone('Mechraa Bel Ksiri',   'Rabat-Salé-Kénitra', -5.9561, 34.5622, 5, 0.8,    1,  24000),
  zone('Lalla Mimouna',       'Rabat-Salé-Kénitra', -6.0833, 34.8500, 5, 0.8, 1,  20000),
  zone('Sidi Allal El Bahraoui','Rabat-Salé-Kénitra',-6.4475, 34.0617, 5, 0.85,   1,  25000),
  zone('Souk El Arbaa',       'Rabat-Salé-Kénitra', -6.0022, 34.6997, 6, 0.8,    1,  55000),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 5 — BÉNI MELLAL-KHÉNIFRA
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Fqih Ben Saleh',   'Béni Mellal-Khénifra', -6.6894, 32.5007, 116000),
  // Zones
  zone('Azilal',         'Béni Mellal-Khénifra', -6.5700, 31.9600, 6, 0.6,     2,  23000),
  zone('Fquih Ben Salah','Béni Mellal-Khénifra', -6.6853, 32.5011, 6, 0.85,     1,  94648),
  zone('Khénifra',       'Béni Mellal-Khénifra', -5.6688, 32.9321, 6, 0.75,  1, 117510),
  zone('Khouribga',      'Béni Mellal-Khénifra', -6.9063, 32.8813, 6, 0.85,     1, 196196),
  zone('Kasba Tadla',       'Béni Mellal-Khénifra', -6.2667, 32.6000, 6, 0.9,     1,  42000),
  zone('Souk Sebt Oulad Nemma','Béni Mellal-Khénifra',-7.0333,32.5833,7,0.85,     2,  48000),
  zone('Afourer',           'Béni Mellal-Khénifra', -6.5330, 32.2167, 9, 0.4,4, 18000, false, 0, 300),
  zone('Zaouiat Cheikh',    'Béni Mellal-Khénifra', -5.9170, 32.5330, 7, 0.5,  3,  21000),
  zone('El Ksiba',          'Béni Mellal-Khénifra', -6.0170, 32.5670, 6, 0.7,     1,  15000),
  zone('Demnate',           'Béni Mellal-Khénifra', -7.0000, 31.7330, 8, 0.5,  3,  31000, false, 0, 420),
  zone('Timoulilt',         'Béni Mellal-Khénifra', -6.4330, 31.8500, 6, 0.7,  2,   8000, false, 120, 540),
  zone('Bzou',              'Béni Mellal-Khénifra', -6.7000, 32.1500, 5, 0.8,     1,  12000),
  zone('Aït Attab',         'Béni Mellal-Khénifra', -6.7170, 32.0330, 9, 0.25,  5,   7200, true,  0, 240),
  zone('Ouaoumana',         'Béni Mellal-Khénifra', -6.5500, 32.1170, 8, 0.3,  4,   9500, false, 0, 300),
  zone('El Borj',           'Béni Mellal-Khénifra', -5.9000, 32.2330, 6, 0.65,     2,  11000),
  zone('Oulad Ayad',        'Béni Mellal-Khénifra', -6.9833, 32.3167, 5, 0.8,  1,  28000),
  zone('Taghzirt',          'Béni Mellal-Khénifra', -6.3833, 31.7500, 7, 0.35,     3,   5000, false, 0, 360),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 6 — CASABLANCA-SETTAT
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Casablanca',  'Casablanca-Settat', -7.5898, 33.5731, 3752000),
  // Zones
  zone('Mohammadia',   'Casablanca-Settat', -7.3836, 33.6861, 6, 0.9, 1,  208612),
  zone('Benslimane',   'Casablanca-Settat', -7.1226, 33.6179, 5, 0.85,    1,   42000),
  zone('Berrechid',    'Casablanca-Settat', -7.5880, 33.2654, 5, 0.9,    1,  139792),
  zone('El Jadida',    'Casablanca-Settat', -8.5077, 33.2549, 6, 0.85, 1,  194934),
  zone('Médiouna',     'Casablanca-Settat', -7.5161, 33.4528, 5, 0.85, 1,   64000),
  zone('Nouaceur',     'Casablanca-Settat', -7.5750, 33.3670, 5, 0.9, 1,   28000),
  zone('Settat',       'Casablanca-Settat', -7.6156, 33.0009, 6, 0.85,    1,  179026),
  zone('Sidi Bennour', 'Casablanca-Settat', -8.4289, 32.6486, 5, 0.8,    1,   72000),
  zone('Azemmour',     'Casablanca-Settat', -8.3417, 33.2833, 6, 0.85, 2,   43000),
  zone('Ben Ahmed',    'Casablanca-Settat', -7.2461, 33.0622, 5, 0.85,    1,   37000),
  zone('Sidi Bouzid',  'Casablanca-Settat', -8.5333, 33.3000, 5, 0.85, 1,   12000),
  zone('Bouskoura',    'Casablanca-Settat', -7.6500, 33.4500, 5, 0.9,    1,   52000),
  zone('El Gara',      'Casablanca-Settat', -7.3000, 32.8333, 5, 0.8,    1,   27000),
  zone('Ouled Said',   'Casablanca-Settat', -8.3667, 32.8167, 5, 0.75, 1,   18000),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 7 — MARRAKECH-SAFI
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Marrakech',            'Marrakech-Safi', -7.9811, 31.6295, 928850),
  // Zones
  zone('Tahannaout',           'Marrakech-Safi', -7.9549, 31.3491, 6, 0.7,    2,   28000),
  zone('El Kelaa des Sraghna', 'Marrakech-Safi', -7.4044, 32.0511, 6, 0.8,    1,  100643),
  zone('Chichaoua',            'Marrakech-Safi', -8.7641, 31.5378, 5, 0.75, 2,   35000),
  zone('Essaouira',            'Marrakech-Safi', -9.7595, 31.5085, 5, 0.8, 1,   77966),
  zone('Ben Guerir',           'Marrakech-Safi', -7.9500, 32.2333, 5, 0.85,    1,   92000),
  zone('Safi',                 'Marrakech-Safi', -9.2374, 32.3008, 6, 0.85,    1,  308508),
  zone('Youssoufia',           'Marrakech-Safi', -8.5281, 32.2464, 5, 0.8, 1,   75000),
  zone('Amizmiz',        'Marrakech-Safi', -8.2333, 31.2167, 9, 0.4, 4,  16000, false, 0, 300),
  zone('Asni',           'Marrakech-Safi', -7.9833, 31.2500, 8, 0.45,       4,   8000, false, 0, 360),
  zone('Imlil',          'Marrakech-Safi', -7.9167, 31.1333, 9, 0.3, 5,   3000, true,  0, 240),
  zone('Sidi Bou Othmane','Marrakech-Safi',-7.9333,32.0667, 5, 0.8,          1,  15000),
  zone('Laattaouia',     'Marrakech-Safi', -8.3281, 32.0333, 5, 0.75,          2,  30000),
  zone('Talmest',        'Marrakech-Safi', -9.3667, 31.8167, 5, 0.7,       1,  12000),
  zone('Sat',            'Marrakech-Safi', -9.0667, 31.9000, 5, 0.75,          1,  10000),
  zone('Aït Benhaddou',  'Marrakech-Safi', -7.1320, 31.0470, 5, 0.6,       2,   5000),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 8 — DRÂA-TAFILALET
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Errachidia', 'Drâa-Tafilalet', -4.4243, 31.9311, 141355),
  // Zones
  zone('Midelt',       'Drâa-Tafilalet', -4.7302, 32.6845, 6, 0.7,    2,  43174),
  zone('Ouarzazate',   'Drâa-Tafilalet', -6.8972, 30.9335, 6, 0.75, 2,  71067),
  zone('Tinghir',      'Drâa-Tafilalet', -5.5317, 31.5149, 7, 0.65,    2,  40000),
  zone('Zagora',       'Drâa-Tafilalet', -5.8381, 30.3291, 7, 0.6,    2,  35178, false, 0, 480),
  zone('Erfoud',          'Drâa-Tafilalet', -4.2361, 31.4378, 8, 0.6,    3,  23000, false, 0, 480),
  zone('Rissani',         'Drâa-Tafilalet', -4.2667, 31.2800, 8, 0.55,    3,  21000, false, 0, 420),
  zone('Boumalne Dadès',  'Drâa-Tafilalet', -5.9833, 31.3667, 8, 0.55, 3,  16000, false, 0, 420),
  zone('Goulmima',        'Drâa-Tafilalet', -4.9667, 31.6833, 7, 0.6,    2,  22000, false, 0, 480),
  zone('Rich',            'Drâa-Tafilalet', -4.5000, 32.2667, 7, 0.55, 3,  11000, false, 60, 480),
  zone('Alnif',           'Drâa-Tafilalet', -5.1667, 31.1167, 8, 0.45,    3,   8000, false, 0, 420),
  zone('Tazzarine',       'Drâa-Tafilalet', -5.5833, 30.7833, 9, 0.4,    4,   7000, false, 0, 360),
  zone('M\'semrir',       'Drâa-Tafilalet', -5.8167, 31.7167, 9, 0.3, 4, 5000, true, 0, 300),
  zone('Merzouga',        'Drâa-Tafilalet', -4.0122, 31.0978, 7, 0.5,    2,   4000, false, 0, 480),
  zone('Tinghir Gorges',  'Drâa-Tafilalet', -5.5000, 31.5500, 8, 0.4, 3,   3500, false, 0, 360),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 9 — SOUSS-MASSA
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Agadir',    'Souss-Massa', -9.5982, 30.4202, 421844),
  // Zones
  zone('Biougra',      'Souss-Massa', -9.2220, 30.2200, 5, 0.8,    1,  32000),
  zone('Inezgane',     'Souss-Massa', -9.5355, 30.3625, 6, 0.9, 1, 128609),
  zone('Tata',         'Souss-Massa', -7.9670, 29.7500, 7, 0.5,    3,  26000, false, 0, 480),
  zone('Taroudant',    'Souss-Massa', -8.8771, 30.4702, 6, 0.75,    1,  80149),
  zone('Tiznit',       'Souss-Massa', -9.7316, 29.6974, 5, 0.8, 1,  74699),
  zone('Aït Melloul',   'Souss-Massa', -9.5000, 30.3333, 6, 0.9, 1, 171847),
  zone('Oulad Teïma',   'Souss-Massa', -9.2178, 30.3856, 5, 0.85,    1,  73000),
  zone('Aourir',        'Souss-Massa', -9.6333, 30.5000, 5, 0.85, 1,  18000),
  zone('Irherm',        'Souss-Massa', -8.4333, 29.9500, 8, 0.4,    3,  12000, false, 0, 420),
  zone('Tafraout',      'Souss-Massa', -8.9750, 29.7167, 8, 0.45, 3,  10000, false, 0, 420),
  zone('Aït Baha',      'Souss-Massa', -9.1500, 30.0667, 7, 0.55,    2,  24000),
  zone('Souk El Had',   'Souss-Massa', -8.6167, 30.5167, 6, 0.7,    2,  18000),
  zone('Massa',         'Souss-Massa', -9.6500, 30.0667, 5, 0.8, 1,  10000),
  zone('Tighmi',        'Souss-Massa', -8.7167, 29.8500, 8, 0.35,    3,   6000, false, 0, 360),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 10 — GUELMIM-OUED NOUN
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Guelmim',  'Guelmim-Oued Noun',-10.0576, 28.9870, 118318),
  // Zones
  zone('Assa',         'Guelmim-Oued Noun',  -9.4330, 28.6000, 7, 0.5,    2,  18000, false, 0, 480),
  zone('Sidi Ifni',    'Guelmim-Oued Noun', -10.1728, 29.3797, 6, 0.7, 2,  19789),
  zone('Tan-Tan',      'Guelmim-Oued Noun', -11.1024, 28.4380, 6, 0.7,    2,  73077, false, 0, 480),
  zone('Zag',         'Guelmim-Oued Noun',  -9.3330, 28.0667, 8, 0.5,    3,   8000, false, 0, 480),
  zone('Tighmert',    'Guelmim-Oued Noun', -10.1833, 29.2000, 6, 0.6, 2,   5000),
  zone('Bouizakarne', 'Guelmim-Oued Noun',  -9.7167, 29.1667, 7, 0.65,    2,  20000, false, 60, 480),
  zone('Fask',        'Guelmim-Oued Noun',  -9.5667, 28.4667, 7, 0.45,    3,   5000, false, 0, 420),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 11 — LAÂYOUNE-SAKIA EL HAMRA
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Laâyoune',  'Laâyoune-Sakia El Hamra', -13.1625, 27.1253, 217732),
  // Zones
  zone('Boujdour',     'Laâyoune-Sakia El Hamra', -14.4851, 26.1277, 7, 0.6,    2,  47696, false, 0, 480),
  zone('Es-Semara',    'Laâyoune-Sakia El Hamra', -11.6700, 26.7400, 7, 0.6, 2,  46000, false, 0, 480),
  zone('Tarfaya',      'Laâyoune-Sakia El Hamra', -12.9167, 27.9333, 6, 0.65, 2,   8600, false, 0, 480),
  zone('Foum El Oued', 'Laâyoune-Sakia El Hamra', -13.1000, 27.0000, 8, 0.65,    3,  11000, false, 0, 480),
  zone('Akhfennir',    'Laâyoune-Sakia El Hamra', -14.2167, 28.7667, 9, 0.5, 3,   3000, false, 0, 420),
  zone('Haouza',       'Laâyoune-Sakia El Hamra', -13.5833, 27.4667, 8, 0.55,    3,   4000, false, 0, 480),

  // ──────────────────────────────────────────────────────────────────────────
  //  RÉGION 12 — DAKHLA-OUED ED-DAHAB
  // ──────────────────────────────────────────────────────────────────────────
  // Dépôt régional (1 — capitale régionale)
  depot('Dakhla',   'Dakhla-Oued Ed-Dahab', -15.9340, 23.7154, 106277),
  // Zones
  zone('Aousserd',     'Dakhla-Oued Ed-Dahab', -14.3333, 22.9000, 8, 0.35,    3,   8000, true,  0, 420),
  zone('Bir Gandouz',  'Dakhla-Oued Ed-Dahab', -16.4833, 21.6667, 9, 0.4,    3,   2000, true,  0, 360),
  zone('Imlili',       'Dakhla-Oued Ed-Dahab', -16.0667, 23.2333, 8, 0.45, 3,   3000, false, 0, 480),
  zone('Lagouira',     'Dakhla-Oued Ed-Dahab', -17.0667, 20.7833,10, 0.3,    4,   1500, true,  0, 300),
];

// ══════════════════════════════════════════════════════════════════════════════
//  SEED
// ══════════════════════════════════════════════════════════════════════════════
async function seed() {
  try {
    await mongoose.connect(process.env.DATABASE_URI);
    console.log('✔ Connecté à MongoDB.');

    await Ville.deleteMany({});
    console.log('✔ Collection villes réinitialisée.\n');

    const inserted = await Ville.insertMany(villes);

    const depots    = inserted.filter((v) => v.isDepot);
    const zones     = inserted.filter((v) => !v.isDepot);
    const critiques = inserted.filter((v) => v.destructionLevel >= 4);
    const regions   = [...new Set(inserted.map((v) => v.region))].sort();

    console.log(`✔ ${inserted.length} localités insérées (${depots.length} dépôts + ${zones.length} zones)\n`);
    console.log(`Zones critiques (niv ≥ 4, ${critiques.length}) :`);
    critiques.forEach((v) => console.log(`  • ${v.nom} [${v.region}]`));

    console.log(`\nCouverture par région (${regions.length}/12) :`);
    regions.forEach((r) => {
      const d = inserted.filter((v) => v.region === r && v.isDepot).length;
      const z = inserted.filter((v) => v.region === r && !v.isDepot).length;
      const flag = d !== 1 ? ' ⚠ ATTENTION: doit avoir exactement 1 dépôt' : '';
      console.log(`  • ${r.padEnd(40)} ${d} dépôt  ${z} zones${flag}`);
    });
  } catch (err) {
    console.error('Erreur seed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();
