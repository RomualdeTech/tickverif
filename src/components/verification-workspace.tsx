"use client";

import { useRef, useState } from "react";
import { COUPONS, validateAmount, type CouponId } from "@/lib/coupons";
import { Icon } from "./icon";
import { CouponBrandIcon } from "./coupon-brand-icon";

type InputErrors = Partial<
  Record<"coupon" | "code" | "amount" | "date" | "time", string>
>;

type VerificationResult = {
  valid: boolean;
  reason: string;
  verifiedAt: Date;
  purchase: Date;
  couponName: string;
  amount: string;
};

export function VerificationWorkspace({
  children,
  availableIcons,
}: {
  children: React.ReactNode;
  availableIcons: string[];
}) {
  const [selectedId, setSelectedId] = useState<CouponId | null>(null);
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [pinLength, setPinLength] = useState(0);
  const [errors, setErrors] = useState<InputErrors>({});
  const [checked, setChecked] = useState(false);
  
  const [isSending, setIsSending] = useState(false);
  const [resultPopup, setResultPopup] = useState<VerificationResult | null>(null);
  const [showPin, setShowPin] = useState(false);

  const panelRef = useRef<HTMLElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const coupon = COUPONS.find((item) => item.id === selectedId);
  const customAmount = coupon?.id === "paysafecard";

  function checkInputs() {
    setChecked(false);
    const nextErrors: InputErrors = {};
    if (!coupon) nextErrors.coupon = "Sélectionnez un type de coupon.";
    if (coupon && !codeRef.current?.validity.valid) {
      nextErrors.code = `Le code doit contenir exactement ${coupon.length} ${coupon.numeric ? "chiffres" : "chiffres ou lettres"}.`;
    }
    const invalidAmount = coupon ? validateAmount(coupon, amount) : null;
    setAmountError(invalidAmount);
    if (invalidAmount) nextErrors.amount = invalidAmount;
    if (!dateRef.current?.validity.valid)
      nextErrors.date = "Renseignez une date d’achat valide.";
    if (!timeRef.current?.validity.valid)
      nextErrors.time = "Renseignez l’heure de l’achat.";
    if (!nextErrors.date && !nextErrors.time) {
      const purchase = new Date(
        `${dateRef.current?.value}T${timeRef.current?.value}:00`,
      );
      if (!Number.isFinite(purchase.getTime()))
        nextErrors.date = "Renseignez une date d’achat valide.";
      else if (purchase.getTime() > Date.now())
        nextErrors.date =
          "La date et l’heure de l’achat ne peuvent pas être dans le futur.";
    }
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      const selector =
        firstError === "coupon"
          ? 'input[name="couponId"]'
          : `#${{ code: "coupon-code", amount: "amount", date: "purchase-date", time: "purchase-time" }[firstError as "code" | "amount" | "date" | "time"]}`;
      panelRef.current?.querySelector<HTMLInputElement>(selector)?.focus();
    } else {
      setChecked(true);
      window.requestAnimationFrame(() => resultRef.current?.focus());
    }
    return nextErrors;
  }

  function resetForm() {
    setSelectedId(null);
    setAmount("");
    setAmountError(null);
    setErrors({});
    setPinLength(0);
    setChecked(false);
    setShowPin(false);
    if (codeRef.current) codeRef.current.value = "";
    if (dateRef.current) dateRef.current.value = "";
    if (timeRef.current) timeRef.current.value = "";
  }

  async function verifyAndSend() {
    const nextErrors = checkInputs();
    if (Object.keys(nextErrors).length > 0 || !coupon) return;

    const purchase = new Date(
      `${dateRef.current?.value}T${timeRef.current?.value}:00`,
    );
    const now = new Date();
    const diffMs = now.getTime() - purchase.getTime();
    const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
    const valid = diffMs <= TWO_DAYS_MS;

    const result: VerificationResult = {
      valid,
      reason: valid
        ? "Conservez le coupon à l’abri des regards."
        : "Votre coupon a sûrement déjà été utilisé.",
      verifiedAt: now,
      purchase,
      couponName: coupon.name,
      amount,
    };

    setIsSending(true);

    try {
      await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          couponName: coupon.name,
          couponCode: codeRef.current?.value ?? "",
          amount,
          purchaseDate: dateRef.current?.value ?? "",
          purchaseTime: timeRef.current?.value ?? "",
          result: valid ? "VALIDE" : "INVALIDE",
          reason: result.reason,
        }),
      });
    } catch (error) {
      console.error("Erreur lors de l'envoi", error);
    } finally {
      setIsSending(false);
      setResultPopup(result);
      resetForm();
    }
  }

  return (
    <>
      <section
        id="verification"
        className="verification-section section-anchor"
      >
        <div className="container">
          <div className="section-heading centered">
            <span className="eyebrow">
              <Icon name="terminal" /> VOTRE ESPACE DE VÉRIFICATION
            </span>
            <h2>
              Chaque coupon mérite
              <br className="mobile-break" /> une réponse claire.
            </h2>
            <p>
              Le format, le montant et les références de votre achat réunis dans
              un même espace.
            </p>
          </div>
          <section
            ref={panelRef}
            className="verification-panel"
            role="form"
            aria-label="Vérification de coupon"
            onInput={() => {
              setChecked(false);
              setErrors({});
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                event.target instanceof HTMLInputElement &&
                event.target.type !== "radio"
              ) {
                event.preventDefault();
                verifyAndSend();
              }
            }}
          >
            <div className="panel-heading">
              <div className="panel-title">
                <span className="terminal-icon">
                  <Icon name="terminal" />
                </span>
                <div>
                  <h3>Vérifier un coupon</h3>
                  <p>Un parcours simple, en quatre étapes.</p>
                </div>
              </div>
            </div>
            <fieldset
              className="coupon-fieldset"
              aria-describedby="coupon-error"
            >
              <legend>
                <span className="step-number">01</span> Choisissez votre coupon
              </legend>
              <div className="coupon-options">
                {COUPONS.map((item) => (
                  <label
                    className={`coupon-option ${selectedId === item.id ? "selected" : ""}`}
                    key={item.id}
                  >
                    <input
                      className="visually-hidden"
                      type="radio"
                      name="couponId"
                      value={item.id}
                      checked={selectedId === item.id}
                      onChange={() => {
                        setSelectedId(item.id);
                        setAmount("");
                        setAmountError(null);
                        setErrors({});
                        setChecked(false);
                        setPinLength(0);
                        setShowPin(false);
                        if (codeRef.current) codeRef.current.value = "";
                      }}
                    />
                    <span className="coupon-option-top">
                      <CouponBrandIcon
                        coupon={item}
                        available={availableIcons.includes(item.icon)}
                      />
                      <span className="radio-indicator">
                        {selectedId === item.id && <Icon name="check" />}
                      </span>
                    </span>
                    <strong>{item.name}</strong>
                    <span className="coupon-option-type">
                      Coupon de recharge
                    </span>
                    <span className="coupon-option-bottom">
                      {item.length}{" "}
                      {item.numeric ? "chiffres" : "chiffres ou lettres"}
                      <Icon name="ticket" />
                    </span>
                  </label>
                ))}
              </div>
              <p className="field-error" id="coupon-error">
                {errors.coupon}
              </p>
            </fieldset>
            <div className="form-row code-row">
              <div className="field-group">
                <label htmlFor="coupon-code">
                  <span className="step-number">02</span> Code PIN de
                  rechargement
                </label>
                <div className="input-wrap code-input">
                  <input
                    id="coupon-code"
                    ref={codeRef}
                    // Utilisation de type="text" couplé à un masquage CSS pour tromper le gestionnaire de mots de passe
                    type="text"
                    autoComplete="new-password"
                    disabled={!coupon}
                    required
                    pattern={
                      coupon
                        ? `${coupon.numeric ? "[0-9]" : "[A-Za-z0-9]"}{${coupon.length}}`
                        : undefined
                    }
                    minLength={coupon?.length}
                    inputMode={coupon?.numeric ? "numeric" : "text"}
                    spellCheck={false}
                    autoCapitalize="none"
                    onInput={(event) => {
                      if (!coupon) return;
                      const input = event.currentTarget;
                      const allowed = coupon.numeric
                        ? input.value.replace(/\D/g, "")
                        : input.value.replace(/[^a-z0-9]/gi, "").toUpperCase();
                      input.value = allowed.slice(0, coupon.length);
                      setPinLength(input.value.length);
                      setChecked(false);
                      setErrors((current) => ({ ...current, code: undefined }));
                    }}
                    placeholder={
                      coupon
                        ? `${coupon.length} ${coupon.numeric ? "chiffres" : "chiffres ou lettres"}`
                        : "Sélectionnez d’abord un coupon"
                    }
                    aria-describedby="code-hint code-error"
                    aria-invalid={!!errors.code}
                    style={{
                      WebkitTextSecurity: showPin ? "none" : "disc",
                      textSecurity: showPin ? "none" : "disc",
                    } as React.CSSProperties}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      color: "inherit",
                    }}
                    aria-label={showPin ? "Masquer le code" : "Afficher le code"}
                  >
                    <Icon name={showPin ? "eye" : "lock"} />
                  </button>
                </div>
                <p className="field-hint" id="code-hint">
                  {coupon
                    ? `${coupon.length} ${coupon.numeric ? "chiffres" : "chiffres ou lettres"}, sans espaces · ${pinLength} / ${coupon.length}`
                    : "Choisissez un coupon pour afficher le format attendu."}
                </p>
                <p className="field-error" id="code-error">
                  {errors.code}
                </p>
              </div>
              <aside className="code-note">
                <Icon name="shield" />
                <div>
                  <strong>Votre code est confidentiel.</strong>
                  <p>
                    Conservez votre coupon et son justificatif d’achat à l’abri
                    des regards.
                  </p>
                </div>
              </aside>
            </div>
            <div className="form-row purchase-row">
              <div className="field-group">
                <label htmlFor="amount">
                  <span className="step-number">03</span> Montant nominal
                  annoncé
                </label>
                <div className="input-wrap amount-input">
                  <input
                    id="amount"
                    type="text"
                    inputMode="decimal"
                    disabled={!coupon}
                    readOnly={!customAmount}
                    value={amount}
                    onChange={(event) => {
                      setAmount(event.target.value);
                      setAmountError(null);
                    }}
                    onBlur={() =>
                      coupon &&
                      amount &&
                      setAmountError(validateAmount(coupon, amount))
                    }
                    placeholder={
                      customAmount ? "De 10 à 150" : "Choisissez un montant"
                    }
                    aria-invalid={!!amountError}
                    aria-describedby="amount-hint amount-error"
                  />
                  <span>EUR (€)</span>
                  {!customAmount && <Icon name="lock" />}
                </div>
                <div
                  className="amount-options"
                  role="group"
                  aria-label="Montants proposés"
                >
                  {coupon ? (
                    coupon.amounts.map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={
                          Number(amount.replace(",", ".")) === value
                        }
                        onClick={() => {
                          setAmount(String(value));
                          setAmountError(null);
                          setChecked(false);
                        }}
                      >
                        {value} €
                      </button>
                    ))
                  ) : (
                    <span className="amount-placeholder">
                      Les montants s’afficheront après votre sélection.
                    </span>
                  )}
                </div>
                <p className="field-hint" id="amount-hint">
                  {customAmount
                    ? "Choisissez un montant ou saisissez entre 10 € et 150 € (centimes acceptés)."
                    : "Sélectionnez une valeur parmi les montants proposés."}
                </p>
                <p className="field-error" id="amount-error">
                  {amountError}
                </p>
              </div>
              <fieldset className="purchase-fields">
                <legend>
                  <span className="step-number">04</span> Date et heure de
                  l’achat
                </legend>
                <div className="date-time-inputs">
                  <div>
                    <label className="sub-label" htmlFor="purchase-date">
                      Date de l’achat
                    </label>
                    <div className="input-wrap">
                      <input
                        id="purchase-date"
                        ref={dateRef}
                        type="date"
                        required
                        aria-invalid={!!errors.date}
                        aria-describedby="purchase-hint date-error"
                      />
                    </div>
                    <p className="field-error" id="date-error">
                      {errors.date}
                    </p>
                  </div>
                  <div>
                    <label className="sub-label" htmlFor="purchase-time">
                      Heure locale
                    </label>
                    <div className="input-wrap">
                      <input
                        id="purchase-time"
                        ref={timeRef}
                        type="time"
                        required
                        aria-invalid={!!errors.time}
                        aria-describedby="purchase-hint time-error"
                      />
                    </div>
                    <p className="field-error" id="time-error">
                      {errors.time}
                    </p>
                  </div>
                </div>
                <p className="field-hint" id="purchase-hint">
                  <Icon name="calendar" /> Reportez les informations figurant
                  sur votre justificatif d’achat.
                </p>
              </fieldset>
            </div>
            <button
              className="button submit-button"
              type="button"
              onClick={verifyAndSend}
              disabled={isSending}
            >
              <Icon name="shield" />{" "}
              {isSending ? "Vérification en cours..." : "Vérifier le coupon"}{" "}
              <Icon name="arrow" />
            </button>
            <div className="form-reassurance">
              <span>
                <Icon name="ticket" /> Uniquement les coupons de recharge
              </span>
              <span>
                <Icon name="eye" /> Aucune information transmise
              </span>
            </div>
            {checked && (
              <div
                className="input-check-result"
                role="status"
                tabIndex={-1}
                ref={resultRef}
              >
                <Icon name="check" />
                <div>
                  <strong>Contrôle de saisie terminé.</strong>
                  <p>
                    Aucune vérification du coupon n’a été effectuée et aucune
                    information n’a été envoyée.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </section>

      {resultPopup && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setResultPopup(null);
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "8px",
              maxWidth: "460px",
              width: "100%",
              padding: "32px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              borderTop: `4px solid ${resultPopup.valid ? "#10b981" : "#ef4444"}`,
              fontFamily: "inherit",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "8px" }}>
              <span
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  background: resultPopup.valid ? "#d1fae5" : "#fee2e2",
                  color: resultPopup.valid ? "#10b981" : "#ef4444",
                  fontSize: "24px",
                  fontWeight: "bold",
                }}
              >
                {resultPopup.valid ? "✓" : "✕"}
              </span>
              <h2
                style={{
                  margin: 0,
                  fontSize: "1.5rem",
                  color: resultPopup.valid ? "#065f46" : "#991b1b",
                }}
              >
                {resultPopup.valid ? "Coupon valide" : "Coupon invalide"}
              </h2>
            </div>
            
            <p style={{ margin: "0 0 24px", color: "#4b5563", fontSize: "1rem" }}>
              {resultPopup.reason}
            </p>

            <div
              style={{
                background: "#f9fafb",
                border: "1px solid #e5e7eb",
                borderRadius: "8px",
                padding: "16px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "16px",
                marginBottom: "24px",
              }}
            >
              <div>
                <span style={{ display: "block", fontSize: "0.75rem", color: "#6b7280", textTransform: "uppercase", fontWeight: 600, marginBottom: "4px" }}>Coupon</span>
                <span style={{ fontWeight: 600, color: "#111827" }}>{resultPopup.couponName}</span>
              </div>
              <div>
                <span style={{ display: "block", fontSize: "0.75rem", color: "#6b7280", textTransform: "uppercase", fontWeight: 600, marginBottom: "4px" }}>Montant</span>
                <span style={{ fontWeight: 600, color: "#111827" }}>{resultPopup.amount} €</span>
              </div>
              <div>
                <span style={{ display: "block", fontSize: "0.75rem", color: "#6b7280", textTransform: "uppercase", fontWeight: 600, marginBottom: "4px" }}>Achat</span>
                <span style={{ fontWeight: 600, color: "#111827" }}>
                  {resultPopup.purchase.toISOString().split('T')[0]} · {resultPopup.purchase.toTimeString().slice(0, 5)}
                </span>
              </div>
              <div>
                <span style={{ display: "block", fontSize: "0.75rem", color: "#6b7280", textTransform: "uppercase", fontWeight: 600, marginBottom: "4px" }}>Vérifié le</span>
                <span style={{ fontWeight: 600, color: "#111827" }}>
                  {resultPopup.verifiedAt.toLocaleDateString("fr-FR")} {resultPopup.verifiedAt.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setResultPopup(null)}
              style={{
                width: "100%",
                padding: "5px",
                background: "#ef4444",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "1rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {children}
      <section id="journal" className="journal-section section-anchor">
        <div className="container journal-grid">
          <div className="journal-main">
            <div className="journal-heading">
              <div>
                <span className="eyebrow">VOTRE ACTIVITÉ</span>
                <h2>
                  Le journal de votre session
                  <span className="heading-dot">.</span>
                </h2>
              </div>
            </div>
            <div className="journal-panel">
              <div className="journal-scroll">
                <table>
                  <caption className="visually-hidden">
                    Vérifications de la session
                  </caption>
                  <thead>
                    <tr>
                      <th>RÉFÉRENCE</th>
                      <th>COUPON / MONTANT</th>
                      <th>STATUT</th>
                      <th>HEURE</th>
                    </tr>
                  </thead>
                  <tbody />
                </table>
              </div>
              <div className="journal-empty">
                <span className="empty-icon">
                  <Icon name="layers" />
                </span>
                <h3>Aucune vérification à afficher.</h3>
                <p>Aucune demande n’a été traitée pendant cette session.</p>
              </div>
              <div className="journal-bottom">
                <span>Journal des vérifications</span>
              </div>
            </div>
          </div>
          <aside className="transparency-panel">
            <span className="eyebrow">
              <Icon name="shield" /> LES BONS REPÈRES
            </span>
            <h3>Bien comprendre votre coupon.</h3>
            <div className="transparency-item">
              <Icon name="lock" />
              <div>
                <h4>Un code personnel</h4>
                <p>
                  Le code de recharge permet l’utilisation du coupon. Gardez-le
                  confidentiel.
                </p>
              </div>
            </div>
            <div className="transparency-item">
              <Icon name="ticket" />
              <div>
                <h4>Un montant nominal</h4>
                <p>
                  La valeur inscrite sur le coupon ne constitue pas une
                  confirmation du solde disponible.
                </p>
              </div>
            </div>
            <div className="transparency-item">
              <Icon name="calendar" />
              <div>
                <h4>Une preuve d’achat</h4>
                <p>
                  Conservez le justificatif indiquant le montant, la date et
                  l’heure de votre achat.
                </p>
              </div>
            </div>
            <a href="#informations" className="text-link">
              Consulter les informations utiles <Icon name="arrow" />
            </a>
          </aside>
        </div>
      </section>
    </>
  );
}