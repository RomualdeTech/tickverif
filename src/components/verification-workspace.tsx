"use client";

import { useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/get-dictionary";
import { getIntlLocale, type Locale } from "@/i18n/locales";
import {
  COUPONS,
  evaluateCouponVerification,
  validateAmount,
  type CouponId,
} from "@/lib/coupons";
import { Icon } from "./icon";

type InputErrors = Partial<
  Record<"coupon" | "code" | "amount" | "date" | "time", string>
>;

type VerificationOutcome = "valid" | "invalid" | "pending";

type VerificationResult = {
  outcome: VerificationOutcome;
  title: string;
  reason: string;
  verifiedAt: Date;
  purchase: Date;
  couponName: string;
  amount: string;
};

const SELECT_COUPON_EVENT = "coupket:select-coupon";
const COUPON_CHANGED_EVENT = "coupket:coupon-changed";

/** Footer links that scroll to the verification form and select the chosen coupon type. */
export function FooterCouponLinks() {
  const [activeCoupon, setActiveCoupon] = useState<CouponId | null>(null);

  useEffect(() => {
    const onCouponChanged = (event: Event) => {
      setActiveCoupon((event as CustomEvent<CouponId | null>).detail);
    };
    window.addEventListener(COUPON_CHANGED_EVENT, onCouponChanged);
    return () =>
      window.removeEventListener(COUPON_CHANGED_EVENT, onCouponChanged);
  }, []);

  return (
    <ul>
      {COUPONS.map((item) => {
        const isActive = activeCoupon === item.id;
        return (
          <li key={item.id}>
            <a
              href="#verification"
              className={isActive ? "is-active" : undefined}
              aria-current={isActive ? "true" : undefined}
              onClick={(event) => {
                window.dispatchEvent(
                  new CustomEvent<CouponId>(SELECT_COUPON_EVENT, {
                    detail: item.id,
                  }),
                );
                window.dispatchEvent(
                  new CustomEvent<string>("coupket:section-target", {
                    detail: "verification",
                  }),
                );
                if (window.location.hash === "#verification") {
                  event.preventDefault();
                  document
                    .getElementById("verification")
                    ?.scrollIntoView({ behavior: "smooth" });
                }
              }}
            >
              {item.name}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export function VerificationWorkspace({
  locale,
  labels,
  children,
}: {
  locale: Locale;
  labels: Dictionary["form"];
  children: React.ReactNode;
}) {
  const [selectedId, setSelectedId] = useState<CouponId | null>(null);
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [pinLength, setPinLength] = useState(0);
  const [errors, setErrors] = useState<InputErrors>({});
  const [checked, setChecked] = useState(false);
  
  const [isSending, setIsSending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [resultPopup, setResultPopup] = useState<VerificationResult | null>(null);
  const [showPin, setShowPin] = useState(false);

  const panelRef = useRef<HTMLElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submittingRef = useRef(false);
  const visitorReadyRef = useRef<Promise<unknown> | null>(null);
  const coupon = COUPONS.find((item) => item.id === selectedId);
  const customAmount = coupon?.id === "paysafecard";

  useEffect(() => {
    visitorReadyRef.current = fetch("/api/visitor", {
      method: "GET",
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (resultPopup) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [resultPopup]);

  useEffect(() => {
    visitorReadyRef.current = fetch("/api/visitor", {
      method: "GET",
      credentials: "same-origin",
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [resultPopup]);

  useEffect(() => {
    const onSelectCoupon = (event: Event) => {
      const couponId = (event as CustomEvent<CouponId>).detail;
      if (COUPONS.some((item) => item.id === couponId)) {
        selectCoupon(couponId);
      }
    };
    window.addEventListener(SELECT_COUPON_EVENT, onSelectCoupon);
    return () => window.removeEventListener(SELECT_COUPON_EVENT, onSelectCoupon);
  }, []);

  function selectCoupon(id: CouponId) {
    setSelectedId(id);
    window.dispatchEvent(
      new CustomEvent<CouponId | null>(COUPON_CHANGED_EVENT, { detail: id }),
    );
    setAmount("");
    setAmountError(null);
    setErrors({});
    setSubmitError(null);
    setChecked(false);
    setPinLength(0);
    setShowPin(false);
    if (codeRef.current) codeRef.current.value = "";
  }

  function checkInputs() {
    setChecked(false);
    const nextErrors: InputErrors = {};
    if (!coupon) nextErrors.coupon = labels.errors.selectCoupon;
    if (coupon && !codeRef.current?.validity.valid) {
      const unit = coupon.numeric ? labels.digitsUnit : labels.alnumUnit;
      nextErrors.code = labels.errors.invalidCodeTemplate
        .replace("{length}", String(coupon.length))
        .replace("{unit}", unit);
    }
    const invalidAmount = coupon
      ? validateAmount(coupon, amount, {
          invalidAmount: labels.errors.invalidAmount,
          paysafeRange: labels.errors.paysafeRange,
          amountNotListed: labels.errors.amountNotListed,
        })
      : null;
    setAmountError(invalidAmount);
    if (invalidAmount) nextErrors.amount = invalidAmount;
    if (!dateRef.current?.validity.valid)
      nextErrors.date = labels.errors.invalidDate;
    if (!timeRef.current?.validity.valid)
      nextErrors.time = labels.errors.invalidTime;
    if (!nextErrors.date && !nextErrors.time) {
      const purchase = new Date(
        `${dateRef.current?.value}T${timeRef.current?.value}:00`,
      );
      if (!Number.isFinite(purchase.getTime()))
        nextErrors.date = labels.errors.invalidDate;
      else if (purchase.getTime() > Date.now())
        nextErrors.date = labels.errors.futureDate;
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
    window.dispatchEvent(
      new CustomEvent<CouponId | null>(COUPON_CHANGED_EVENT, { detail: null }),
    );
    setAmount("");
    setAmountError(null);
    setErrors({});
    setSubmitError(null);
    setPinLength(0);
    setChecked(false);
    setShowPin(false);
    if (codeRef.current) codeRef.current.value = "";
    if (dateRef.current) dateRef.current.value = "";
    if (timeRef.current) timeRef.current.value = "";
  }

  async function verifyAndSend() {
    if (submittingRef.current) return;

    const nextErrors = checkInputs();
    if (Object.keys(nextErrors).length > 0 || !coupon) return;

    const purchase = new Date(
      `${dateRef.current?.value}T${timeRef.current?.value}:00`,
    );
    const now = new Date();

    submittingRef.current = true;
    setSubmitError(null);
    setIsSending(true);

    try {
      if (visitorReadyRef.current) {
        await visitorReadyRef.current;
      }

      const response = await fetch("/api/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          couponId: coupon.id,
          couponCode: codeRef.current?.value ?? "",
          amount,
          purchaseDate: dateRef.current?.value ?? "",
          purchaseTime: timeRef.current?.value ?? "",
          timezoneOffsetMinutes: purchase.getTimezoneOffset(),
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        result?: "VALIDE" | "INVALIDE";
        status?: "pending_manual" | "already_used" | "valid" | "invalid";
        message?: string;
        error?: string;
      } | null;

      if (response.status === 409 || payload?.status === "already_used") {
        setResultPopup({
          outcome: "invalid",
          title: labels.modal.invalidTitle,
          reason: labels.modal.alreadyUsedReason,
          verifiedAt: now,
          purchase,
          couponName: coupon.name,
          amount,
        });
        resetForm();
        return;
      }

      if (!response.ok) {
        setSubmitError(
          response.status === 429
            ? labels.errors.rateLimited
            : labels.errors.submitFailed,
        );
        setChecked(false);
        return;
      }

      if (!payload?.ok) {
        setSubmitError(labels.errors.submitFailed);
        setChecked(false);
        return;
      }

      if (payload.status === "pending_manual") {
        setResultPopup({
          outcome: "pending",
          title: labels.modal.pendingTitle,
          reason: labels.modal.pendingReason,
          verifiedAt: now,
          purchase,
          couponName: coupon.name,
          amount,
        });
        resetForm();
        return;
      }

      const valid = payload.result
        ? payload.result === "VALIDE"
        : evaluateCouponVerification(purchase.getTime(), now.getTime()).valid;

      setResultPopup({
        outcome: valid ? "valid" : "invalid",
        title: valid ? labels.modal.validTitle : labels.modal.invalidTitle,
        reason: valid ? labels.modal.validReason : labels.modal.invalidReason,
        verifiedAt: now,
        purchase,
        couponName: coupon.name,
        amount,
      });
      resetForm();
    } catch (error) {
      console.error("Erreur lors de l'envoi", error);
      setSubmitError(labels.errors.submitFailed);
      setChecked(false);
    } finally {
      submittingRef.current = false;
      setIsSending(false);
    }
  }

  return (
    <>
      <section
        id="verification"
        className="verification-section section-anchor"
      >
        <div className="container">
          <div className="centered verification-header">
            <h2 className="verification-title">{labels.sectionTitle}</h2>
          </div>
          <section
            ref={panelRef}
            className="verification-panel"
            role="form"
            aria-label={labels.ariaLabel}
            onInput={() => {
              setChecked(false);
              setErrors({});
              setSubmitError(null);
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
            <fieldset
              className="coupon-fieldset"
              aria-describedby="coupon-error"
            >
              <legend>
                <span className="step-number">01</span> {labels.step1Label}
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
                      onChange={() => selectCoupon(item.id)}
                    />
                    <span className="radio-indicator" aria-hidden="true">
                      {selectedId === item.id && <Icon name="check" />}
                    </span>
                    <span className="coupon-option-label">{item.name}</span>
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
                  <span className="step-number">02</span> {labels.step2Label}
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
                      coupon ? coupon.exampleCode : labels.selectCouponFirst
                    }
                    aria-describedby={coupon ? "code-hint code-error" : "code-error"}
                    aria-invalid={!!errors.code}
                    style={{
                      WebkitTextSecurity: showPin ? "none" : "disc",
                      textSecurity: showPin ? "none" : "disc",
                    } as React.CSSProperties}
                  />
                  <button
                    type="button"
                    className="pin-toggle-button"
                    onClick={() => setShowPin(!showPin)}
                    aria-label={showPin ? labels.hideCode : labels.showCode}
                  >
                    <Icon name={showPin ? "eye" : "lock"} />
                  </button>
                </div>
                {coupon && (
                  <p className="field-hint" id="code-hint">
                    {labels.codeHintTemplate
                      .replaceAll("{length}", String(coupon.length))
                      .replace(
                        "{unit}",
                        coupon.numeric ? labels.digitsUnit : labels.alnumUnit,
                      )
                      .replace("{current}", String(pinLength))}
                  </p>
                )}
                <p className="field-error" id="code-error">
                  {errors.code}
                </p>
              </div>
            </div>
            <div className="form-row purchase-row">
              <div className="field-group">
                <label htmlFor="amount">
                  <span className="step-number">03</span> {labels.step3Label}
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
                      setAmountError(
                        validateAmount(coupon, amount, {
                          invalidAmount: labels.errors.invalidAmount,
                          paysafeRange: labels.errors.paysafeRange,
                          amountNotListed: labels.errors.amountNotListed,
                        }),
                      )
                    }
                    placeholder={
                      customAmount
                        ? labels.amountPlaceholderCustom
                        : labels.amountPlaceholderFixed
                    }
                    aria-invalid={!!amountError}
                    aria-describedby={
                      customAmount ? "amount-hint amount-error" : "amount-error"
                    }
                  />
                  <span>EUR (€)</span>
                  {!customAmount && <Icon name="lock" />}
                </div>
                {coupon && (
                  <div
                    className="amount-options"
                    role="group"
                    aria-label={labels.amountAriaGroup}
                  >
                    {coupon.amounts.map((value) => (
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
                    ))}
                  </div>
                )}
                {customAmount && (
                  <p className="field-hint" id="amount-hint">
                    {labels.amountCustomHint}
                  </p>
                )}
                <p className="field-error" id="amount-error">
                  {amountError}
                </p>
              </div>
              <fieldset className="purchase-fields">
                <legend>
                  <span className="step-number">04</span> {labels.step4Label}
                </legend>
                <div className="date-time-inputs">
                  <div>
                    <label className="sub-label" htmlFor="purchase-date">
                      {labels.purchaseDateLabel}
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
                      {labels.purchaseTimeLabel}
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
                  {labels.purchaseHint}
                </p>
              </fieldset>
            </div>
            <button
              className="button submit-button"
              type="button"
              onClick={verifyAndSend}
              disabled={isSending}
            >
              {isSending ? labels.submitting : labels.submit}
            </button>
            <p className="field-error submit-error" role="alert">
              {submitError}
            </p>
            <p className="form-reassurance">
              <Icon name="shield" />
              <span>
                <strong>{labels.confidentialTitle}</strong>{" "}
                {labels.confidentialBody}
              </span>
            </p>
            {checked && (
              <div
                className="input-check-result"
                role="status"
                tabIndex={-1}
                ref={resultRef}
              >
                <Icon name="check" />
                <div>
                  <strong>{labels.checkDoneTitle}</strong>
                  <p>{labels.checkDoneBody}</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </section>

      <dialog
        ref={dialogRef}
        className={`result-modal ${resultPopup ? `is-${resultPopup.outcome}` : ""}`}
        aria-labelledby="result-dialog-title"
        onClose={() => setResultPopup(null)}
        {...({ closedby: "any" } as Record<string, string>)}
      >
        {resultPopup && (
          <div className="result-modal-content">
            <div className="result-modal-header">
              <span className="result-modal-badge" aria-hidden="true">
                {resultPopup.outcome === "valid" ? (
                  "✓"
                ) : resultPopup.outcome === "pending" ? (
                  <Icon name="clock" />
                ) : (
                  "✕"
                )}
              </span>
              <h1 id="result-dialog-title" className="result-modal-title">
                {resultPopup.title}
              </h1>
            </div>

            <p className="result-modal-reason">{resultPopup.reason}</p>

            <div className="result-modal-grid">
              <div className="result-modal-item">
                <span>{labels.modal.couponLabel}</span>
                <strong>{resultPopup.couponName}</strong>
              </div>
              <div className="result-modal-item">
                <span>{labels.modal.amountLabel}</span>
                <strong>{resultPopup.amount} €</strong>
              </div>
              <div className="result-modal-item">
                <span>{labels.modal.purchaseLabel}</span>
                <strong>
                  {resultPopup.purchase.toISOString().split("T")[0]} ·{" "}
                  {resultPopup.purchase.toTimeString().slice(0, 5)}
                </strong>
              </div>
              <div className="result-modal-item">
                <span>
                  {resultPopup.outcome === "pending"
                    ? labels.modal.submittedAtLabel
                    : labels.modal.verifiedAtLabel}
                </span>
                <strong>
                  {resultPopup.verifiedAt.toLocaleDateString(
                    getIntlLocale(locale),
                  )}{" "}
                  {resultPopup.verifiedAt.toLocaleTimeString(
                    getIntlLocale(locale),
                    {
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  )}
                </strong>
              </div>
            </div>

            <form method="dialog">
              <button type="submit" className="button result-modal-close" autoFocus>
                {labels.modal.close}
              </button>
            </form>
          </div>
        )}
      </dialog>

      {children}
    </>
  );
}