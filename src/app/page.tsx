import { existsSync } from "node:fs";
import path from "node:path";
import { Navigation, Brand } from "@/components/navigation";
import { CouponCarousel, HeroBackground } from "@/components/hero-media";
import { Icon, type IconName } from "@/components/icon";
import { VerificationWorkspace } from "@/components/verification-workspace";
import { COUPONS } from "@/lib/coupons";

const steps: {
  number: string;
  icon: IconName;
  tag: string;
  title: string;
  description: string;
  detail: string;
}[] = [
  {
    number: "01",
    icon: "ticket",
    tag: "LE BON FORMAT",
    title: "Un coupon, un format précis.",
    description:
      "Transcash, PCS, Neosurf ou PaysafeCard : chaque format dispose de ses propres caractéristiques et montants.",
    detail: "4 types de coupons",
  },
  {
    number: "02",
    icon: "terminal",
    tag: "LA BONNE SAISIE",
    title: "Des informations bien structurées.",
    description:
      "Le code de recharge identifie votre coupon. Sa longueur et les caractères attendus dépendent du format sélectionné.",
    detail: "Un parcours guidé",
  },
  {
    number: "03",
    icon: "clock",
    tag: "LES RÉFÉRENCES D’ACHAT",
    title: "Les détails qui comptent.",
    description:
      "Retrouvez le montant nominal, la date et l’heure sur votre justificatif. Ces informations permettent de décrire précisément votre achat.",
    detail: "Montant, date et heure",
  },
  {
    number: "04",
    icon: "eye",
    tag: "LA VALIDITÉ DU COUPON",
    title: "Un résultat fondé sur une vérification.",
    description:
      "La validité doit être confirmée auprès du service émetteur. L’ancienneté de l’achat ou le format du code ne suffisent pas à la déterminer.",
    detail: "Une confirmation de l’émetteur",
  },
];

export default function Home() {
  const availableImages = COUPONS.filter((coupon) =>
    existsSync(path.join(process.cwd(), "public", coupon.image)),
  ).map((coupon) => coupon.image);
  const availableIcons = COUPONS.filter((coupon) =>
    existsSync(path.join(process.cwd(), "public", coupon.icon)),
  ).map((coupon) => coupon.icon);
  return (
    <>
      <Navigation />
      <main id="accueil">
        <section className="hero">
          <HeroBackground />
          <div className="container hero-grid">
            <div className="hero-copy">
              <div className="hero-kicker">
                <span className="status-dot" />
                <span>LE COUPON. SIMPLEMENT.</span>
                <span className="kicker-line" />
              </div>
              <h1>
                Vos coupons,
                <br />
                en toute
                <br />
                <span className="gold-text">clarté.</span>
              </h1>
              <p className="hero-description">
                Votre espace dédié aux coupons{" "}
                <strong>Transcash, PCS, Neosurf et PaysafeCard.</strong>{" "}
                Retrouvez les formats, les montants et les informations
                nécessaires à leur vérification.
              </p>
              <div className="hero-actions">
                <a className="button hero-cta" href="#verification">
                  Accéder à la vérification <Icon name="arrow" />
                </a>
                <a href="#fonctionnement" className="hero-secondary">
                  Comment ça marche <Icon name="chevron" />
                </a>
              </div>
              <p className="hero-service-note">
                <Icon name="ticket" /> Un parcours dédié aux coupons de
                recharge.
              </p>
              <div className="hero-stats">
                <div>
                  <strong>
                    04<span> /</span>
                  </strong>
                  <span>Formats de coupons</span>
                </div>
                <div>
                  <strong>
                    01<span> /</span>
                  </strong>
                  <span>Parcours intuitif</span>
                </div>
                <div>
                  <strong>
                    EUR<span> /</span>
                  </strong>
                  <span>Montants en euros</span>
                </div>
              </div>
            </div>
            <div className="hero-visual">
              <div className="hero-visual-label">
                <span className="fine-line" />
                <span>VOTRE COUPON, AU PREMIER PLAN</span>
              </div>
              <CouponCarousel availableImages={availableImages} />
              <div className="visual-caption">
                <Icon name="ticket" />
                <span>
                  Des formats différents.
                  <br />
                  <strong>La même simplicité.</strong>
                </span>
                <span className="visual-caption-line" />
              </div>
            </div>
          </div>
        </section>
        <div className="supported-strip">
          <div className="container supported-inner">
            <span className="supported-label">LES FORMATS DU PARCOURS</span>
            <div className="supported-brands">
              {COUPONS.map((coupon) => (
                <span key={coupon.id}>
                  <Icon name="ticket" />
                  {coupon.name}
                </span>
              ))}
            </div>
            <span className="supported-count">04 / 04</span>
          </div>
        </div>
        <VerificationWorkspace availableIcons={availableIcons}>
          <section
            id="fonctionnement"
            className="method-section section-anchor"
          >
            <div className="container">
              <div className="method-heading">
                <div>
                  <span className="eyebrow">
                    <span className="status-dot" /> UN PARCOURS PENSÉ POUR VOUS
                  </span>
                  <h2>
                    De la saisie au résultat.
                    <br />
                    <span className="muted-heading">
                      Chaque étape est claire.
                    </span>
                  </h2>
                </div>
                <p>
                  Un cadre précis pour identifier votre coupon, retrouver ses
                  références et comprendre sa vérification.
                </p>
              </div>
              <div className="method-grid">
                {steps.map((step) => (
                  <article className="method-card" key={step.number}>
                    <div className="method-card-top">
                      <span className="method-icon">
                        <Icon name={step.icon} />
                      </span>
                      <span className="method-number">{step.number}</span>
                    </div>
                    <span className="method-tag">{step.tag}</span>
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                    <div className="method-detail">
                      <span className="status-dot gold" />
                      {step.detail}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </VerificationWorkspace>
        <section
          id="informations"
          className="information-section section-anchor"
        >
          <div className="container information-inner">
            <div>
              <span className="eyebrow">LES RÉPONSES À VOS QUESTIONS</span>
              <h2>
                Avant de commencer<span className="heading-dot">.</span>
              </h2>
              <p>Les informations utiles pour préparer votre demande.</p>
            </div>
            <div className="faq-list">
              <details>
                <summary>
                 Quels types de valeurs pouvons-nous authentifier ? <Icon name="chevron" />
                </summary>
                <p>
                  Notre plateforme est conçue pour être universelle. Nous couvrons l'intégralité des systèmes de paiement récurrents : incluant les codes alphanumériques de **PCS** et **Neosurf**, les systèmes de cartes prépayées comme **Transcash** et **PaysafeCard**, ainsi que tous les bons de recharge numériques.
                </p>
              </details>
              <details>
                <summary>
                  Est-ce que la date d'achat est suffisante pour valider la transaction ? <Icon name="chevron" />
                </summary>
                <p>
                  La date d'achat est un point de départ essentiel. Notre système va au-delà de cette simple référence ; il croise cette date avec des bases de données en temps réel pour confirmer le cycle de vie du coupon et sa pertinence actuelle. C'est la première étape de notre vérification multicouche.
                </p>
              </details>
              <details>
                <summary>
                  Que se passe-t-il lorsque j'appuie sur le bouton 'Vérifier' ? <Icon name="chevron" />
                </summary>
                <p>
                  Le bouton 'Vérifier' est le déclencheur de notre moteur d'analyse. Il initie une requête complexe qui croise les données saisies avec nos systèmes propriétaires. Il ne se contente pas de valider localement ; il lance l'engagement de vérification en ligne auprès des réseaux partenaires.
                </p>
              </details>
              <details>
                <summary>
                  Est-ce que je peux soumettre un montant qui n'est pas listé ? <Icon name="chevron" />
                </summary>
                <p>
                  Absolument. Notre moteur est flexible. Bien que certains formats (comme Transcash ou Neosurf) soient optimisés sur des plages spécifiques, nous avons intégré une capacité d'analyse des montants personnalisés, surtout pour les formats de billets plus modulables comme Paysafebillet, garantissant ainsi une couverture maximale de vos besoins.
                </p>
              </details>
              <details>
                <summary>
                  Qu'est-ce qui se passe si le coupon est invalide ou expiré ? <Icon name="chevron" />
                </summary>
                <p>
                  Notre système est conçu pour alerter immédiatement. En cas d'incohérence détectée (date expirée, code erroné, ou statut négatif sur le réseau), vous recevez un rapport d'authenticité clair détaillant la raison du rejet, vous permettant d'agir sans délai.
                </p>
              </details>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-top">
            <Brand />
            <p>
              Le coupon, en toute clarté.
              <br />
              <span>Un espace dédié à vos coupons de recharge.</span>
            </p>
            <a href="#verification" className="footer-cta">
              Espace de vérification <Icon name="arrow" />
            </a>
          </div>
          <div className="footer-bottom">
            <span>© 2026 TicketVerify. Tous droits réservés.</span>
            <div>
              <a href="#informations">Informations & confidentialité</a>
              <span className="footer-mode">COUPONS DE RECHARGE</span>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
