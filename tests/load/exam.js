// Test de charge LOCAL de l'examen blanc (make load), avec k6.
//
// Ce test tourne sur le poste de développement, contre la pile Docker locale :
// il ne mesure pas N04 (5 000 examens simultanés sur l'infrastructure de
// production). Il sert à repérer une régression et à donner un ordre de
// grandeur. Résultats et limites : docs/EXPLOITATION.md, « Test de charge ».
//
// Parcours d'un candidat : page de l'examen (questions rendues par le
// serveur), module hors ligne du pays (API), puis réflexion.
import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE_URL || "http://localhost:8080";
const PEAK = Number(__ENV.PEAK_VUS || 100);

export const options = {
  scenarios: {
    exam: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: PEAK },
        { duration: "2m", target: PEAK },
        { duration: "20s", target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: {
    // Seuil de N04, appliqué ici à titre indicatif.
    "http_req_duration{kind:api}": ["p(95)<500"],
    "http_req_duration{kind:page}": ["p(95)<1500"],
    checks: ["rate>0.99"],
    http_req_failed: ["rate<0.01"],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "max"],
};

const COUNTRIES = ["fr", "de", "it", "es", "nl"];

export default function candidate() {
  const country = COUNTRIES[__VU % COUNTRIES.length];
  const page = http.get(`${BASE}/fr/${country}/exam`, {
    tags: { kind: "page", name: "exam page" },
  });
  check(page, { "page de l'examen : 200": (r) => r.status === 200 });

  const offline = http.get(`${BASE}/api/v1/modules/${country}?locale=fr`, {
    tags: { kind: "api", name: "module" },
  });
  check(offline, { "module : 200": (r) => r.status === 200 });

  // Un candidat lit la question avant de répondre.
  sleep(3 + Math.random() * 4);
}
